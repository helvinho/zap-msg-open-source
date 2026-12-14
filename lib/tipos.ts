/** Todos os valores em dinheiro são CENTAVOS inteiros. */

export type Item = {
  id: string;
  descricao: string;
  quantidade: number | null;
  unidade: string;
  /** Valor da linha (qtd × unitário) antes de qualquer desconto. */
  valorBrutoCentavos: number | null;
  /** Desconto impresso especificamente neste item. */
  descontoItemCentavos: number;
  categoria: string;
  /** Se o desconto geral da nota é rateado neste item. */
  elegivelDescontoGeral: boolean;
};

/** Como a compra foi paga. */
export type FormaPagamento = "pix" | "debito" | "credito";
/** Quem pagou: a empresa, ou você adiantou e precisa ser reembolsado. */
export type QuemPagou = "empresa" | "reembolso";

export type Pagamento = {
  forma: FormaPagamento | null;
  quem: QuemPagou | null;
};

export const NOMES_FORMA: Record<FormaPagamento, string> = { pix: "Pix", debito: "Débito", credito: "Crédito" };

export type Compra = {
  obra: string;
  loja: string;
  /** AAAA-MM-DD */
  data: string;
  itens: Item[];
  /** Desconto sobre a nota toda, além dos descontos por item. */
  descontoGeralCentavos: number;
  /** Valor final pago impresso na nota (para conferência). */
  totalNotaCentavos: number | null;
  obs: string;
  mostrarItens: boolean;
  avisosIA: string[];
  pagamento: Pagamento;
};

export type EntradaHistorico = {
  id: string;
  enviadoEm: string;
  obra: string;
  loja: string;
  totalCentavos: number;
  texto: string;
  /** Pago por você: precisa de reembolso. */
  reembolso?: boolean;
};

export type ModoEnvio = "foto-e-texto" | "so-foto";

export type Config = {
  versao: 1;
  categorias: string[];
  instrucoes: string[];
  obrasRecentes: string[];
  lojasRecentes: string[];
  historico: EntradaHistorico[];
  modoEnvio: ModoEnvio;
};

/** Resposta normalizada da rota /api/ler. */
export type LeituraIA = {
  loja: string | null;
  data: string | null;
  itens: Omit<Item, "id">[];
  descontoGeralCentavos: number;
  totalNotaCentavos: number | null;
  avisos: string[];
  /** Forma de pagamento impressa na nota, se a IA conseguiu ler. */
  formaPagamento: FormaPagamento | null;
};

export const CATEGORIA_OUTROS = "Outros";

export const CATEGORIAS_PADRAO = [
  "Cimento",
  "Argamassa",
  "Conexões hidráulicas",
  "Elétrica",
  "Areia e brita",
  "Revestimento",
  "Impermeabilização",
  "Pintura",
  "Ferramentas",
  CATEGORIA_OUTROS,
];

export function configPadrao(): Config {
  return {
    versao: 1,
    categorias: [...CATEGORIAS_PADRAO],
    instrucoes: [],
    obrasRecentes: [],
    lojasRecentes: [],
    historico: [],
    modoEnvio: "foto-e-texto",
  };
}

export function hojeISO(agora = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${agora.getFullYear()}-${p(agora.getMonth() + 1)}-${p(agora.getDate())}`;
}

export function compraVazia(): Compra {
  return {
    obra: "",
    loja: "",
    data: hojeISO(),
    itens: [],
    descontoGeralCentavos: 0,
    totalNotaCentavos: null,
    obs: "",
    mostrarItens: true,
    avisosIA: [],
    pagamento: { forma: null, quem: null },
  };
}

export function novoId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}
