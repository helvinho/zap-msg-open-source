const fmtBRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const fmtNum = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 3, useGrouping: false });

/** 12345 → "R$ 123,45" (com espaço normal, não o NBSP do Intl). */
export function formatarReais(centavos: number): string {
  return fmtBRL.format(centavos / 100).replace(/\s/g, " ");
}

/** 12345 → "123,45" (para campos de edição). */
export function centavosParaTexto(centavos: number | null): string {
  if (centavos === null) return "";
  return (centavos / 100).toFixed(2).replace(".", ",");
}

/**
 * Converte texto digitado em número decimal.
 * Aceita "1.234,56", "1234,56", "1234.56", "R$ 12", "12,5".
 * Retorna null para vazio/inválido.
 */
export function textoParaNumero(texto: string): number | null {
  let t = texto.replace(/R\$|\s/g, "");
  if (!t) return null;
  if (t.includes(",")) t = t.replace(/\./g, "").replace(",", ".");
  else if ((t.match(/\./g) ?? []).length > 1) t = t.replace(/\./g, "");
  if (!/^-?\d*\.?\d*$/.test(t) || t === "." || t === "-") return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

export function textoParaCentavos(texto: string): number | null {
  const n = textoParaNumero(texto);
  return n === null ? null : reaisParaCentavos(n);
}

export function reaisParaCentavos(reais: number): number {
  return Math.round(reais * 100);
}

/** 10 → "10", 2.5 → "2,5" */
export function formatarQuantidade(q: number): string {
  return fmtNum.format(q);
}

/** "2020-01-02" → "02/01/2020" */
export function formatarData(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
}
