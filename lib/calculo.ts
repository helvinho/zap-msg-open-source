import { formatarReais } from "./dinheiro";
import type { Compra, Item } from "./tipos";

export type LinhaCalculada = {
  item: Item;
  /** Bruto − desconto do item. */
  antesDoGeral: number;
  /** Parte do desconto geral rateada neste item. */
  rateioGeral: number;
  /** Valor final do item (o que entra na categoria). */
  liquido: number;
};

export type GrupoCategoria = {
  categoria: string;
  totalCentavos: number;
  linhas: LinhaCalculada[];
};

export type Resultado = {
  linhas: LinhaCalculada[];
  grupos: GrupoCategoria[];
  descontoGeralAplicadoCentavos: number;
  /** Desconto por item + desconto geral aplicado. */
  descontoTotalCentavos: number;
  totalCentavos: number;
  /** total calculado − total da nota (null quando não há total da nota). */
  diferencaCentavos: number | null;
  /** Diferença maior que 1 centavo entre a soma e o total da nota. */
  divergente: boolean;
  /** Avisos sobre os dados (itens sem valor, desconto sem destino). A divergência fica em `avisoDivergencia`. */
  avisos: string[];
  avisoDivergencia: string | null;
};

/**
 * Rateia `desconto` proporcionalmente às `bases` (centavos), arredondando para baixo
 * e jogando a sobra no maior item. Bases ≤ 0 não recebem desconto.
 */
export function ratear(desconto: number, bases: number[]): number[] {
  const partes = bases.map(() => 0);
  const soma = bases.reduce((s, b) => s + (b > 0 ? b : 0), 0);
  if (desconto <= 0 || soma <= 0) return partes;
  let distribuido = 0;
  let maior = -1;
  bases.forEach((b, i) => {
    if (b <= 0) return;
    partes[i] = Math.floor((desconto * b) / soma);
    distribuido += partes[i];
    if (maior === -1 || b > bases[maior]) maior = i;
  });
  partes[maior] += desconto - distribuido;
  return partes;
}

export function calcular(compra: Compra, ordemCategorias: string[]): Resultado {
  const avisos: string[] = [];
  const itens = compra.itens;

  const antes = itens.map((it) => (it.valorBrutoCentavos ?? 0) - (it.descontoItemCentavos || 0));
  const semValor = itens.filter((it) => it.valorBrutoCentavos === null).length;
  if (semValor > 0) avisos.push(`${semValor} item(ns) sem valor.`);

  const bases = itens.map((it, i) => (it.elegivelDescontoGeral ? antes[i] : 0));
  const somaElegivel = bases.reduce((s, b) => s + (b > 0 ? b : 0), 0);

  let geral = Math.max(0, compra.descontoGeralCentavos || 0);
  if (geral > 0 && somaElegivel === 0) {
    avisos.push("Há desconto geral, mas nenhum item está marcado para recebê-lo.");
    geral = 0;
  } else if (geral > somaElegivel) {
    avisos.push(
      `O desconto geral (${formatarReais(geral)}) é maior que o valor dos itens que recebem desconto (${formatarReais(somaElegivel)}).`,
    );
    geral = somaElegivel;
  }

  const rateio = ratear(geral, bases);
  const linhas: LinhaCalculada[] = itens.map((item, i) => ({
    item,
    antesDoGeral: antes[i],
    rateioGeral: rateio[i],
    liquido: antes[i] - rateio[i],
  }));

  const porCategoria = new Map<string, LinhaCalculada[]>();
  for (const l of linhas) {
    const lista = porCategoria.get(l.item.categoria) ?? [];
    lista.push(l);
    porCategoria.set(l.item.categoria, lista);
  }
  const ordem = [...ordemCategorias.filter((c) => porCategoria.has(c))];
  for (const c of porCategoria.keys()) if (!ordem.includes(c)) ordem.push(c);

  const grupos: GrupoCategoria[] = ordem.map((categoria) => {
    const ls = porCategoria.get(categoria)!;
    return { categoria, linhas: ls, totalCentavos: ls.reduce((s, l) => s + l.liquido, 0) };
  });

  const totalCentavos = grupos.reduce((s, g) => s + g.totalCentavos, 0);
  const descontoItens = itens.reduce((s, it) => s + (it.descontoItemCentavos || 0), 0);

  let diferencaCentavos: number | null = null;
  let divergente = false;
  let avisoDivergencia: string | null = null;
  if (compra.totalNotaCentavos !== null) {
    diferencaCentavos = totalCentavos - compra.totalNotaCentavos;
    divergente = Math.abs(diferencaCentavos) > 1;
    if (divergente) {
      avisoDivergencia = (
        `A soma das categorias (${formatarReais(totalCentavos)}) não bate com o total da nota (${formatarReais(compra.totalNotaCentavos)}): diferença de ${formatarReais(Math.abs(diferencaCentavos))}.`
      );
    }
  }

  return {
    linhas,
    grupos,
    descontoGeralAplicadoCentavos: geral,
    descontoTotalCentavos: descontoItens + geral,
    totalCentavos,
    diferencaCentavos,
    divergente,
    avisos,
    avisoDivergencia,
  };
}
