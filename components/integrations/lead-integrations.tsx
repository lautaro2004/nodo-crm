"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import { Badge, Button, Card, InlineAlert, Input, Label, Skeleton, Spinner } from "@/components/ui/primitives";
import { Modal } from "@/components/ui/modal";
import { SelectMenu } from "@/components/ui/select-menu";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { useToast } from "@/components/ui/toast";
import { apiFetch } from "@/lib/api-fetch";
import { readApiError } from "@/lib/error-messages";
import { APPS_SCRIPT_FILE_NAME, APPS_SCRIPT_FUNCTIONS, APPS_SCRIPT_SECRET_PROPERTY, buildAppsScript } from "@/modules/integrations/apps-script";
import { TARGET_LABELS } from "@/modules/integrations/normalize";
import { slugifyKey } from "@/modules/import/shared";
import { buildFormSnippets, guessFormTarget, normalizeOrigin } from "@/modules/integrations/web-form-fields";
import { safeWebUrl } from "@/lib/contact-links";
import { tagBadgeClass } from "@/lib/tag-colors";

// Configuración → Integraciones: captura automática de leads (Instagram y
// Google Sheets). Solo ve estados y configuración; los tokens y secretos
// nunca llegan al navegador (el de Sheets se muestra UNA vez al crearlo o
// regenerarlo, porque lo tiene que pegar el cliente en su script).

export interface IntegrationItem {
  id: string;
  type: "google_sheets" | "instagram" | "kodexa_scout" | "web_form";
  name: string;
  status: string;
  externalUsername: string | null;
  config: Record<string, unknown>;
  tokenExpiresAt: string | null;
  scopes: string[];
  lastEventAt: string | null;
  lastSuccessAt: string | null;
  lastErrorAt: string | null;
  lastError: string | null;
  hasSecret: boolean;
  endpoint: string | null;
  createdAt: string;
  stats: { processed: number; failed: number; last24h: number };
}

interface EventItem {
  id: string;
  externalId: string;
  kind: string;
  status: string;
  outcome: string | null;
  error: string | null;
  leadId: string | null;
  attempts: number;
  receivedAt: string;
  processedAt: string | null;
}

const STATUS: Record<string, { label: string; variant: "success" | "warning" | "danger" | "neutral" }> = {
  active: { label: "Conectada", variant: "success" },
  pending: { label: "Pendiente de configuración", variant: "warning" },
  paused: { label: "Pausada", variant: "neutral" },
  error: { label: "Con errores", variant: "danger" },
  disconnected: { label: "Desconectada", variant: "neutral" },
};

const IG_RESULTS: Record<string, { ok: boolean; text: string }> = {
  connected: { ok: true, text: "Instagram quedó conectado. Los mensajes nuevos van a llegar a Nodo." },
  connected_no_webhook: { ok: false, text: "La cuenta se conectó, pero Meta no activó la recepción de mensajes. Revisá los permisos de la app y volvé a conectar." },
  denied: { ok: false, text: "No se otorgaron los permisos, así que no se conectó nada." },
  missing_permissions: { ok: false, text: "Falta el permiso para leer mensajes (instagram_business_manage_messages). Volvé a conectar y aceptalo." },
  invalid_state: { ok: false, text: "La solicitud de conexión venció o no corresponde a esta sesión. Probá de nuevo." },
  account_linked_elsewhere: { ok: false, text: "Esa cuenta de Instagram ya está conectada a otro negocio en Nodo." },
  token_exchange_failed: { ok: false, text: "Meta no aceptó la autorización. Probá de nuevo; si persiste, revisá la URL de callback en la app." },
  account_lookup_failed: { ok: false, text: "No pudimos leer los datos de la cuenta de Instagram. Probá de nuevo." },
  not_configured: { ok: false, text: "Falta configurar la app de Instagram en el servidor." },
  forbidden: { ok: false, text: "Solo dueños o administradores pueden conectar Instagram." },
  meta_error: { ok: false, text: "Meta devolvió un error durante la conexión. Probá de nuevo." },
  missing_code: { ok: false, text: "La respuesta de Meta llegó incompleta. Probá de nuevo." },
  no_workspace: { ok: false, text: "No encontramos tu espacio de trabajo." },
};

const OUTCOME_LABELS: Record<string, string> = {
  created: "Lead creado",
  updated: "Lead existente actualizado",
  matched_contact: "Registrado en un contacto existente",
  activity: "Registrado en el historial",
  create_disabled: "Sin lead (creación desactivada)",
  no_lead: "Respuesta sin lead asociado",
  replies_off: "Respuesta no registrada",
};

