import { describe, expect, it } from "vitest";
import { centavosParaTexto, formatarData, formatarReais, textoParaCentavos } from "./dinheiro";

describe("dinheiro", () => {
  it("formata reais", () => {
    expect(formatarReais(12345)).toBe("R$ 123,45");
    expect(formatarReais(123456789)).toBe("R$ 1.234.567,89");
  });
  it("lê valores digitados", () => {
    expect(textoParaCentavos("123,45")).toBe(12345);
    expect(textoParaCentavos("1.234,56")).toBe(123456);
    expect(textoParaCentavos("1234.56")).toBe(123456);
    expect(textoParaCentavos("R$ 12")).toBe(1200);
    expect(textoParaCentavos("0,1")).toBe(10);
    expect(textoParaCentavos("")).toBeNull();
    expect(textoParaCentavos("abc")).toBeNull();
  });
  it("converte centavos para texto de edição", () => {
    expect(centavosParaTexto(12345)).toBe("123,45");
    expect(centavosParaTexto(null)).toBe("");
  });
  it("formata data", () => {
    expect(formatarData("2020-01-02")).toBe("02/01/2020");
  });
});
