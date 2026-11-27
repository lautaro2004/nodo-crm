import { NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import {
  MAX_BODY_BYTES,
  RATE_LIMIT_PER_MINUTE,
  loadScoutIntegration,
  processScoutLead,
  recentEventCount,
  scoutPayloadSchema,
  scoutSecret,
  verifyScoutSignature,
  type ScoutResult,
} from "@/modules/integrations/scout";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const LOG = "[integrations/scout]";

// Endpoint para Kodexa Scout. Autenticación propia de la integración: firma
// HMAC-SHA256 con el secreto de ESA integración + timestamp (anti-replay).
// El negocio sale de la integración, nunca del cuerpo.
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const unauthorized = () => NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > MAX_BODY_BYTES) return NextResponse.json({ error: "payload_too_large" }, { status: 413 });
  const raw = await request.text();
  if (Buffer.byteLength(raw, "utf8") > MAX_BODY_BYTES) return NextResponse.json({ error: "payload_too_large" }, { status: 413 });

  if (!/^[a-z0-9]{8,40}$/i.test(id)) return unauthorized();
  const integration = await loadScoutIntegration(id);
  const secret = integration ? scoutSecret(integration) : null;
  if (!integration || !secret || integration.status === "disconnected") return unauthorized();

  const check = verifyScoutSignature(secret, raw, request.headers.get("x-nodo-timestamp"), request.headers.get("x-nodo-signature"));
  if (check !== "ok") {
    console.warn(`${LOG} firma rechazada (${check}) para ${integration.id}`);
    return check === "expired" ? NextResponse.json({ error: "signature_expired" }, { status: 401 }) : unauthorized();
  }

  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const parsed = scoutPayloadSchema.safeParse(json);
  if (!parsed.success) return NextResponse.json({ error: "invalid_payload" }, { status: 400 });
  const payload = parsed.data;

  if (payload.test) {
    await prisma.leadIntegration.update({ where: { id: integration.id }, data: { lastEventAt: new Date() } });
    return NextResponse.json({ ok: true, status: integration.status });
  }

  if (integration.status !== "active") {
    return NextResponse.json({ error: integration.status === "paused" ? "integration_paused" : "integration_not_active" }, { status: 409 });
  }
  const leads = payload.leads ?? [];
  if (!leads.length) return NextResponse.json({ results: [] });

  if ((await recentEventCount(integration.id)) + leads.length > RATE_LIMIT_PER_MINUTE) {
    return NextResponse.json({ error: "rate_limited" }, { status: 429, headers: { "Retry-After": "60" } });
  }

  const results: ScoutResult[] = [];
  for (const lead of leads) results.push(await processScoutLead(integration, lead));

  const count = (s: ScoutResult["status"]) => results.filter((r) => r.status === s).length;
  console.log(`${LOG} ${integration.id}: ${leads.length} leads · ok=${count("processed")} dup=${count("duplicate")} error=${count("failed")}`);
  // 200 aunque alguno falle: el detalle va por lead.
  return NextResponse.json({ results });
}
