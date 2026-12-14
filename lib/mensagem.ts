import type { Resultado } from "./calculo";
import { formatarData, formatarQuantidade, formatarReais } from "./dinheiro";
import { NOMES_FORMA, type Compra, type Item } from "./tipos";

/** Unidades que não precisam aparecer na mensagem ("10 Joelho" em vez de "10 un Joelho"). */
const UNIDADES_OCULTAS = new Set(["", "un", "und", "unid", "unidade", "pc", "pç", "pca", "pça", "peca", "peça", "pecas", "peças"]);

/** Tira asteriscos/sublinhados que quebrariam o negrito do WhatsApp. */
function limpar(texto: string): string {
  return texto.replace(/[*_~`]/g, "").replace(/\s+/g, " ").trim();
}

export function linhaItem(item: Item): string | null {
  const desc = limpar(item.descricao);
  if (!desc) return null;
  const partes: string[] = [];
  if (item.quantidade !== null && item.quantidade > 0) {
    partes.push(formatarQuantidade(item.quantidade));
    const un = limpar(item.unidade).toLowerCase();
    if (!UNIDADES_OCULTAS.has(un)) partes.push(un);
  }
  partes.push(desc);
  return `• ${partes.join(" ")}`;
}

/** "*Pagamento:* Pix da empresa" ou "*Pagamento:* Pix pago por mim — *reembolsar R$ 10,00*". */
export function linhaPagamento(compra: Compra, totalCentavos: number): string | null {
  const { forma, quem } = compra.pagamento ?? { forma: null, quem: null };
  if (!forma && !quem) return null;
  const nome = forma ? NOMES_FORMA[forma] : "";
  if (quem === "reembolso") {
    return `*Pagamento:* ${nome ? `${nome} pago por mim` : "Pago por mim"} — *reembolsar ${formatarReais(totalCentavos)}*`;
  }
  if (quem === "empresa") return `*Pagamento:* ${nome ? `${nome} da empresa` : "Pago pela empresa"}`;
  return `*Pagamento:* ${nome}`;
}

export function montarMensagem(compra: Compra, r: Resultado): string {
  const linhas: string[] = [];
  const obra = limpar(compra.obra);
  const loja = limpar(compra.loja);
  const data = compra.data ? formatarData(compra.data) : "";

  if (obra) linhas.push(`*Obra:* ${obra}`);
  if (loja) linhas.push(`*Loja:* ${loja}${data ? ` — ${data}` : ""}`);
  else if (data) linhas.push(`*Data:* ${data}`);

  if (r.grupos.length) linhas.push("");
  for (const g of r.grupos) {
    linhas.push(`*${limpar(g.categoria)}:* ${formatarReais(g.totalCentavos)}`);
    if (compra.mostrarItens) {
      for (const l of g.linhas) {
        const li = linhaItem(l.item);
        if (li) linhas.push(li);
      }
    }
  }

  linhas.push("");
  if (r.descontoTotalCentavos > 0) {
    linhas.push(`*Desconto:* ${formatarReais(r.descontoTotalCentavos)} (já descontado nos valores acima)`);
  }
  linhas.push(`*Total:* ${formatarReais(r.totalCentavos)}`);
  const pag = linhaPagamento(compra, r.totalCentavos);
  if (pag) linhas.push(pag);

  const obs = compra.obs.trim();
  if (obs) linhas.push(`*Obs:* ${obs.replace(/[*_~`]/g, "")}`);

  return linhas.join("\n");
}
