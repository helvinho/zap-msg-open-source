import { describe, expect, it } from "vitest";
import { lerBackup, lerConfigDeJson } from "./armazenamento";
import { configPadrao } from "./tipos";

describe("instruções de leitura", () => {
  it("inicia sem regras de lojas", () => {
    expect(configPadrao().instrucoes).toEqual([]);
  });

  it("preserva as regras salvas no aparelho e no backup", () => {
    const config = { ...configPadrao(), instrucoes: ["Classificar tinta em Pintura."] };
    expect(lerConfigDeJson(config)).toEqual(config);
    expect(lerBackup(JSON.stringify({ app: "zap-msg", config }))).toEqual(config);
  });
});
