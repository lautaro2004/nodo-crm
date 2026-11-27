import { describe, expect, it } from "vitest";

import { scoutLeadSchema, scoutLeadToData, scoutPayloadSchema, signScoutBody, verifyScoutSignature } from "@/modules/integrations/scout";

describe("scoutLeadToData", () => {
  it("arma nombre, contacto normalizado y una nota con el contexto", () => {
    const lead = scoutLeadSchema.parse({
      id: "cl1",
      name: "  Inmobiliaria Sur ",
      phone: "+54 341 555-1234",
      email: "Info@Sur.com.ar",
      websiteUrl: "https://sur.com.ar",
      category: "Inmobiliarias",
      region: "Santa Fe",
      country: "Argentina",
      notes: "Hablar con el dueño",
    });
    const data = scoutLeadToData(lead);
    expect(data.name).toBe("Inmobiliaria Sur");
    expect(data.email).toBe("info@sur.com.ar");
    expect(data.phone).toBe("+543415551234");
    expect(data.note).toContain("Sitio web: https://sur.com.ar");
    expect(data.note).toContain("Categoría: Inmobiliarias");
    expect(data.note).toContain("Zona: Santa Fe, Argentina");
    expect(data.note).toContain("Notas de Scout: Hablar con el dueño");
  });

  it("ignora email/teléfono inválidos en vez de rechazar el lead", () => {
    const data = scoutLeadToData(scoutLeadSchema.parse({ id: "x", name: "A", email: "no-es-email", phone: "12" }));
    expect(data.email).toBeNull();
    expect(data.phone).toBeNull();
    expect(data.note).toBeNull();
  });
});

describe("payload y firma", () => {
  it("exige id y nombre, y limita 50 leads", () => {
    expect(scoutPayloadSchema.safeParse({ leads: [{ id: "", name: "A" }] }).success).toBe(false);
    expect(scoutPayloadSchema.safeParse({ leads: Array.from({ length: 51 }, (_, i) => ({ id: `i${i}`, name: "A" })) }).success).toBe(false);
    expect(scoutPayloadSchema.safeParse({ test: true }).success).toBe(true);
  });

  it("verifica la firma HMAC con ventana de tiempo", () => {
    const body = JSON.stringify({ test: true });
    const ts = String(Date.now());
    const sig = signScoutBody("secreto", ts, body);
    expect(verifyScoutSignature("secreto", body, ts, sig)).toBe("ok");
    expect(verifyScoutSignature("otro", body, ts, sig)).toBe("invalid");
    expect(verifyScoutSignature("secreto", body, String(Date.now() - 10 * 60 * 1000), sig)).toBe("expired");
    expect(verifyScoutSignature("secreto", body, null, null)).toBe("missing");
  });
});