function timeAgo(iso: string | null): string {
  if (!iso) return "—";
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.round(diff / 60000);
  if (min < 1) return "hace instantes";
  if (min < 60) return `hace ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `hace ${h} h`;
  return new Date(iso).toLocaleDateString("es-AR", { day: "2-digit", month: "short" });
}

function StatusBadge({ status }: { status: string }) {
  const s = STATUS[status] ?? STATUS.pending;
  return <Badge variant={s.variant}>{s.label}</Badge>;
}

export function LeadIntegrations({
  initial,
  environment,
  customFields,
  tags,
}: {
  initial: IntegrationItem[];
  environment: { encryption: boolean; instagram: boolean };
  customFields: { id: string; label: string }[];
  tags: { id: string; name: string; color: string | null }[];
}) {
  const router = useRouter();
  const toast = useToast();
  const [items, setItems] = useState(initial);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => setItems(initial), [initial]);

  // Resultado del OAuth de Instagram (?instagram=…).
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const result = params.get("instagram");
    if (!result) return;
    const message = IG_RESULTS[result] ?? { ok: false, text: "No se pudo completar la conexión con Instagram." };
    if (message.ok) toast.success(message.text);
    else setNotice(message);
    params.delete("instagram");
    const qs = params.toString();
    window.history.replaceState(null, "", `${window.location.pathname}${qs ? `?${qs}` : ""}`);
  }, [toast]);

  const refresh = useCallback(() => router.refresh(), [router]);
  const instagram = items.find((i) => i.type === "instagram") ?? null;
  const sheets = items.filter((i) => i.type === "google_sheets");
  const scouts = items.filter((i) => i.type === "kodexa_scout");
  const forms = items.filter((i) => i.type === "web_form");
  // Instagram está en desarrollo: solo se muestra la tarjeta completa si ya había una cuenta conectada.
  const instagramConnected = !!instagram && instagram.status !== "disconnected" && instagram.hasSecret;

  return (
    <div className="space-y-6">
      {!environment.encryption && (
        <InlineAlert>
          Falta la clave de cifrado de integraciones en el servidor (<code>INTEGRATIONS_ENCRYPTION_KEY</code>). Sin ella no se pueden guardar tokens ni
          secretos de forma segura.
        </InlineAlert>
      )}
      {notice && !notice.ok && <InlineAlert onDismiss={() => setNotice(null)}>{notice.text}</InlineAlert>}
      <WebFormSection items={forms} enabled={environment.encryption} tags={tags} customFields={customFields} onChanged={refresh} />
      <SheetsSection items={sheets} enabled={environment.encryption} customFields={customFields} onChanged={refresh} />
      <ScoutSection items={scouts} enabled={environment.encryption} onChanged={refresh} />
      {instagramConnected ? (
        <InstagramCard integration={instagram} configured={environment.instagram && environment.encryption} onChanged={refresh} />
      ) : (
        <InstagramComingSoon />
      )}
    </div>
  );
}

// ─── Instagram ──────────────────────────────────────────────────────────

function InstagramCard({ integration, configured, onChanged }: { integration: IntegrationItem | null; configured: boolean; onChanged: () => void }) {
  const toast = useToast();
  const confirm = useConfirm();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const connected = !!integration && integration.status !== "disconnected" && integration.hasSecret;
  const config = (integration?.config ?? {}) as { createLeadOnFirstMessage?: boolean; logReplies?: boolean; webhookSubscribed?: boolean; missingScopes?: string[]; lastWebhookAt?: string | null };

  async function connect() {
    setBusy("connect");
    setError(null);
    const res = await apiFetch("/api/integrations/instagram/connect", { method: "POST" });
    if (!res.ok) {
      setBusy(null);
      const body = await res.json().catch(() => ({}));
      return setError(body.error === "instagram_not_configured" ? "Falta configurar la app de Instagram en el servidor." : await readApiError(res));
    }
    const { url } = await res.json();
    // Se mantiene el estado de carga: el navegador se va a Instagram.
    window.location.assign(url);
  }

  async function patch(key: string, body: Record<string, unknown>, success: string) {
    if (!integration) return;
    setBusy(key);
    setError(null);
    const res = await apiFetch(`/api/integrations/lead-sources/${integration.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    setBusy(null);
    if (!res.ok) return setError(await readApiError(res));
    toast.success(success);
    onChanged();
  }

  async function disconnect() {
    if (!integration) return;
    const ok = await confirm({
      title: "¿Desconectar Instagram?",
      description: "Nodo deja de recibir mensajes y se borra el acceso guardado. Los leads y el historial ya creados se conservan.",
      tone: "danger",
      confirmLabel: "Desconectar",
    });
    if (!ok) return;
    setBusy("disconnect");
    const res = await apiFetch(`/api/integrations/lead-sources/${integration.id}`, { method: "DELETE" });
    setBusy(null);
    if (!res.ok) return setError(await readApiError(res));
    toast.success("Instagram desconectado");
    onChanged();
  }

  const expires = integration?.tokenExpiresAt ? new Date(integration.tokenExpiresAt) : null;
  const expiresSoon = expires && expires.getTime() - Date.now() < 7 * 24 * 3600 * 1000;

  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 via-fuchsia-500 to-violet-600 text-white" aria-hidden>
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8">
              <rect x="3" y="3" width="18" height="18" rx="5" />
              <circle cx="12" cy="12" r="4" />
              <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
            </svg>
          </span>
          <div>
            <h2 className="display text-[15px] font-bold text-slate-900">Instagram</h2>
            <p className="mt-0.5 max-w-lg text-sm text-slate-500">
              Los mensajes directos que recibe tu cuenta profesional entran como leads. Una persona = un lead; los mensajes siguientes quedan en su historial.
            </p>
          </div>
        </div>
        <StatusBadge status={connected ? integration!.status : "disconnected"} />
      </div>

      {error && (
        <div className="mt-4">
          <InlineAlert onDismiss={() => setError(null)}>{error}</InlineAlert>
        </div>
      )}

      {!connected ? (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button onClick={connect} loading={busy === "connect"} disabled={!configured}>
            {busy === "connect" ? "Abriendo Instagram…" : "Conectar con Instagram"}
          </Button>
          <p className="text-xs text-slate-500">
            {configured
              ? "Vas a iniciar sesión en Instagram y aceptar los permisos de lectura de mensajes. Requiere una cuenta profesional (empresa o creador)."
              : "La conexión todavía no está habilitada en este servidor."}
          </p>
        </div>
      ) : (
        <div className="mt-4 space-y-4">
          <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
            <Info label="Cuenta" value={integration!.externalUsername ? `@${integration!.externalUsername}` : "—"} />
            <Info label="Recepción de mensajes" value={config.webhookSubscribed ? "Activa" : "Sin activar"} tone={config.webhookSubscribed ? undefined : "danger"} />
            <Info
              label="Último aviso de Meta"
              value={config.lastWebhookAt ? timeAgo(config.lastWebhookAt) : "Ninguno todavía"}
              hint={config.lastWebhookAt ? `Último mensaje: ${timeAgo(integration!.lastEventAt)}` : "Si escribiste y no aparece, Meta no está enviando avisos (¿la app está publicada?)"}
            />
            <Info
              label="Acceso vence"
              value={expires ? expires.toLocaleDateString("es-AR", { day: "2-digit", month: "short" }) : "—"}
              hint={expiresSoon ? "Se renueva automáticamente" : undefined}
            />
          </dl>
          {integration!.lastError && integration!.status === "error" && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800">{integration!.lastError}</p>}
          <div className="flex flex-col gap-2 text-sm text-slate-700">
            <Toggle
              checked={config.createLeadOnFirstMessage !== false}
              disabled={!!busy}
              busy={busy === "create"}
              onChange={(v) => patch("create", { config: { createLeadOnFirstMessage: v } }, v ? "Se crearán leads nuevos" : "No se crearán leads nuevos")}
              label="Crear un lead cuando escribe alguien que no está en Nodo"
            />
            <Toggle
              checked={config.logReplies !== false}
              disabled={!!busy}
              busy={busy === "replies"}
              onChange={(v) => patch("replies", { config: { logReplies: v } }, "Preferencia guardada")}
              label="Registrar en el historial las respuestas enviadas desde la cuenta"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            {integration!.status === "paused" ? (
              <Button size="sm" variant="secondary" loading={busy === "status"} disabled={!!busy} onClick={() => patch("status", { status: "active" }, "Instagram reactivado")}>
                Reactivar
              </Button>
            ) : (
              <Button size="sm" variant="secondary" loading={busy === "status"} disabled={!!busy} onClick={() => patch("status", { status: "paused" }, "Instagram en pausa")}>
                Pausar
              </Button>
            )}
            <Button size="sm" variant="secondary" loading={busy === "connect"} disabled={!!busy || !configured} onClick={connect}>
              Volver a conectar
            </Button>
            <Button size="sm" variant="ghost" className="text-red-600 hover:bg-red-50 hover:text-red-700" loading={busy === "disconnect"} disabled={!!busy} onClick={disconnect}>
              Desconectar
            </Button>
          </div>
        </div>
      )}
      {integration && integration.status !== "disconnected" && <EventsPanel integration={integration} />}
    </Card>
  );
}

function Info({ label, value, hint, tone }: { label: string; value: string; hint?: string; tone?: "danger" }) {
  return (
    <div>
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className={`mt-0.5 font-medium ${tone === "danger" ? "text-red-700" : "text-slate-900"}`}>{value}</dd>
      {hint && <dd className="text-xs text-slate-500">{hint}</dd>}
    </div>
  );
}

function Toggle({ checked, onChange, label, disabled, busy }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean; busy?: boolean }) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-2.5">
      <input type="checkbox" className="peer sr-only" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span
        aria-hidden
        className="relative h-5 w-9 shrink-0 rounded-full bg-slate-300 transition-colors duration-200 peer-checked:bg-brand-500 peer-focus-visible:ring-2 peer-focus-visible:ring-brand-500 peer-focus-visible:ring-offset-2 peer-disabled:opacity-60 after:absolute after:left-0.5 after:top-0.5 after:h-4 after:w-4 after:rounded-full after:bg-surface after:shadow after:transition-transform after:duration-200 peer-checked:after:translate-x-4"
      />
      <span>{label}</span>
      {busy && <Spinner className="h-3.5 w-3.5 text-slate-400" />}
    </label>
  );
}

// ─── Eventos recientes (compartido) ─────────────────────────────────────

