import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { describe, expect, it } from "vitest";
import { esquemaSaida, itensCompletos, normalizarItem, normalizarSaida, promptSistema } from "./leitura";

const CATS = ["Grupo B", "Grupo A", "Outros"];

describe("leitura", () => {
  it("gera JSON schema aceito pelo SDK, com categorias em enum", () => {
    const f = zodOutputFormat(esquemaSaida(CATS));
    const s = JSON.stringify(f.schema);
    expect(s).toContain("Grupo A");
    expect(f.schema.type).toBe("object");
  });

  it("normaliza reais → centavos e corrige campos ruins", () => {
    const r = normalizarSaida(
      {
        loja: " Loja Exemplo ",
        data: "01/01/2020",
        itens: [
          { descricao: " Material C ", quantidade: 5, unidade: "SC", valorTotal: 30, descontoItem: null, categoria: "Grupo B", elegivelDescontoGeral: false },
          { descricao: "Peça A", quantidade: 0, unidade: null, valorTotal: 16.105, descontoItem: 0.5, categoria: "Inventada", elegivelDescontoGeral: true },
        ],
        descontoGeral: 2,
        totalNota: 43.61,
        avisos: [" ", "Data ilegível"],
        formaPagamento: "pix",
      },
      CATS,
    );
    expect(r.loja).toBe("Loja Exemplo");
    expect(r.data).toBeNull();
    expect(r.itens[0]).toMatchObject({ descricao: "Material C", valorBrutoCentavos: 3000, descontoItemCentavos: 0, elegivelDescontoGeral: false });
    expect(r.itens[1]).toMatchObject({ quantidade: null, unidade: "", valorBrutoCentavos: 1611, descontoItemCentavos: 50, categoria: "Outros" });
    expect(r.descontoGeralCentavos).toBe(200);
    expect(r.totalNotaCentavos).toBe(4361);
    expect(r.avisos).toEqual(["Data ilegível"]);
    expect(r.formaPagamento).toBe("pix");
  });

  it("extrai os itens já fechados de um JSON pela metade", () => {
    const a = { descricao: 'Tubo 1/2" {curto}', quantidade: 2, unidade: "UN", valorTotal: 10, descontoItem: null, categoria: "Outros", elegivelDescontoGeral: true };
    const b = { ...a, descricao: "Produto [B]", categoria: "Grupo B" };
    const json = JSON.stringify({ loja: "Loja Exemplo", data: null, itens: [a, b], descontoGeral: null, totalNota: 20, avisos: [], formaPagamento: null });
    const corte = json.indexOf("Grupo B") + 3;
    expect(itensCompletos(json.slice(0, corte))).toEqual([a]);
    expect(itensCompletos(json)).toEqual([a, b]);
    expect(itensCompletos('{"loja":"Loja Exemplo","da')).toEqual([]);
    expect(normalizarItem(b, CATS)).toMatchObject({ descricao: "Produto [B]", valorBrutoCentavos: 1000, categoria: "Grupo B" });
    expect(normalizarItem({ descricao: 1 }, CATS)).toBeNull();
  });

  it("prompt inclui instruções, categorias e lojas", () => {
    const p = promptSistema({ categorias: CATS, instrucoes: ["Na Loja Exemplo material C sem desconto"], lojasConhecidas: ["Loja Exemplo"], hoje: "2020-01-01" });
    expect(p).toContain("1. Na Loja Exemplo material C sem desconto");
    expect(p).toContain("Grupo B | Grupo A | Outros");
    expect(p).toContain("Loja Exemplo");
  });
});
