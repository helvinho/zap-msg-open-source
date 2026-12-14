import { z } from "zod";
import { reaisParaCentavos } from "./dinheiro";
import { CATEGORIA_OUTROS, type FormaPagamento, type LeituraIA } from "./tipos";

/** Esquema da saída estruturada pedida ao Claude (valores em reais, como impressos). */
export function esquemaSaida(categorias: string[]) {
  const cats = categorias.length ? categorias : [CATEGORIA_OUTROS];
  return z.object({
    loja: z.string().nullable().describe("Nome da loja/fornecedor. Use o nome curto de 'lojas conhecidas' quando corresponder."),
    data: z.string().nullable().describe("Data da compra no formato AAAA-MM-DD, ou null se ilegível."),
    itens: z.array(
      z.object({
        descricao: z.string().describe("Descrição curta e legível do material (sem códigos internos)."),
        quantidade: z.number().nullable(),
        unidade: z.string().nullable().describe("Unidade como impressa (UN, SC, M, KG, PC...)."),
        valorTotal: z.number().nullable().describe("Valor da linha (quantidade × unitário) ANTES de descontos, em reais. null se ilegível."),
        descontoItem: z.number().nullable().describe("Desconto impresso especificamente para este item, em reais. null se não houver."),
        categoria: z.enum(cats as [string, ...string[]]),
        elegivelDescontoGeral: z.boolean().describe("Se o desconto geral da nota se aplica a este item."),
      }),
    ),
    descontoGeral: z.number().nullable().describe("Desconto sobre a nota toda, em reais, SEM somar descontos já informados por item."),
    totalNota: z.number().nullable().describe("Valor final pago, em reais."),
    avisos: z.array(z.string()).describe("Dúvidas ou campos ilegíveis, em português, curtos."),
    formaPagamento: z
      .enum(["pix", "debito", "credito"])
      .nullable()
      .describe("Forma de pagamento impressa na nota (Pix, cartão de débito ou de crédito). null se não aparecer."),
  });
}

/** Esquema de um item, para validar itens que chegam aos poucos durante a leitura. */
export function esquemaItem(categorias: string[]) {
  return esquemaSaida(categorias).shape.itens.element;
}

export type SaidaIA = z.infer<ReturnType<typeof esquemaSaida>>;

export function promptSistema(p: { categorias: string[]; instrucoes: string[]; lojasConhecidas: string[]; hoje: string }) {
  const instr = p.instrucoes.length ? p.instrucoes.map((t, i) => `${i + 1}. ${t}`).join("\n") : "(nenhuma)";
  const lojas = p.lojasConhecidas.length ? p.lojasConhecidas.join(", ") : "(nenhuma)";
  return `Você lê fotos de comprovantes de compra (cupom fiscal, nota, recibo) no Brasil.

Extraia os dados do comprovante seguindo estas regras:
- Liste TODOS os itens comprados, um por linha da nota, na ordem impressa. Se houver mais de uma foto, são partes do mesmo comprovante: não duplique itens repetidos entre fotos.
- valorTotal = valor total da linha (quantidade × unitário) como impresso, ANTES de qualquer desconto.
- descontoItem = desconto impresso para aquele item específico (se a nota mostrar).
- descontoGeral = desconto aplicado na nota como um todo. Se o desconto total impresso for apenas a soma dos descontos por item, descontoGeral = 0.
- totalNota = valor final efetivamente pago.
- elegivelDescontoGeral = true por padrão; use false quando as instruções do usuário disserem que o desconto não vale para aquele item.
- categoria: escolha SOMENTE entre as categorias permitidas. Na dúvida, use "${CATEGORIA_OUTROS}".
- descricao: curta e clara para um humano (ex.: "Parafuso 10 mm", "Tinta 1 L"); expanda abreviações óbvias, sem códigos de produto.
- NUNCA invente valores. Se algo estiver ilegível, use null e explique em "avisos".
- Se a imagem não for um comprovante de compra, devolva itens vazios e explique em "avisos".
- Confira: soma dos itens − descontos deve bater com totalNota. Se não bater, revise a leitura; se continuar sem bater, registre em "avisos".
- formaPagamento: "pix", "debito" ou "credito" se a nota mostrar como foi pago; null se não aparecer.
- Datas no formato AAAA-MM-DD. Hoje é ${p.hoje}.

Categorias permitidas: ${p.categorias.join(" | ")}

Lojas conhecidas (use exatamente este nome quando a loja corresponder): ${lojas}

Instruções do usuário (têm prioridade sobre as regras gerais):
${instr}`;
}

