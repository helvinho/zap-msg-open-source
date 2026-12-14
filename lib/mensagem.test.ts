import { describe, expect, it } from "vitest";
import { calcular } from "./calculo";
import { montarMensagem } from "./mensagem";
import { compraVazia, type Compra, type Item } from "./tipos";

const ORDEM = ["Grupo A", "Grupo B", "Outros"];

function item(p: Partial<Item>): Item {
  return {
    id: "i",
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

function base(p: Partial<Compra> = {}): Compra {
  return {
    ...compraVazia(),
    obra: "Obra Exemplo",
    loja: "Loja Exemplo",
    data: "2020-01-01",
    itens: [
      item({ descricao: "Peça A", quantidade: 10, categoria: "Grupo A", valorBrutoCentavos: 2000 }),
      item({ descricao: "Peça B", quantidade: 2, categoria: "Grupo A", valorBrutoCentavos: 500 }),
      item({ descricao: "Material C", quantidade: 5, unidade: "SC", categoria: "Grupo B", valorBrutoCentavos: 3000, elegivelDescontoGeral: false }),
    ],
    descontoGeralCentavos: 200,
    ...p,
  };
}

function msg(c: Compra) {
  return montarMensagem(c, calcular(c, ORDEM));
}

describe("montarMensagem", () => {
  it("formato completo com itens", () => {
    expect(msg(base())).toBe(
      [
        "*Obra:* Obra Exemplo",
        "*Loja:* Loja Exemplo — 01/01/2020",
        "",
        "*Grupo A:* R$ 23,00",
        "• 10 Peça A",
        "• 2 Peça B",
        "*Grupo B:* R$ 30,00",
        "• 5 sc Material C",
        "",
        "*Desconto:* R$ 2,00 (já descontado nos valores acima)",
        "*Total:* R$ 53,00",
      ].join("\n"),
    );
  });

  it("só categorias quando mostrarItens = false", () => {
    const t = msg(base({ mostrarItens: false }));
    expect(t).not.toContain("•");
    expect(t).toContain("*Grupo B:* R$ 30,00");
  });

  it("sem desconto omite a linha de desconto", () => {
    const t = msg(base({ descontoGeralCentavos: 0 }));
    expect(t).not.toContain("Desconto");
    expect(t).toContain("*Total:* R$ 55,00");
  });

  it("inclui obs e limpa asteriscos", () => {
    const t = msg(base({ obs: "Pago no *pix*", obra: "Obra *A*" }));
    expect(t).toContain("*Obs:* Pago no pix");
    expect(t).toContain("*Obra:* Obra A");
  });

  it("sem loja mostra só a data; item sem descrição não gera linha", () => {
    const t = msg(
      base({ loja: "", itens: [item({ descricao: "", categoria: "Grupo B", valorBrutoCentavos: 5000 })], descontoGeralCentavos: 0 }),
    );
    expect(t).toContain("*Data:* 01/01/2020");
    expect(t).not.toContain("•");
    expect(t).toContain("*Grupo B:* R$ 50,00");
  });

  it("pagamento pela empresa vem depois do total", () => {
    const t = msg(base({ pagamento: { forma: "debito", quem: "empresa" } }));
    expect(t.endsWith("*Total:* R$ 53,00\n*Pagamento:* Débito da empresa")).toBe(true);
  });

  it("pagamento meu pede reembolso do total", () => {
    const t = msg(base({ pagamento: { forma: "pix", quem: "reembolso" } }));
    expect(t).toContain("*Pagamento:* Pix pago por mim — *reembolsar R$ 53,00*");
  });

  it("sem pagamento informado não gera linha", () => {
    expect(msg(base())).not.toContain("Pagamento");
    expect(msg(base({ pagamento: { forma: "credito", quem: null } }))).toContain("*Pagamento:* Crédito");
  });

  it("quantidade decimal usa vírgula", () => {
    const t = msg(base({ itens: [item({ descricao: "Fio 2,5mm", quantidade: 2.5, unidade: "m", valorBrutoCentavos: 100 })] }));
    expect(t).toContain("• 2,5 m Fio 2,5mm");
  });
});