function EventsPanel({ integration }: { integration: IntegrationItem }) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [events, setEvents] = useState<EventItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retrying, setRetrying] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await apiFetch(`/api/integrations/lead-sources/${integration.id}/events`);
    setLoading(false);
    if (!res.ok) return setError(await readApiError(res));
    setEvents((await res.json()).events);
  }, [integration.id]);

  useEffect(() => {
    if (open) void load();
  }, [open, load]);

  async function retry(ev: EventItem) {
    setRetrying(ev.id);
    const res = await apiFetch(`/api/integrations/events/${ev.id}/retry`, { method: "POST" });
    setRetrying(null);
    if (!res.ok) return toast.error("No se pudo reintentar", await readApiError(res));
    const body = await res.json();
    if (body.status === "failed") toast.error("Volvió a fallar", body.error ?? undefined);
    else toast.success("Evento procesado");
    void load();
  }

  const { stats } = integration;
  return (
    <div className="mt-5 border-t border-slate-100 pt-4">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 text-left text-sm text-slate-600 hover:text-slate-900"
      >
        <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span>
            <strong className="font-semibold text-slate-900">{stats.processed}</strong> procesados
          </span>
          <span className={stats.failed ? "text-red-700" : undefined}>
            <strong className="font-semibold">{stats.failed}</strong> con error
          </span>
          <span>{stats.last24h} en las últimas 24 h</span>
          <span className="text-slate-400">Último éxito: {timeAgo(integration.lastSuccessAt)}</span>
        </span>
        <span className="shrink-0 text-xs font-medium text-brand-700">{open ? "Ocultar actividad" : "Ver actividad"}</span>
      </button>
      {open && (
        <div className="mt-3 animate-fade-in">
          {error && <InlineAlert onDismiss={() => setError(null)}>{error}</InlineAlert>}
          {events === null ? (
            <div className="space-y-2" aria-label="Cargando actividad">
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-9 w-full" />
            </div>
          ) : events.length === 0 ? (
            <p className="rounded-xl bg-slate-50 px-3 py-4 text-center text-sm text-slate-500">Todavía no llegó nada.</p>
          ) : (
            <ul className="divide-y divide-slate-100 rounded-xl border border-slate-100" aria-busy={loading || undefined}>
              {events.map((ev) => (
                <li key={ev.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 text-sm">
                  <span className="w-20 shrink-0 text-xs text-slate-400">{timeAgo(ev.receivedAt)}</span>
                  <EventStatus status={ev.status} />
                  <span className="min-w-0 flex-1 truncate text-slate-700">
                    {ev.kind === "echo" ? "Respuesta enviada · " : ""}
                    {ev.error ?? (ev.outcome ? (OUTCOME_LABELS[ev.outcome] ?? ev.outcome) : "")}
                    {ev.attempts > 1 && <span className="text-slate-400"> · {ev.attempts} intentos</span>}
                  </span>
                  {ev.leadId && (
                    <Link href={`/dashboard/leads/${ev.leadId}`} className="text-xs font-medium text-brand-700 hover:underline">
                      Ver lead
                    </Link>
                  )}
                  {ev.status === "failed" && (
                    <Button size="sm" variant="secondary" loading={retrying === ev.id} disabled={!!retrying} onClick={() => retry(ev)}>
                      Reintentar
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
          <div className="mt-2 flex justify-end">
            <Button size="sm" variant="ghost" onClick={() => void load()} loading={loading}>
              Actualizar
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function EventStatus({ status }: { status: string }) {
  if (status === "processed") return <Badge variant="success">Procesado</Badge>;
  if (status === "failed") return <Badge variant="danger">Error</Badge>;
  if (status === "skipped") return <Badge>Omitido</Badge>;
  return (
    <Badge variant="brand">
      <Spinner className="h-3 w-3" /> Procesando
    </Badge>
  );
}

// ─── Google Sheets ──────────────────────────────────────────────────────

function SheetsSection({
  items,
  enabled,
  customFields,
  onChanged,
}: {
  items: IntegrationItem[];
  enabled: boolean;
  customFields: { id: string; label: string }[];
  onChanged: () => void;
}) {
  const [name, setName] = useState("");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reveal, setReveal] = useState<{ name: string; secret: string | null; endpoint: string } | null>(null);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    const value = name.trim();
    if (!value || creating) return;
    setCreating(true);
    setError(null);
    const res = await apiFetch("/api/integrations/lead-sources", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "google_sheets", name: value }),
    });
    setCreating(false);
    if (!res.ok) return setError(await readApiError(res));
    const body = await res.json();
    setName("");
    setReveal({ name: value, secret: body.secret, endpoint: body.endpoint });
    onChanged();
  }

  return (
    <Card className="p-5">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white" aria-hidden>
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8">
            <rect x="4" y="3" width="16" height="18" rx="2" />
            <path d="M4 9h16M4 15h16M10 9v12" />
          </svg>
        </span>
        <div>
          <h2 className="display text-[15px] font-bold text-slate-900">Google Sheets</h2>
          <p className="mt-0.5 max-w-lg text-sm text-slate-500">
            Cada fila nueva de una planilla (por ejemplo, las respuestas de un formulario) entra como lead. La planilla puede ser privada: un script dentro de ella
            envía las filas firmadas a Nodo.
          </p>
          <p className="mt-1 max-w-lg text-xs text-slate-500">
            Al crear la conexión te mostramos paso a paso dónde pegar el código en Apps Script. No reemplaza ni interfiere con otros scripts que ya tenga la
            planilla.
          </p>
        </div>
      </div>

      {error && (
        <div className="mt-4">
          <InlineAlert onDismiss={() => setError(null)}>{error}</InlineAlert>
        </div>
      )}

      <div className="mt-4 space-y-3">
        {items.map((item) => (
          <SheetsItem key={item.id} item={item} customFields={customFields} onChanged={onChanged} onReveal={setReveal} />
        ))}
      </div>

      <form onSubmit={create} className="mt-4 flex flex-wrap items-end gap-2">
        <div className="min-w-56 flex-1">
          <Label htmlFor="sheets-name">Nueva conexión</Label>
          <Input id="sheets-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="Ej: Formulario de la web" disabled={!enabled} />
        </div>
        <Button type="submit" loading={creating} disabled={!enabled || !name.trim()}>
          {creating ? "Creando…" : "Crear conexión"}
        </Button>
      </form>

      <SecretModal reveal={reveal} onClose={() => setReveal(null)} />
    </Card>
  );
}

function SecretModal({ reveal, onClose }: { reveal: { name: string; secret: string | null; endpoint: string } | null; onClose: () => void }) {
  const toast = useToast();
  const [showCode, setShowCode] = useState(false);
  const script = useMemo(() => (reveal ? buildAppsScript({ endpoint: reveal.endpoint, integrationName: reveal.name }) : ""), [reveal]);
  const F = APPS_SCRIPT_FUNCTIONS;
  const formSnippet = `// después de escribir la fila (ej. hoja.appendRow(...)):\n${F.sendRow}(hoja, hoja.getLastRow());`;

  async function copy(text: string, what: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${what} copiado`);
    } catch {
      toast.error("No se pudo copiar", "Seleccioná el texto y copialo a mano.");
    }
  }

  return (
    <Modal
      open={!!reveal}
      onClose={onClose}
      title="Conectá tu planilla de Google"
      description={
        reveal?.secret
          ? "Seguí estos pasos en tu planilla. Guardá el secreto ahora: por seguridad, Nodo no lo vuelve a mostrar."
          : "Seguí estos pasos en tu planilla. El secreto no se vuelve a mostrar: si lo perdiste, usá «Regenerar secreto»."
      }
      maxWidth="max-w-2xl"
    >
      {reveal && (
        <div className="space-y-4 text-sm">
          <ol className="space-y-3">
            <Step n={1} title="Abrí el editor de Apps Script">
              En tu planilla de Google, andá al menú <strong>Extensiones → Apps Script</strong>. Se abre el editor en otra pestaña.
            </Step>
            <Step n={2} title="Creá un archivo nuevo (no borres lo que ya tengas)">
              En el panel de la izquierda, junto a <strong>Archivos</strong>, tocá <strong>+ → Secuencia de comandos</strong> y llamalo{" "}
              <Code>{APPS_SCRIPT_FILE_NAME}</Code>. Si la planilla ya tiene código (por ejemplo, el de tu formulario), dejalo como está: el código de Nodo
              usa nombres propios (<Code>NodoCRM</Code> y funciones <Code>nodoCRM_…</Code>) y no interfiere con él.
            </Step>
            <Step n={3} title="Pegá el código de Nodo y guardá">
              <p>
                En el archivo nuevo borrá el ejemplo (<Code>function myFunction()…</Code>), pegá el código y guardá con <strong>Ctrl + S</strong> (o el ícono
                del disquete).
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <Button type="button" size="sm" onClick={() => copy(script, "Código")}>
                  Copiar código
                </Button>
                <Button type="button" size="sm" variant="ghost" onClick={() => setShowCode((v) => !v)} aria-expanded={showCode}>
                  {showCode ? "Ocultar código" : "Ver código"}
                </Button>
              </div>
              {showCode && (
                <textarea
                  aria-label="Código para Apps Script"
                  id="sheets-script"
                  readOnly
                  value={script}
                  rows={10}
                  className="mt-2 w-full animate-fade-in rounded-xl border border-slate-200 bg-surface p-3 font-mono text-[11px] text-slate-700"
                />
              )}
            </Step>
            <Step n={4} title="Guardá el secreto en las propiedades del script">
              <p>
                En el editor: <strong>⚙ Configuración del proyecto → Propiedades del script → Agregar propiedad del script</strong>. Así el secreto no queda
                escrito en el código ni en la hoja.
              </p>
              <div className="mt-2 grid gap-2 sm:grid-cols-[auto_1fr] sm:items-center">
                <span className="text-xs text-slate-500">Propiedad</span>
                <div className="flex gap-2">
                  <Input readOnly value={APPS_SCRIPT_SECRET_PROPERTY} aria-label="Nombre de la propiedad" className="h-8 py-1 font-mono text-xs" onFocus={(e) => e.currentTarget.select()} />
                  <Button type="button" size="sm" variant="secondary" onClick={() => copy(APPS_SCRIPT_SECRET_PROPERTY, "Nombre")}>
                    Copiar
                  </Button>
                </div>
                <span className="text-xs text-slate-500">Valor</span>
                {reveal.secret ? (
                  <div className="flex gap-2">
                    <Input id="sheets-secret" readOnly value={reveal.secret} aria-label="Secreto" className="h-8 py-1 font-mono text-xs" onFocus={(e) => e.currentTarget.select()} />
                    <Button type="button" size="sm" variant="secondary" onClick={() => copy(reveal.secret!, "Secreto")}>
                      Copiar
                    </Button>
                  </div>
                ) : (
                  <span className="text-xs text-slate-600">El secreto que guardaste al crear la conexión.</span>
                )}
              </div>
            </Step>
            <Step n={5} title="Probá la conexión">
              Arriba del editor elegí la función <Code>{F.test}</Code> y tocá <strong>Ejecutar</strong>. La primera vez Google pide permisos:{" "}
              <strong>Revisar permisos</strong> → tu cuenta → <strong>Configuración avanzada → Ir a … → Permitir</strong>. Es tu propio script: Nodo no
              recibe acceso a tu cuenta de Google. Al volver a esta pantalla vas a ver las columnas detectadas.
            </Step>
            <Step n={6} title="Mapeá las columnas y activá la integración">
              Acá en Nodo: <strong>Mapeo de columnas</strong> → elegí a qué campo va cada columna → <strong>Guardar mapeo</strong> → <strong>Activar</strong>.
            </Step>
            <Step n={7} title="Activá el envío automático">
              De vuelta en el editor, ejecutá <Code>{F.install}</Code>. Desde ahí, cada fila nueva se envía sola (al cambiar la hoja y, como respaldo, cada 5
              minutos).
            </Step>
          </ol>

          <div className="space-y-2 rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
            <p>
              <strong className="text-slate-800">Columnas de control:</strong> Nodo agrega al final de la hoja «Nodo ID» y «Nodo estado». No las borres: evitan
              envíos duplicados y muestran si cada fila entró bien.
            </p>
            <p>
              <strong className="text-slate-800">Si tu formulario ya guarda las respuestas con un script:</strong> agregá esta línea justo después de escribir la
              fila, así se envía al instante.
            </p>
            <div className="flex items-start gap-2">
              <pre className="min-w-0 flex-1 overflow-x-auto rounded-lg bg-surface p-2 font-mono text-[11px] text-slate-700">{formSnippet}</pre>
              <Button type="button" size="sm" variant="secondary" onClick={() => copy(formSnippet, "Línea")}>
                Copiar
              </Button>
            </div>
            <p>
              <strong className="text-slate-800">Filas con error:</strong> se marcan en «Nodo estado». Corregilas y borrá esa celda, o ejecutá{" "}
              <Code>{F.retry}</Code>.
            </p>
          </div>

          <div className="flex justify-end">
            <Button type="button" onClick={onClose}>
              {reveal.secret ? "Listo, ya lo guardé" : "Cerrar"}
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span aria-hidden className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-50 text-xs font-semibold text-brand-800 ring-1 ring-brand-200">
        {n}
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-medium text-slate-900">{title}</p>
        <div className="mt-0.5 text-slate-600">{children}</div>
      </div>
    </li>
  );
}

function Code({ children }: { children: React.ReactNode }) {
  return <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[12px] text-slate-800">{children}</code>;
}

function SheetsItem({
  item,
  customFields,
  onChanged,
  onReveal,
}: {
  item: IntegrationItem;
  customFields: { id: string; label: string }[];
  onChanged: () => void;
  onReveal: (r: { name: string; secret: string | null; endpoint: string }) => void;
}) {
  const toast = useToast();
  const confirm = useConfirm();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const config = item.config as { headers?: string[]; mapping?: Record<string, string>; required?: string[]; spreadsheetName?: string | null; sheetName?: string | null; lastTestAt?: string | null };
  const mappedCount = Object.values(config.mapping ?? {}).filter((t) => t !== "ignore").length;

  async function call(key: string, url: string, init: RequestInit, success?: string) {
    setBusy(key);
    setError(null);
    const res = await apiFetch(url, init);
    setBusy(null);
    if (!res.ok) {
      setError(await readApiError(res));
      return null;
    }
    if (success) toast.success(success);
    return res.json().catch(() => ({}));
  }

  async function setStatus(status: "active" | "paused") {
    const ok = await call(
      "status",
      `/api/integrations/lead-sources/${item.id}`,
      { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }) },
      status === "active" ? "Integración activada" : "Integración en pausa"
    );
    if (ok) onChanged();
  }

  async function rotate() {
    const ok = await confirm({
      title: "¿Generar un secreto nuevo?",
      description: `El secreto actual deja de funcionar en el acto: vas a tener que actualizar ${APPS_SCRIPT_SECRET_PROPERTY} en las propiedades del script.`,
      confirmLabel: "Generar",
    });
    if (!ok) return;
    const body = await call("rotate", `/api/integrations/lead-sources/${item.id}/secret`, { method: "POST" });
    if (body?.secret) onReveal({ name: item.name, secret: body.secret, endpoint: item.endpoint ?? "" });
  }

  async function remove() {
    const ok = await confirm({
      title: `¿Eliminar la conexión “${item.name}”?`,
      description: "La planilla deja de enviar filas y se borra su historial de envíos. Los leads ya creados se conservan.",
      tone: "danger",
      confirmLabel: "Eliminar",
    });
    if (!ok) return;
    const body = await call("delete", `/api/integrations/lead-sources/${item.id}`, { method: "DELETE" }, "Conexión eliminada");
    if (body) onChanged();
  }

  const script = () => onReveal({ name: item.name, secret: null, endpoint: item.endpoint ?? "" });

  return (
    <div className="rounded-2xl border border-slate-200/80 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-slate-900">{item.name}</p>
          <p className="truncate text-xs text-slate-500">
            {config.spreadsheetName ? `${config.spreadsheetName}${config.sheetName ? ` · ${config.sheetName}` : ""}` : "Planilla sin probar todavía"}
            {config.lastTestAt && ` · probada ${timeAgo(config.lastTestAt)}`}
          </p>
        </div>
        <StatusBadge status={item.status} />
      </div>

      {error && (
        <div className="mt-3">
          <InlineAlert onDismiss={() => setError(null)}>{error}</InlineAlert>
        </div>
      )}
      {item.status === "pending" && (
        <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">
          {!config.lastTestAt
            ? `Seguí los pasos de «Cómo conectar» y ejecutá ${APPS_SCRIPT_FUNCTIONS.test} en la planilla para detectar las columnas.`
            : mappedCount === 0
              ? "Conexión probada. Configurá el mapeo de columnas y activá la integración."
              : "Mapeo listo. Activá la integración para empezar a recibir filas."}
        </p>
      )}
      {item.lastError && item.lastErrorAt && <p className="mt-3 text-xs text-red-700">Último error ({timeAgo(item.lastErrorAt)}): {item.lastError}</p>}

      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="sm" variant="secondary" onClick={() => setEditing((v) => !v)} aria-expanded={editing}>
          {editing ? "Cerrar mapeo" : `Mapeo de columnas${mappedCount ? ` (${mappedCount})` : ""}`}
        </Button>
        {item.status === "active" ? (
          <Button size="sm" variant="secondary" loading={busy === "status"} disabled={!!busy} onClick={() => setStatus("paused")}>
            Pausar
          </Button>
        ) : (
          <Button size="sm" loading={busy === "status"} disabled={!!busy || mappedCount === 0} onClick={() => setStatus("active")}>
            Activar
          </Button>
        )}
        <Button size="sm" variant="ghost" onClick={script}>
          Cómo conectar
        </Button>
        <Button size="sm" variant="ghost" loading={busy === "rotate"} disabled={!!busy} onClick={rotate}>
          Regenerar secreto
        </Button>
        <Button size="sm" variant="ghost" className="text-red-600 hover:bg-red-50 hover:text-red-700" loading={busy === "delete"} disabled={!!busy} onClick={remove}>
          Eliminar
        </Button>
      </div>

      {editing && <MappingEditor item={item} customFields={customFields} onSaved={onChanged} />}
      <EventsPanel integration={item} />
    </div>
  );
}

// Sugerencia automática por nombre de columna. Se aplica a las columnas que
// detecta nodoCRM_probarConexion (o que se agregan a mano) y que todavía no
// tienen un mapeo guardado; nunca pisa uno elegido por el usuario.
function guessTarget(header: string, customFields: { id: string; label: string }[]): string {
  const h = header.toLowerCase();
  if (/mail/.test(h)) return "email";
  if (/(tel|cel|whats|phone|móvil|movil)/.test(h)) return "phone";
  if (/(nombre|name|apellido)/.test(h)) return "name";
  if (/(mensaje|consulta|comentario|message)/.test(h)) return "note";
  const cf = customFields.find((f) => f.label.toLowerCase() === h);
  return cf ? `cf:${cf.id}` : "ignore";
}

const CREATE_FIELD = "__create_field__";

function MappingEditor({
  item,
  customFields: initialFields,
  onSaved,
  kind = "sheets",
}: {
  item: IntegrationItem;
  customFields: { id: string; label: string }[];
  onSaved: () => void;
  kind?: "sheets" | "form";
}) {
  const isForm = kind === "form";
  const toast = useToast();
  // Campos personalizados de leads: se pueden crear acá mismo para las
  // columnas que no tienen un campo equivalente en Nodo.
  const [customFields, setCustomFields] = useState(initialFields);
  const [creatingField, setCreatingField] = useState<string | null>(null);
  const config = item.config as { headers?: string[]; mapping?: Record<string, string>; required?: string[] };
  const [headers, setHeaders] = useState<string[]>(() => Array.from(new Set([...(config.headers ?? []), ...Object.keys(config.mapping ?? {})])));
  const [mapping, setMapping] = useState<Record<string, string>>(() => {
    const saved = config.mapping ?? {};
    const next: Record<string, string> = { ...saved };
    // Columnas detectadas sin mapeo: se precargan con la sugerencia (el
    // usuario la revisa y guarda). Un solo "Nombre" sugerido: si hay varias
    // columnas que parecen nombre, la segunda queda en "No importar".
    for (const h of config.headers ?? []) {
      if (next[h]) continue;
      const t = isForm ? guessFormTarget(h, customFields) : guessTarget(h, customFields);
      // En un formulario, nombre y apellido separados se juntan solos: ambos pueden ir a "Nombre".
      next[h] = t !== "ignore" && t !== "note" && !(isForm && t === "name") && Object.values(next).includes(t) ? "ignore" : t;
    }
    return next;
  });
  const [required, setRequired] = useState<string[]>(() => config.required ?? ["name"]);
  const [newHeader, setNewHeader] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sample, setSample] = useState<Record<string, string>>({});
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; errors?: string[]; data?: Record<string, unknown> } | null>(null);

  const options = useMemo(
    () => [
      { value: "ignore", label: "No importar" },
      ...(["name", "email", "phone", "note"] as const).map((k) => ({ value: k, label: TARGET_LABELS[k] })),
      ...customFields.map((f) => ({ value: `cf:${f.id}`, label: f.label, hint: "Campo personalizado" })),
    ],
    [customFields]
  );
  const hasSample = Object.values(sample).some((v) => v.trim());
  const usedTargets = Array.from(new Set(Object.values(mapping).filter((t) => t && t !== "ignore")));
  const labelOf = (t: string) => options.find((o) => o.value === t)?.label ?? t;

  const guess = (header: string): string => (isForm ? guessFormTarget(header, customFields) : guessTarget(header, customFields));

  // Crea un campo personalizado de texto con el nombre de la columna (o
  // reutiliza el que ya exista con ese nombre) y la mapea a él.
  async function createFieldFor(header: string) {
    setCreatingField(header);
    setError(null);
    const res = await apiFetch("/api/custom-field-definitions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entityType: "lead", key: slugifyKey(header), label: header.slice(0, 80), type: "text" }),
    });
    setCreatingField(null);
    if (!res.ok) {
      setError(await readApiError(res));
      return;
    }
    const field: { id: string; label: string; existing?: boolean } = await res.json();
    setCustomFields((prev) => (prev.some((f) => f.id === field.id) ? prev : [...prev, { id: field.id, label: field.label }]));
    setMapping((prev) => ({ ...prev, [header]: `cf:${field.id}` }));
    toast.success(field.existing ? `Se usa el campo «${field.label}» que ya existía.` : `Campo «${field.label}» creado en Leads.`);
  }

  function addHeader(e: React.FormEvent) {
    e.preventDefault();
    const h = newHeader.trim();
    if (!h || headers.includes(h)) return;
    setHeaders([...headers, h]);
    setMapping({ ...mapping, [h]: guess(h) });
    setNewHeader("");
  }

  async function save() {
    setSaving(true);
    setError(null);
    const cleanRequired = required.filter((r) => usedTargets.includes(r));
    const res = await apiFetch(`/api/integrations/lead-sources/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ config: { mapping, required: cleanRequired } }),
    });
    setSaving(false);
    if (!res.ok) return setError(await readApiError(res));
    toast.success("Mapeo guardado");
    onSaved();
  }

  async function test() {
    setTesting(true);
    setTestResult(null);
    const res = await apiFetch(`/api/integrations/lead-sources/${item.id}/test`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ values: sample, config: { mapping, required: required.filter((r) => usedTargets.includes(r)) } }),
    });
    setTesting(false);
    if (!res.ok) return setError(await readApiError(res));
    setTestResult(await res.json());
  }

  return (
    <div className="mt-4 animate-fade-in space-y-4 rounded-xl bg-slate-50 p-4">
      {error && <InlineAlert onDismiss={() => setError(null)}>{error}</InlineAlert>}
      {headers.length === 0 ? (
        isForm ? (
          <p className="text-sm text-slate-600">Todavía no llegó ningún envío. Mandá un formulario de prueba desde tu sitio y los campos aparecen acá, o agregalos a mano.</p>
        ) : (
          <p className="text-sm text-slate-600">
            Todavía no conocemos las columnas. Ejecutá <code className="rounded bg-surface px-1">{APPS_SCRIPT_FUNCTIONS.test}</code> en el editor de Apps Script, o
            agregalas a mano.
          </p>
        )
      ) : (
        <div className="space-y-2">
          <div className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-2 sm:grid-cols-[1fr_14rem_10rem]">
            <span className="text-xs font-medium uppercase tracking-wide text-slate-500">{isForm ? "Campo del formulario" : "Columna"}</span>
            <span className="text-xs font-medium uppercase tracking-wide text-slate-500">Campo en Nodo</span>
            <span className="hidden text-xs font-medium uppercase tracking-wide text-slate-500 sm:block">Ejemplo</span>
            {headers.map((h) => (
              <div key={h} className="contents">
                <span className="truncate text-sm text-slate-800" title={h}>
                  {h}
                </span>
                <SelectMenu
                  ariaLabel={`Destino de la columna ${h}`}
                  value={creatingField === h ? "ignore" : (mapping[h] ?? "ignore")}
                  onChange={(v) => (v === CREATE_FIELD ? void createFieldFor(h) : setMapping({ ...mapping, [h]: v }))}
                  options={
                    customFields.some((f) => f.label.toLowerCase() === h.toLowerCase())
                      ? options
                      : [...options, { value: CREATE_FIELD, label: `+ Crear campo «${h}»`, hint: "Campo nuevo en Leads" }]
                  }
                  className="w-56 max-w-[60vw]"
                  size="sm"
                  disabled={creatingField === h}
                />
                <Input
                  aria-label={`Valor de ejemplo para ${h}`}
                  value={sample[h] ?? ""}
                  onChange={(e) => setSample({ ...sample, [h]: e.target.value })}
                  className="col-span-2 h-8 py-1 text-xs sm:col-span-1"
                  placeholder="Opcional"
                />
              </div>
            ))}
          </div>
        </div>
      )}

      <form onSubmit={addHeader} className="flex gap-2">
        <Input value={newHeader} onChange={(e) => setNewHeader(e.target.value)} placeholder={isForm ? "Agregar campo a mano (igual que en el formulario)" : "Agregar columna a mano (igual que en la hoja)"} className="h-8 py-1 text-xs" aria-label="Nombre de columna" />
        <Button type="submit" size="sm" variant="secondary" disabled={!newHeader.trim()}>
          Agregar
        </Button>
      </form>

      {usedTargets.length > 0 && (
        <fieldset>
          <legend className="mb-1.5 text-xs font-medium uppercase tracking-wide text-slate-500">Datos obligatorios para crear el lead</legend>
          <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm text-slate-700">
            {usedTargets.map((t) => (
              <label key={t} className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-brand-500"
                  checked={required.includes(t)}
                  onChange={(e) => setRequired(e.target.checked ? [...required, t] : required.filter((r) => r !== t))}
                />
                {labelOf(t)}
              </label>
            ))}
          </div>
          <p className="mt-1.5 text-xs text-slate-500">Si a una fila le falta alguno, no se crea el lead y queda registrada con error para corregirla.</p>
        </fieldset>
      )}

      {testResult && (
        <div className={`animate-fade-in rounded-xl px-3 py-2 text-sm ${testResult.ok ? "bg-emerald-50 text-emerald-900" : "bg-red-50 text-red-800"}`} role="status">
          {testResult.ok ? (
            <>
              Con esa fila se crearía el lead <strong>{String((testResult.data as { name?: string })?.name ?? (testResult.data as { email?: string })?.email ?? "sin nombre")}</strong>
              {(testResult.data as { email?: string })?.email ? ` · ${(testResult.data as { email?: string }).email}` : ""}
              {(testResult.data as { phone?: string })?.phone ? ` · ${(testResult.data as { phone?: string }).phone}` : ""}.
            </>
          ) : (
            <>No se crearía: {testResult.errors?.join(" · ")}</>
          )}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <Button size="sm" onClick={save} loading={saving} disabled={headers.length === 0}>
          {saving ? "Guardando…" : "Guardar mapeo"}
        </Button>
        <Button size="sm" variant="secondary" onClick={test} loading={testing} disabled={headers.length === 0 || !hasSample}>
          Probar con el ejemplo
        </Button>
        {!hasSample && headers.length > 0 && <span className="self-center text-xs text-slate-500">Completá algún valor en «Ejemplo» para probar.</span>}
      </div>
    </div>
  );
}

// ─── Kodexa Scout ───────────────────────────────────────────────────────

function ScoutSection({ items, enabled, onChanged }: { items: IntegrationItem[]; enabled: boolean; onChanged: () => void }) {
  const toast = useToast();
  const confirm = useConfirm();
  const [name, setName] = useState("Kodexa Scout");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reveal, setReveal] = useState<{ secret: string; endpoint: string } | null>(null);

  async function copy(text: string, what: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${what} copiado`);
    } catch {
      toast.error("No se pudo copiar", "Seleccioná el texto y copialo a mano.");
    }
  }

  async function call(key: string, url: string, init: RequestInit) {
    setBusy(key);
    setError(null);
    const res = await apiFetch(url, init);
    setBusy(null);
    if (!res.ok) {
      setError(await readApiError(res));
      return null;
    }
    return res.json().catch(() => ({}));
  }

  async function create(e: React.FormEvent) {
    e.preventDefault();
    const value = name.trim();
    if (!value || busy) return;
    const body = await call("create", "/api/integrations/lead-sources", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "kodexa_scout", name: value }),
    });
    if (!body) return;
    setReveal({ secret: body.secret, endpoint: body.endpoint });
    onChanged();
  }

  async function rotate(item: IntegrationItem) {
    const ok = await confirm({ title: "¿Regenerar el secreto?", description: "El secreto anterior deja de funcionar: tenés que actualizarlo en el .env de Kodexa Scout.", confirmLabel: "Regenerar" });
    if (!ok) return;
    const body = await call(`rotate-${item.id}`, `/api/integrations/lead-sources/${item.id}/secret`, { method: "POST" });
    if (body?.secret && item.endpoint) setReveal({ secret: body.secret, endpoint: item.endpoint });
  }

  async function setStatus(item: IntegrationItem, status: "active" | "paused") {
    const body = await call(`status-${item.id}`, `/api/integrations/lead-sources/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (body) {
      toast.success(status === "active" ? "Integración activada" : "Integración en pausa");
      onChanged();
    }
  }

  async function remove(item: IntegrationItem) {
    const ok = await confirm({ title: "¿Eliminar la conexión?", description: "Scout deja de poder enviar leads. Los leads ya creados en Nodo no se tocan.", confirmLabel: "Eliminar", tone: "danger" });
    if (!ok) return;
    const body = await call(`delete-${item.id}`, `/api/integrations/lead-sources/${item.id}`, { method: "DELETE" });
    if (body) onChanged();
  }

  const envBlock = reveal ? `NODO_INGEST_URL=${reveal.endpoint}\nNODO_INGEST_SECRET=${reveal.secret}` : "";

  return (
    <Card className="p-5">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-500 text-white" aria-hidden>
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8">
            <circle cx="12" cy="12" r="8" />
            <circle cx="12" cy="12" r="3" />
            <path d="M12 4v3M12 17v3M4 12h3M17 12h3" />
          </svg>
        </span>
        <div>
          <h2 className="display text-[15px] font-bold text-slate-900">Kodexa Scout</h2>
          <p className="mt-0.5 max-w-lg text-sm text-slate-500">
            Los negocios que revisás en Scout y elegís con «Enviar a Nodo» entran como leads. Reenviar el mismo negocio no lo duplica, y no hay sincronización de
            vuelta hacia Scout.
          </p>
        </div>
      </div>

      {error && (
        <div className="mt-4">
          <InlineAlert onDismiss={() => setError(null)}>{error}</InlineAlert>
        </div>
      )}

      <div className="mt-4 space-y-3">
        {items.map((item) => (
          <div key={item.id} className="rounded-xl border border-slate-200 p-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-medium text-slate-900">{item.name}</span>
              <StatusBadge status={item.status} />
              <span className="ml-auto text-xs text-slate-500">
                {item.stats.processed} recibidos · {item.stats.failed} con error · último envío {timeAgo(item.lastEventAt)}
              </span>
            </div>
            {item.lastError && <p className="mt-2 text-xs text-red-600">Último error: {item.lastError}</p>}
            <div className="mt-3 flex flex-wrap gap-2">
              {item.status === "paused" ? (
                <Button size="sm" variant="secondary" loading={busy === `status-${item.id}`} onClick={() => setStatus(item, "active")}>
                  Activar
                </Button>
              ) : (
                <Button size="sm" variant="secondary" loading={busy === `status-${item.id}`} onClick={() => setStatus(item, "paused")}>
                  Pausar
                </Button>
              )}
              <Button size="sm" variant="secondary" loading={busy === `rotate-${item.id}`} onClick={() => rotate(item)}>
                Regenerar secreto
              </Button>
              <Button size="sm" variant="ghost" onClick={() => remove(item)}>
                Eliminar
              </Button>
            </div>
          </div>
        ))}
      </div>

      {items.length === 0 && (
        <form onSubmit={create} className="mt-4 flex flex-wrap items-end gap-2">
          <div className="min-w-56 flex-1">
            <Label htmlFor="scout-name">Nueva conexión</Label>
            <Input id="scout-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} disabled={!enabled} />
          </div>
          <Button type="submit" loading={busy === "create"} disabled={!enabled || !name.trim()}>
            Conectar Kodexa Scout
          </Button>
        </form>
      )}

      <Modal
        open={!!reveal}
        onClose={() => setReveal(null)}
        title="Conectá Kodexa Scout"
        description="Copiá estas dos líneas en el archivo .env de Kodexa Scout y reiniciá la app y el worker. El secreto no se vuelve a mostrar."
        maxWidth="max-w-xl"
      >
        {reveal && (
          <div className="space-y-3 text-sm">
            <textarea
              readOnly
              aria-label="Variables para el .env de Scout"
              value={envBlock}
              rows={3}
              className="w-full rounded-xl border border-slate-200 bg-surface p-3 font-mono text-[11px] text-slate-700"
              onFocus={(e) => e.currentTarget.select()}
            />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => copy(envBlock, "Variables")}>
                Copiar
              </Button>
              <Button type="button" onClick={() => setReveal(null)}>
                Listo, ya lo guardé
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </Card>
  );
}

// ─── Instagram (en desarrollo) ──────────────────────────────────────────

function InstagramComingSoon() {
  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-200 text-slate-500" aria-hidden>
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8">
              <rect x="3" y="3" width="18" height="18" rx="5" />
              <circle cx="12" cy="12" r="4" />
              <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
            </svg>
          </span>
          <div>
            <h2 className="display text-[15px] font-bold text-slate-700">Instagram</h2>
            <p className="mt-0.5 max-w-lg text-sm text-slate-500">
              Los mensajes directos de tu cuenta profesional entrarán como leads. Estamos terminando la conexión con Meta; mientras tanto podés capturar leads con
              un formulario web, Google Sheets o Kodexa Scout.
            </p>
          </div>
        </div>
        <Badge variant="warning">En desarrollo</Badge>
      </div>
    </Card>
  );
}

