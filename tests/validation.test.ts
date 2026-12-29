import { describe, expect, it } from "vitest";
import {
  formatPhone,
  isGenericText,
  isValidBrazilianPhone,
  passwordSchema,
  phoneSchema,
  profileSchema,
  validateProfileAddress,
} from "@/lib/validation/schemas";
import { searchNeighborhoods, searchStreets } from "@/lib/catalog";

describe("telefone brasileiro", () => {
  it("aceita celular de Rondônia com DDD 69", () => {
    expect(isValidBrazilianPhone("(69) 99988-7766")).toBe(true);
    expect(phoneSchema.parse("(69) 99988-7766")).toBe("+5569999887766");
  });
  it("aceita fixo e número com +55", () => {
    expect(isValidBrazilianPhone("69 3541-1234")).toBe(true);
    expect(isValidBrazilianPhone("+55 69 99988-7766")).toBe(true);
  });
  it("barra DDD inexistente, repetidos e celular sem 9", () => {
    expect(isValidBrazilianPhone("(20) 99988-7766")).toBe(false);
    expect(isValidBrazilianPhone("(69) 99999-9999")).toBe(false);
    expect(isValidBrazilianPhone("(69) 89988-7766")).toBe(false);
    expect(isValidBrazilianPhone("99988-7766")).toBe(false);
  });
  it("formata enquanto digita", () => {
    expect(formatPhone("69999887766")).toBe("(69) 99988-7766");
  });
});

describe("senha rígida", () => {
  it("aceita senha longa e variada", () => {
    expect(passwordSchema.safeParse("RioMamore#2026seguro").success).toBe(true);
  });
  it("barra senha curta ou simples", () => {
    expect(passwordSchema.safeParse("senha123").success).toBe(false);
    expect(passwordSchema.safeParse("abcdefghijkl").success).toBe(false);
    expect(passwordSchema.safeParse("Abcdefghijk1").success).toBe(false);
  });
});

describe("endereço anti-genérico", () => {
  it("detecta texto genérico", () => {
    expect(isGenericText("Rua Principal")).toBe(true);
    expect(isGenericText("teste")).toBe(true);
    expect(isGenericText("Avenida Leopoldo de Matos")).toBe(false);
  });
  it("exige bairro e rua do catálogo", () => {
    const base = {
      fullName: "Maria da Silva",
      phone: "(69) 99988-7766",
      neighborhoodId: null,
      neighborhoodName: "Centro",
      streetId: null,
      streetName: "Avenida Presidente Dutra",
      streetNumber: "123",
      complement: "",
      reference: "",
      outsideCatalog: false,
    };
    const parsed = profileSchema.parse(base);
    expect(validateProfileAddress(parsed)).toMatch(/lista oficial/);
  });
  it("fora do catálogo exige referência detalhada e texto real", () => {
    const parsed = profileSchema.parse({
      fullName: "Maria da Silva",
      phone: "(69) 99988-7766",
      neighborhoodId: null,
      neighborhoodName: "Bairro Novo Horizonte",
      streetId: null,
      streetName: "Rua das Castanheiras",
      streetNumber: "S/N",
      complement: "",
      reference: "perto",
      outsideCatalog: true,
    });
    expect(validateProfileAddress(parsed)).toMatch(/referência/);
  });
});

describe("catálogo real de Guajará-Mirim", () => {
  it("encontra bairros reais sem acento na busca", () => {
    const found = searchNeighborhoods("caetano");
    expect(found.some((n) => n.name === "Caetano")).toBe(true);
  });
  it("lista ruas reais do bairro", () => {
    const streets = searchStreets("Caetano", "leopoldo");
    expect(streets.some((s) => s.name.includes("Leopoldo de Matos"))).toBe(true);
  });
});