const ISO = /^\d{4}-\d{2}-\d{2}$/;

/** Converte a saída da IA (reais) para o formato do app (centavos), com limpeza defensiva. */
export function normalizarSaida(s: SaidaIA, categorias: string[]): LeituraIA {
  const permitidas = new Set(categorias);
  const centavos = (v: number | null | undefined) => (typeof v === "number" && Number.isFinite(v) ? reaisParaCentavos(v) : null);
  return {
    loja: s.loja?.trim() || null,
    data: s.data && ISO.test(s.data) ? s.data : null,
    itens: s.itens.map((it) => ({
      descricao: it.descricao.trim(),
      quantidade: typeof it.quantidade === "number" && it.quantidade > 0 ? it.quantidade : null,
      unidade: (it.unidade ?? "").trim(),
      valorBrutoCentavos: centavos(it.valorTotal),
      descontoItemCentavos: Math.max(0, centavos(it.descontoItem) ?? 0),
      categoria: permitidas.has(it.categoria) ? it.categoria : CATEGORIA_OUTROS,
      elegivelDescontoGeral: it.elegivelDescontoGeral !== false,
    })),
    descontoGeralCentavos: Math.max(0, centavos(s.descontoGeral) ?? 0),
    totalNotaCentavos: centavos(s.totalNota),
    avisos: s.avisos.map((a) => a.trim()).filter(Boolean),
    formaPagamento: FORMAS.has(s.formaPagamento as FormaPagamento) ? (s.formaPagamento as FormaPagamento) : null,
  };
}

const FORMAS = new Set<FormaPagamento>(["pix", "debito", "credito"]);

/** Uma linha da nota lida no meio do caminho, já no formato do app. */
export function normalizarItem(bruto: unknown, categorias: string[]): LeituraIA["itens"][number] | null {
  const r = esquemaItem(categorias.length ? categorias : [CATEGORIA_OUTROS]).safeParse(bruto);
  if (!r.success) return null;
  return normalizarSaida({ loja: null, data: null, itens: [r.data], descontoGeral: null, totalNota: null, avisos: [], formaPagamento: null }, categorias).itens[0];
}

/**
 * Lê o JSON ainda incompleto que a IA vai escrevendo e devolve os itens já fechados
 * dentro de "itens": [...]. Serve para mostrar os itens na tela enquanto a leitura continua.
 */
export function itensCompletos(parcial: string): unknown[] {
  const m = /"itens"\s*:\s*\[/.exec(parcial);
  if (!m) return [];
  const saida: unknown[] = [];
  let i = m.index + m[0].length;
  let profundidade = 0;
  let emTexto = false;
  let escape = false;
  let inicio = -1;
  for (; i < parcial.length; i++) {
    const ch = parcial[i];
    if (emTexto) {
      if (escape) escape = false;
      else if (ch === "\\") escape = true;
      else if (ch === '"') emTexto = false;
      continue;
    }
    if (ch === '"') emTexto = true;
    else if (ch === "{" || ch === "[") {
      if (profundidade === 0 && ch === "{") inicio = i;
      profundidade++;
    } else if (ch === "}" || ch === "]") {
      if (profundidade === 0) break; // fim da lista de itens
      profundidade--;
      if (profundidade === 0 && ch === "}" && inicio >= 0) {
        try {
          saida.push(JSON.parse(parcial.slice(inicio, i + 1)));
        } catch {
          // objeto estranho: ignora, a leitura final corrige
        }
        inicio = -1;
      }
    }
  }
  return saida;
}