// ─── Formulario web ─────────────────────────────────────────────────────

interface TagLite {
  id: string;
  name: string;
  color: string | null;
}
interface FormReveal {
  name: string;
  endpoint: string;
  secret: string | null;
}

function WebFormSection({
  items,
  enabled,
  tags: initialTags,
  customFields,
  onChanged,
}: {
  items: IntegrationItem[];
  enabled: boolean;
  tags: TagLite[];
  customFields: { id: string; label: string }[];
  onChanged: () => void;
}) {
  const [name, setName] = useState("");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reveal, setReveal] = useState<FormReveal | null>(null);
  const [tags, setTags] = useState(initialTags);
  useEffect(() => setTags(initialTags), [initialTags]);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    const value = name.trim();
    if (!value || creating) return;
    setCreating(true);
    setError(null);
    const res = await apiFetch("/api/integrations/lead-sources", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "web_form", name: value }),
    });
    setCreating(false);
    if (!res.ok) return setError(await readApiError(res));
    const body = await res.json();
    setName("");
    setReveal({ name: value, endpoint: body.endpoint, secret: body.secret });
    onChanged();
  }

  return (
    <Card className="p-5">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-600 text-white" aria-hidden>
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8">
            <circle cx="12" cy="12" r="9" />
            <path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z" />
          </svg>
        </span>
        <div>
          <h2 className="display text-[15px] font-bold text-slate-900">Formulario web</h2>
          <p className="mt-0.5 max-w-lg text-sm text-slate-500">
            Lo que completan las personas en el formulario de tu sitio o landing entra como lead. Creá una conexión por cada sitio: cada una tiene su propia URL,
            su mapeo de campos y sus etiquetas, así sabés de dónde llegó cada lead.
          </p>
        </div>
      </div>

      {error && (
        <div className="mt-4">
          <InlineAlert onDismiss={() => setError(null)}>{error}</InlineAlert>
        </div>
      )}

      <div className="mt-4 space-y-3">
        {items.map((item) => (
          <WebFormItem
            key={item.id}
            item={item}
            tags={tags}
            onTagCreated={(t) => setTags((prev) => (prev.some((p) => p.id === t.id) ? prev : [...prev, t].sort((a, b) => a.name.localeCompare(b.name, "es"))))}
            customFields={customFields}
            onChanged={onChanged}
            onReveal={setReveal}
          />
        ))}
      </div>

      <form onSubmit={create} className="mt-4 flex flex-wrap items-end gap-2">
        <div className="min-w-56 flex-1">
          <Label htmlFor="form-name">Nueva conexión</Label>
          <Input id="form-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="Ej: Landing de inmobiliarias" disabled={!enabled} />
        </div>
        <Button type="submit" loading={creating} disabled={!enabled || !name.trim()}>
          {creating ? "Creando…" : "Crear conexión"}
        </Button>
      </form>

      <FormHelpModal reveal={reveal} onClose={() => setReveal(null)} />
    </Card>
  );
}

