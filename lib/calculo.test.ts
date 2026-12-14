import { describe, expect, it } from "vitest";
import { calcular, ratear } from "./calculo";
import { compraVazia, type Compra, type Item } from "./tipos";

const ORDEM = ["Grupo B", "Grupo A", "Outros"];

function item(p: Partial<Item>): Item {
  return {
    id: Math.random().toString(36),
    descricao: "x",
    quantidade: 1,
    unidade: "un",
    valorBrutoCentavos: 0,
    descontoItemCentavos: 0,
    categoria: "Outros",
    elegivelDescontoGeral: true,
    ...p,
  };
}

function compra(p: Partial<Compra>): Compra {
  return { ...compraVazia(), ...p };
}

describe("ratear", () => {
  it("distribui proporcionalmente e joga a sobra no maior", () => {
    expect(ratear(100, [100, 100, 100])).toEqual([34, 33, 33]);
    expect(ratear(10, [1000, 3000])).toEqual([2, 8]);
  });
  it("ignora bases zeradas", () => {
    expect(ratear(50, [0, 200, 0])).toEqual([0, 50, 0]);
  });
  it("sem desconto ou sem base devolve zeros", () => {
    expect(ratear(0, [10, 20])).toEqual([0, 0]);
    expect(ratear(10, [0, 0])).toEqual([0, 0]);
  });
  it("soma das partes é sempre o desconto", () => {
    const partes = ratear(1001, [333, 333, 334, 7]);
    expect(partes.reduce((a, b) => a + b, 0)).toBe(1001);
  });
});

describe("calcular", () => {
  it("caso Loja Exemplo: desconto geral não entra no material C", () => {
    const c = compra({
      itens: [
        item({ categoria: "Grupo B", valorBrutoCentavos: 3000, elegivelDescontoGeral: false }),
        item({ categoria: "Grupo A", valorBrutoCentavos: 1500 }),
        item({ categoria: "Grupo A", valorBrutoCentavos: 1000 }),
      ],
      descontoGeralCentavos: 200,
      totalNotaCentavos: 5300,
    });
    const r = calcular(c, ORDEM);
    expect(r.grupos.map((g) => [g.categoria, g.totalCentavos])).toEqual([
      ["Grupo B", 3000],
      ["Grupo A", 2300],
    ]);
    expect(r.totalCentavos).toBe(5300);
    expect(r.descontoTotalCentavos).toBe(200);
    expect(r.divergente).toBe(false);
    expect(r.avisos).toEqual([]);
  });

  it("rateio com centavos ímpares fecha exatamente no total", () => {
    const c = compra({
      itens: [
        item({ categoria: "Grupo B", valorBrutoCentavos: 3333 }),
        item({ categoria: "Outros", valorBrutoCentavos: 3333 }),
        item({ categoria: "Grupo A", valorBrutoCentavos: 3334 }),
      ],
      descontoGeralCentavos: 101,
      totalNotaCentavos: 9899,
    });
    const r = calcular(c, ORDEM);
    expect(r.totalCentavos).toBe(9899);
    expect(r.divergente).toBe(false);
    expect(r.linhas.map((l) => l.rateioGeral).reduce((a, b) => a + b, 0)).toBe(101);
  });

  it("desconto por item reduz o item e entra no desconto total", () => {
    const c = compra({
      itens: [
        item({ categoria: "Outros", valorBrutoCentavos: 1000, descontoItemCentavos: 100 }),
        item({ categoria: "Outros", valorBrutoCentavos: 500 }),
      ],
      totalNotaCentavos: 1400,
    });
    const r = calcular(c, ORDEM);
    expect(r.totalCentavos).toBe(1400);
    expect(r.descontoTotalCentavos).toBe(100);
    expect(r.grupos).toHaveLength(1);
  });

  it("nota sem desconto", () => {
    const r = calcular(compra({ itens: [item({ valorBrutoCentavos: 2590 })], totalNotaCentavos: 2590 }), ORDEM);
    expect(r.totalCentavos).toBe(2590);
    expect(r.descontoTotalCentavos).toBe(0);
    expect(r.divergente).toBe(false);
  });

  it("aponta divergência com o total da nota (mais de 1 centavo)", () => {
    const r = calcular(compra({ itens: [item({ valorBrutoCentavos: 1000 })], totalNotaCentavos: 950 }), ORDEM);
    expect(r.divergente).toBe(true);
    expect(r.diferencaCentavos).toBe(50);
    expect(r.avisoDivergencia).toContain("não bate");
    expect(r.avisos).toEqual([]);
  });

  it("tolera 1 centavo de diferença", () => {
    const r = calcular(compra({ itens: [item({ valorBrutoCentavos: 1000 })], totalNotaCentavos: 999 }), ORDEM);
    expect(r.divergente).toBe(false);
  });

  it("desconto geral sem itens elegíveis vira aviso e não é aplicado", () => {
    const r = calcular(
      compra({ itens: [item({ valorBrutoCentavos: 1000, elegivelDescontoGeral: false })], descontoGeralCentavos: 100 }),
      ORDEM,
    );
    expect(r.totalCentavos).toBe(1000);
    expect(r.descontoGeralAplicadoCentavos).toBe(0);
    expect(r.avisos.length).toBe(1);
  });

  it("categorias fora da lista aparecem depois das conhecidas", () => {
    const r = calcular(
      compra({
        itens: [
          item({ categoria: "Nova", valorBrutoCentavos: 100 }),
          item({ categoria: "Grupo B", valorBrutoCentavos: 100 }),
        ],
      }),
      ORDEM,
    );
    expect(r.grupos.map((g) => g.categoria)).toEqual(["Grupo B", "Nova"]);
  });

  it("avisa sobre itens sem valor", () => {
    const r = calcular(compra({ itens: [item({ valorBrutoCentavos: null })] }), ORDEM);
    expect(r.avisos[0]).toContain("sem valor");
  });
});
