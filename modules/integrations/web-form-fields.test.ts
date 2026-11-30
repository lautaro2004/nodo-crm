import { describe, expect, it } from "vitest";

import {
  buildFormMapping,
  describeSubmissionPage,
  flattenFields,
  guessFormTarget,
  isIgnoredField,
  joinNameFields,
  normalizeOrigin,
  originAllowed,
} from "@/modules/integrations/web-form-fields";

describe("flattenFields", () => {
  it("aplana valores simples y listas", () => {
    expect(flattenFields({ nombre: " Ana ", edad: 30, acepta: true, intereses: ["a", "b"], vacio: "", nulo: null })).toEqual({
      nombre: "Ana",
      edad: "30",
      acepta: "true",
      intereses: "a, b",
    });
  });
  it("usa solo `data` cuando viene de un constructor de sitios (Webflow)", () => {
    expect(flattenFields({ name: "Formulario contacto", site: "abc", data: { Nombre: "Ana", Email: "a@b.com" } })).toEqual({ Nombre: "Ana", Email: "a@b.com" });
  });
  it("entiende los campos de Elementor", () => {
    expect(
      flattenFields({ form_id: "x", "fields[nombre][value]": "Ana", "fields[nombre][type]": "text", "fields[email][value]": "a@b.com" })
    ).toEqual({ form_id: "x", nombre: "Ana", email: "a@b.com" });
  });
  it("ignora lo que no es un objeto y limita la cantidad de campos", () => {
    expect(flattenFields("hola")).toEqual({});
    const many = Object.fromEntries(Array.from({ length: 150 }, (_, i) => [`c${i}`, "x"]));
    expect(Object.keys(flattenFields(many))).toHaveLength(100);
  });
});

describe("campos ignorados", () => {
  it("control, captcha, contraseñas y tarjetas", () => {
    for (const f of ["_hp", "_page", "g-recaptcha-response", "cf-turnstile-response", "password", "contraseña", "tarjeta_numero", "cvv"]) expect(isIgnoredField(f)).toBe(true);
    for (const f of ["nombre", "email", "mensaje", "telefono"]) expect(isIgnoredField(f)).toBe(false);
  });
});

describe("guessFormTarget", () => {
  it("deduce por nombre", () => {
    expect(guessFormTarget("Email")).toBe("email");
    expect(guessFormTarget("correo_electronico")).toBe("email");
    expect(guessFormTarget("telefono")).toBe("phone");
    expect(guessFormTarget("WhatsApp")).toBe("phone");
    expect(guessFormTarget("hotel")).toBe("note"); // "tel" dentro de otra palabra no es teléfono
    expect(guessFormTarget("Nombre completo")).toBe("name");
    expect(guessFormTarget("apellido")).toBe("name");
    expect(guessFormTarget("nombre_empresa")).toBe("note");
    expect(guessFormTarget("mensaje")).toBe("note");
    expect(guessFormTarget("presupuesto")).toBe("note");
  });
  it("prioriza un campo personalizado con el mismo nombre", () => {
    expect(guessFormTarget("Presupuesto", [{ id: "cf123456789", label: "presupuesto" }])).toBe("cf:cf123456789");
  });
});

describe("buildFormMapping / joinNameFields", () => {
  it("lo guardado manda, lo sensible se ignora y el resto se deduce", () => {
    expect(buildFormMapping(["nombre", "email", "password", "extra"], { extra: "ignore", nombre: "note" }, [])).toEqual({
      nombre: "note",
      email: "email",
      password: "ignore",
      extra: "ignore",
    });
  });
  it("junta nombre y apellido", () => {
    const joined = joinNameFields({ nombre: "Ana", apellido: "Pérez", email: "a@b.com" }, { nombre: "name", apellido: "name", email: "email" });
    expect(joined.values).toEqual({ email: "a@b.com", __name: "Ana Pérez" });
    expect(joined.mapping).toEqual({ email: "email", __name: "name" });
  });
  it("con un solo campo de nombre no cambia nada", () => {
    const input = { values: { nombre: "Ana" }, mapping: { nombre: "name" as const } };
    expect(joinNameFields(input.values, input.mapping)).toEqual(input);
  });
});

describe("dominios permitidos", () => {
  it("normaliza", () => {
    expect(normalizeOrigin("https://www.MiSitio.com/contacto?x=1")).toBe("misitio.com");
    expect(normalizeOrigin("misitio.com")).toBe("misitio.com");
    expect(normalizeOrigin("http://localhost:3000")).toBe("localhost:3000");
    expect(normalizeOrigin("no es un dominio")).toBeNull();
    expect(normalizeOrigin("")).toBeNull();
  });
  it("compara ignorando www y protocolo", () => {
    expect(originAllowed(["misitio.com"], "https://www.misitio.com")).toBe(true);
    expect(originAllowed(["https://misitio.com/"], "http://misitio.com")).toBe(true);
    expect(originAllowed(["misitio.com"], "https://otro.com")).toBe(false);
    expect(originAllowed(["misitio.com"], "https://misitio.com.evil.com")).toBe(false);
    expect(originAllowed(["misitio.com"], null)).toBe(false);
  });
});

describe("describeSubmissionPage", () => {
  it("deja la página sin parámetros y extrae la campaña", () => {
    expect(describeSubmissionPage("https://misitio.com/promo?utm_source=google&utm_medium=cpc&token=secreto")).toEqual({
      page: "https://misitio.com/promo",
      campaign: "google / cpc",
    });
    expect(describeSubmissionPage("javascript:alert(1)")).toEqual({ page: null, campaign: null });
  });
});
