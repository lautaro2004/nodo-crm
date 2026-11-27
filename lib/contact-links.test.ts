import { describe, expect, it } from "vitest";

import { mapsUrl, parseOriginNote, safeWebUrl, siteHost, whatsappInfo } from "@/lib/contact-links";

describe("safeWebUrl", () => {
  it("acepta http/https y agrega https si falta el esquema", () => {
    expect(safeWebUrl("http://estudio-soto.com.ar")).toBe("http://estudio-soto.com.ar/");
    expect(safeWebUrl("www.estudio.com.ar/contacto")).toBe("https://www.estudio.com.ar/contacto");
  });
  it("rechaza esquemas peligrosos y valores inválidos", () => {
    expect(safeWebUrl("javascript:alert(1)")).toBeNull();
    expect(safeWebUrl("data:text/html,hola")).toBeNull();
    expect(safeWebUrl("mailto:a@b.com")).toBeNull();
    expect(safeWebUrl("sin dominio")).toBeNull();
    expect(safeWebUrl("localhost")).toBeNull();
    expect(safeWebUrl("")).toBeNull();
    expect(safeWebUrl(null)).toBeNull();
  });
  it("siteHost quita www", () => {
    expect(siteHost("https://www.estudio.com.ar/x")).toBe("estudio.com.ar");
  });
});

describe("whatsappInfo", () => {
  it("+54 9 = celular", () => {
    expect(whatsappInfo("+5492994123456")).toEqual({ url: "https://wa.me/5492994123456", likelyMobile: true });
    expect(whatsappInfo("+54 9 299 412-3456")?.likelyMobile).toBe(true);
  });
  it("prefijo 15 = celular, se convierte a formato internacional", () => {
    expect(whatsappInfo("0299 15 4123456")).toEqual({ url: "https://wa.me/5492994123456", likelyMobile: true });
    expect(whatsappInfo("011 15 4123 4567")).toEqual({ url: "https://wa.me/5491141234567", likelyMobile: true });
  });
  it("área + número sin marcas = no confirmado (se ofrece probar)", () => {
    expect(whatsappInfo("02994483066")).toEqual({ url: "https://wa.me/5492994483066", likelyMobile: false });
    expect(whatsappInfo("+54 299 4483066")).toEqual({ url: "https://wa.me/5492994483066", likelyMobile: false });
  });
  it("otros países y valores inválidos", () => {
    expect(whatsappInfo("+34 612 345 678")).toEqual({ url: "https://wa.me/34612345678", likelyMobile: false });
    expect(whatsappInfo("123")).toBeNull();
    expect(whatsappInfo(null)).toBeNull();
  });
});

describe("parseOriginNote", () => {
  it("lee los datos que deja Scout", () => {
    const body = [
      "Enviado desde Kodexa Scout.",
      "Sitio web: http://estudio-soto.com.ar",
      "Categoría: Servicios legales",
      "Zona: Neuquén, Argentina",
      "Dirección: J B Alberdi 254, 1° Piso, 8300 Ciudad de Neuquén, Neuquén",
      "Notas de Scout: llamar a la tarde",
      "y preguntar por Carlos",
    ].join("\n");
    expect(parseOriginNote(body)).toEqual({
      website: "http://estudio-soto.com.ar",
      category: "Servicios legales",
      zone: "Neuquén, Argentina",
      address: "J B Alberdi 254, 1° Piso, 8300 Ciudad de Neuquén, Neuquén",
      notes: "llamar a la tarde\ny preguntar por Carlos",
    });
  });
  it("sin datos devuelve todo null", () => {
    expect(parseOriginNote(null).website).toBeNull();
    expect(parseOriginNote("Enviado desde Kodexa Scout.").category).toBeNull();
  });
  it("mapsUrl codifica la dirección", () => {
    expect(mapsUrl("Alberdi 254, Neuquén")).toContain("query=Alberdi%20254%2C%20Neuqu");
  });
});