function WebFormItem({
  item,
  tags,
  onTagCreated,
  customFields,
  onChanged,
  onReveal,
}: {
  item: IntegrationItem;
  tags: TagLite[];
  onTagCreated: (tag: TagLite) => void;
  customFields: { id: string; label: string }[];
  onChanged: () => void;
  onReveal: (r: FormReveal) => void;
}) {
  const toast = useToast();
  const confirm = useConfirm();
  const config = item.config as { headers?: string[]; tagIds?: string[]; allowedOrigins?: string[]; redirectUrl?: string | null };
  const [open, setOpen] = useState(false);
  const [mappingOpen, setMappingOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tagIds, setTagIds] = useState<string[]>(config.tagIds ?? []);
  const [newTag, setNewTag] = useState("");
  const [origins, setOrigins] = useState((config.allowedOrigins ?? []).join("\n"));
  const [redirect, setRedirect] = useState(config.redirectUrl ?? "");

  // Si cambia lo guardado (otro guardado, recarga), el editor lo refleja.
  const savedKey = JSON.stringify([config.tagIds, config.allowedOrigins, config.redirectUrl]);
  useEffect(() => {
    setTagIds(config.tagIds ?? []);
    setOrigins((config.allowedOrigins ?? []).join("\n"));
    setRedirect(config.redirectUrl ?? "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [savedKey]);

  const savedOrigins = config.allowedOrigins ?? [];

  async function call(key: string, url: string, init: RequestInit) {
    setBusy(key);
    setError(null);
    const res = await apiFetch(url, init);
    setBusy(null);
    if (!res.ok) {
      setError(await readApiError(res));
      return null;
    }
    return res.json().catch(() => ({}));
  }

  async function patch(key: string, body: Record<string, unknown>, success: string) {
    const ok = await call(key, `/api/integrations/lead-sources/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (ok) {
      toast.success(success);
      onChanged();
    }
  }

  async function copy(text: string, what: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${what} copiado`);
    } catch {
      toast.error("No se pudo copiar", "Seleccioná el texto y copialo a mano.");
    }
  }

  function toggleTag(id: string) {
    setTagIds((prev) => (prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id]));
  }

  async function createTag() {
    const value = newTag.trim();
    if (!value || busy) return;
    const existing = tags.find((t) => t.name.trim().toLowerCase() === value.toLowerCase());
    if (existing) {
      setTagIds((prev) => (prev.includes(existing.id) ? prev : [...prev, existing.id]));
      setNewTag("");
      return;
    }
    const tag = await call("tag", "/api/tags", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: value }) });
    if (!tag?.id) return;
    onTagCreated({ id: tag.id, name: tag.name, color: tag.color ?? null });
    setTagIds((prev) => [...prev, tag.id]);
    setNewTag("");
  }

  function saveOrigins() {
    const list = origins.split(/[\s,]+/).map((o) => o.trim()).filter(Boolean);
    const bad = list.find((o) => !normalizeOrigin(o));
    if (bad) return setError(`«${bad}» no parece un dominio. Escribilo así: misitio.com`);
    void patch("origins", { config: { allowedOrigins: list } }, list.length ? "Sitios permitidos guardados" : "Ahora acepta envíos de cualquier sitio");
  }

  function saveRedirect() {
    const value = redirect.trim();
    if (value && !safeWebUrl(value)) return setError("La dirección de redirección tiene que empezar con http:// o https://");
    void patch("redirect", { config: { redirectUrl: value || null } }, "Redirección guardada");
  }

  async function setStatus(status: "active" | "paused") {
    await patch("status", { status }, status === "active" ? "Formulario activado" : "Formulario en pausa");
  }

  async function rotate() {
    const ok = await confirm({
      title: "¿Regenerar el secreto?",
      description: "Solo lo usan los envíos desde un servidor. El anterior deja de funcionar en el acto; los formularios del sitio no se ven afectados.",
      confirmLabel: "Regenerar",
    });
    if (!ok) return;
    const body = await call("rotate", `/api/integrations/lead-sources/${item.id}/secret`, { method: "POST" });
    if (body?.secret && item.endpoint) onReveal({ name: item.name, endpoint: item.endpoint, secret: body.secret });
  }

  async function remove() {
    const ok = await confirm({
      title: "¿Eliminar la conexión?",
      description: "El formulario de ese sitio deja de enviar leads a Nodo. Los leads ya creados no se tocan.",
      confirmLabel: "Eliminar",
      tone: "danger",
    });
    if (!ok) return;
    const body = await call("delete", `/api/integrations/lead-sources/${item.id}`, { method: "DELETE" });
    if (body) onChanged();
  }

  const tagsDirty = JSON.stringify([...tagIds].sort()) !== JSON.stringify([...(config.tagIds ?? [])].sort());
  const originsDirty = origins.split(/[\s,]+/).filter(Boolean).join("|") !== savedOrigins.join("|");
  const redirectDirty = redirect.trim() !== (config.redirectUrl ?? "");
  const appliedTags = tags.filter((t) => (config.tagIds ?? []).includes(t.id));

  return (
    <div className="rounded-xl border border-slate-200 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-medium text-slate-900">{item.name}</span>
        <StatusBadge status={item.status} />
        {appliedTags.map((t) => (
          <span key={t.id} className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${tagBadgeClass(t)}`}>
            {t.name}
          </span>
        ))}
        <span className="ml-auto text-xs text-slate-500">
          {item.stats.processed} recibidos · {item.stats.failed} con error · último envío {timeAgo(item.lastEventAt)}
        </span>
      </div>
      {item.lastError && item.stats.failed > 0 && <p className="mt-2 text-xs text-red-600">Último error: {item.lastError}</p>}

      {item.endpoint && (
        <div className="mt-3 flex gap-2">
          <Input readOnly value={item.endpoint} aria-label={`URL del formulario ${item.name}`} className="h-8 py-1 font-mono text-xs" onFocus={(e) => e.currentTarget.select()} />
          <Button type="button" size="sm" variant="secondary" onClick={() => copy(item.endpoint!, "URL")}>
            Copiar
          </Button>
          <Button type="button" size="sm" variant="secondary" onClick={() => onReveal({ name: item.name, endpoint: item.endpoint!, secret: null })}>
            Cómo conectarlo
          </Button>
        </div>
      )}
      {savedOrigins.length === 0 && (
        <p className="mt-2 text-xs text-amber-700">Acepta envíos desde cualquier sitio. Recomendado: indicá abajo los dominios de tu sitio para que solo ellos puedan enviar.</p>
      )}

      {error && (
        <div className="mt-3">
          <InlineAlert onDismiss={() => setError(null)}>{error}</InlineAlert>
        </div>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="sm" variant="secondary" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
          {open ? "Ocultar configuración" : "Configurar"}
        </Button>
        {item.status === "paused" ? (
          <Button size="sm" variant="secondary" loading={busy === "status"} disabled={!!busy} onClick={() => setStatus("active")}>
            Activar
          </Button>
        ) : (
          <Button size="sm" variant="secondary" loading={busy === "status"} disabled={!!busy} onClick={() => setStatus("paused")}>
            Pausar
          </Button>
        )}
        <Button size="sm" variant="ghost" loading={busy === "rotate"} disabled={!!busy} onClick={rotate}>
          Regenerar secreto
        </Button>
        <Button size="sm" variant="ghost" className="text-red-600 hover:bg-red-50 hover:text-red-700" loading={busy === "delete"} disabled={!!busy} onClick={remove}>
          Eliminar
        </Button>
      </div>

      {open && (
        <div className="mt-4 animate-fade-in space-y-5 border-t border-slate-100 pt-4">
          <section aria-labelledby={`tags-${item.id}`}>
            <h3 id={`tags-${item.id}`} className="text-sm font-semibold text-slate-900">
              Etiquetas automáticas
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">Cada lead que entre por este formulario se etiqueta solo. Sirve para distinguir de qué sitio o landing llegó.</p>
            <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Etiquetas">
              {tags.map((t) => {
                const on = tagIds.includes(t.id);
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => toggleTag(t.id)}
                    aria-pressed={on}
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset transition-shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${tagBadgeClass(t)} ${
                      on ? "shadow-[0_0_0_2px_var(--color-brand-500)]" : "opacity-80 hover:opacity-100"
                    }`}
                  >
                    {on && <span aria-hidden>✓</span>}
                    {t.name}
                  </button>
                );
              })}
              {tags.length === 0 && <span className="text-xs text-slate-500">Todavía no hay etiquetas. Creá la primera acá abajo.</span>}
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              <Input
                value={newTag}
                onChange={(e) => setNewTag(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void createTag();
                  }
                }}
                maxLength={40}
                placeholder="Nueva etiqueta (ej.: Inmobiliaria)"
                aria-label="Nueva etiqueta"
                className="h-8 w-64 max-w-full py-1 text-xs"
              />
              <Button size="sm" variant="secondary" onClick={() => void createTag()} disabled={!newTag.trim() || !!busy} loading={busy === "tag"}>
                Crear
              </Button>
              <Button size="sm" onClick={() => patch("tags", { config: { tagIds } }, "Etiquetas guardadas")} disabled={!tagsDirty || !!busy} loading={busy === "tags"}>
                Guardar etiquetas
              </Button>
            </div>
          </section>

          <section aria-labelledby={`origins-${item.id}`}>
            <h3 id={`origins-${item.id}`} className="text-sm font-semibold text-slate-900">
              Sitios permitidos
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Un dominio por línea (ej. <code className="rounded bg-slate-100 px-1">misitio.com</code>). Solo esos sitios podrán enviar el formulario. Si lo dejás
              vacío, acepta de cualquiera.
            </p>
            <textarea
              value={origins}
              onChange={(e) => setOrigins(e.target.value)}
              rows={3}
              aria-label="Sitios permitidos"
              placeholder={"misitio.com\nlanding.misitio.com"}
              className="mt-2 w-full max-w-md rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs"
            />
            <div className="mt-1.5">
              <Button size="sm" onClick={saveOrigins} disabled={!originsDirty || !!busy} loading={busy === "origins"}>
                Guardar sitios
              </Button>
            </div>
          </section>

          <section aria-labelledby={`redirect-${item.id}`}>
            <h3 id={`redirect-${item.id}`} className="text-sm font-semibold text-slate-900">
              Después de enviar (opcional)
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Si tu formulario es un <code className="rounded bg-slate-100 px-1">&lt;form&gt;</code> HTML común, a dónde vuelve la persona (por ejemplo, tu página de
              gracias). Sin esto, ve un mensaje de agradecimiento de Nodo.
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              <Input
                value={redirect}
                onChange={(e) => setRedirect(e.target.value)}
                placeholder="https://misitio.com/gracias"
                aria-label="Página de agradecimiento"
                className="h-8 w-80 max-w-full py-1 text-xs"
              />
              <Button size="sm" onClick={saveRedirect} disabled={!redirectDirty || !!busy} loading={busy === "redirect"}>
                Guardar
              </Button>
            </div>
          </section>

          <section aria-labelledby={`mapping-${item.id}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 id={`mapping-${item.id}`} className="text-sm font-semibold text-slate-900">
                  Campos del formulario
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Nodo reconoce solo los campos comunes (nombre, email, teléfono, mensaje); lo demás va a la nota del lead. Acá podés elegir otro destino para cada campo.
                </p>
              </div>
              <Button size="sm" variant="secondary" onClick={() => setMappingOpen((v) => !v)} aria-expanded={mappingOpen}>
                {mappingOpen ? "Ocultar campos" : `Ver campos${(config.headers ?? []).length ? ` (${(config.headers ?? []).length})` : ""}`}
              </Button>
            </div>
            {mappingOpen && <MappingEditor item={item} customFields={customFields} onSaved={onChanged} kind="form" />}
          </section>
        </div>
      )}

      <EventsPanel integration={item} />
    </div>
  );
}

function CodeBlock({ label, text, onCopy }: { label: string; text: string; onCopy: (text: string, what: string) => void }) {
  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium text-slate-700">{label}</p>
        <Button type="button" size="sm" variant="secondary" onClick={() => onCopy(text, "Código")}>
          Copiar
        </Button>
      </div>
      <pre className="mt-1 max-h-56 overflow-auto rounded-lg bg-surface p-3 font-mono text-[11px] leading-relaxed text-slate-700">{text}</pre>
    </div>
  );
}

function FormHelpModal({ reveal, onClose }: { reveal: FormReveal | null; onClose: () => void }) {
  const toast = useToast();
  const snippets = useMemo(() => (reveal ? buildFormSnippets(reveal.endpoint) : null), [reveal]);

  async function copy(text: string, what: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${what} copiado`);
    } catch {
      toast.error("No se pudo copiar", "Seleccioná el texto y copialo a mano.");
    }
  }

  return (
    <Modal
      open={!!reveal}
      onClose={onClose}
      title={reveal ? `Conectá «${reveal.name}»` : undefined}
      description="Elegí cómo vas a enviar el formulario. Los campos se detectan solos: mandá una prueba y los vas a ver en «Configurar → Campos del formulario»."
      maxWidth="max-w-2xl"
    >
      {reveal && snippets && (
        <div className="space-y-5 text-sm">
          <div>
            <p className="text-xs font-medium text-slate-700">URL del formulario</p>
            <div className="mt-1 flex gap-2">
              <Input readOnly value={reveal.endpoint} aria-label="URL del formulario" className="h-8 py-1 font-mono text-xs" onFocus={(e) => e.currentTarget.select()} />
              <Button type="button" size="sm" variant="secondary" onClick={() => copy(reveal.endpoint, "URL")}>
                Copiar
              </Button>
            </div>
          </div>

          <section className="space-y-2">
            <h3 className="font-semibold text-slate-900">Opción 1 · Constructor de sitios (WordPress, Elementor, Webflow, Wix, Tally…)</h3>
            <p className="text-slate-600">
              En los ajustes del formulario buscá <strong>Webhook</strong> (o «Enviar a una URL»), pegá la URL de arriba y dejá el método en <strong>POST</strong>. No hace
              falta código ni secreto.
            </p>
          </section>

          <section className="space-y-2">
            <h3 className="font-semibold text-slate-900">Opción 2 · Formulario HTML</h3>
            <p className="text-slate-600">Si tu formulario es HTML, apuntalo a la URL. Los nombres de los campos son libres: Nodo reconoce nombre, email, teléfono y mensaje.</p>
            <CodeBlock label="HTML" text={snippets.html} onCopy={copy} />
          </section>

          <section className="space-y-2">
            <h3 className="font-semibold text-slate-900">Opción 3 · JavaScript</h3>
            <CodeBlock label="fetch" text={snippets.fetch} onCopy={copy} />
            <p className="text-xs text-slate-500">
              Si la respuesta trae <code className="rounded bg-slate-100 px-1">ok: false</code> con <code className="rounded bg-slate-100 px-1">details</code>, son los
              datos que faltan o están mal (por ejemplo, un email inválido): mostráselos a la persona.
            </p>
          </section>

          <section className="space-y-2">
            <h3 className="font-semibold text-slate-900">Opción 4 · Desde un servidor</h3>
            <p className="text-slate-600">
              Para enviar desde tu backend usá el secreto como <code className="rounded bg-slate-100 px-1">Authorization: Bearer</code>. Funciona aunque hayas limitado
              los sitios permitidos.
            </p>
            <CodeBlock label="curl" text={snippets.curl} onCopy={copy} />
            {reveal.secret ? (
              <div>
                <p className="text-xs font-medium text-slate-700">Secreto (guardalo ahora: no se vuelve a mostrar)</p>
                <div className="mt-1 flex gap-2">
                  <Input readOnly value={reveal.secret} aria-label="Secreto" className="h-8 py-1 font-mono text-xs" onFocus={(e) => e.currentTarget.select()} />
                  <Button type="button" size="sm" variant="secondary" onClick={() => copy(reveal.secret!, "Secreto")}>
                    Copiar
                  </Button>
                </div>
                <p className="mt-1 text-xs text-slate-500">Los formularios de tu sitio (opciones 1 a 3) no lo usan: nunca lo pongas en el código de una página.</p>
              </div>
            ) : (
              <p className="text-xs text-slate-500">El secreto no se vuelve a mostrar. Si lo perdiste, usá «Regenerar secreto».</p>
            )}
          </section>

          <div className="space-y-1 rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
            <p>
              <strong className="text-slate-800">Anti-spam:</strong> el campo oculto <code className="rounded bg-slate-100 px-1">_hp</code> tiene que quedar vacío; si un
              robot lo completa, Nodo descarta el envío sin avisarle.
            </p>
            <p>
              <strong className="text-slate-800">Página de origen:</strong> si mandás <code className="rounded bg-slate-100 px-1">_page</code> con la dirección de la
              página, queda en el historial del lead junto con la campaña (utm) si la hay.
            </p>
          </div>

          <div className="flex justify-end">
            <Button type="button" onClick={onClose}>
              {reveal.secret ? "Listo, ya lo guardé" : "Cerrar"}
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
