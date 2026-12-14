/** Armazenamento no aparelho: localStorage (config/rascunho) e IndexedDB (fotos do rascunho). */
import { z } from "zod";
import { CATEGORIA_OUTROS, configPadrao, type Compra, type Config } from "./tipos";

const CHAVE_CONFIG = "zapmsg:config:v1";
const CHAVE_RASCUNHO = "zapmsg:rascunho:v1";
export const MAX_HISTORICO = 50;
const MAX_RECENTES = 40;

const texto = z.string().max(2000);

const esquemaConfig = z.object({
  versao: z.literal(1).catch(1),
  categorias: z.array(texto.max(60)).catch(configPadrao().categorias),
  instrucoes: z.array(texto.max(1000)).catch(configPadrao().instrucoes),
  obrasRecentes: z.array(texto.max(120)).catch([]),
  lojasRecentes: z.array(texto.max(120)).catch([]),
  historico: z
    .array(
      z.object({
        id: z.string(),
        enviadoEm: z.string(),
        obra: z.string(),
        loja: z.string(),
        totalCentavos: z.number(),
        texto: z.string().max(20000),
        reembolso: z.boolean().optional(),
      }),
    )
    .catch([]),
  modoEnvio: z.enum(["foto-e-texto", "so-foto"]).catch("foto-e-texto"),
});

/** Remove vazios/duplicados e garante a categoria "Outros" no fim. */
export function normalizarConfig(c: Config): Config {
  const vistos = new Set<string>();
  const categorias = c.categorias
    .map((x) => x.trim())
    .filter((x) => x && x !== CATEGORIA_OUTROS && !vistos.has(x.toLowerCase()) && vistos.add(x.toLowerCase()));
  categorias.push(CATEGORIA_OUTROS);
  return {
    ...c,
    categorias,
    instrucoes: c.instrucoes.map((x) => x.trim()).filter(Boolean),
    historico: c.historico.slice(0, MAX_HISTORICO),
  };
}

export function lerConfigDeJson(dado: unknown): Config {
  return normalizarConfig(esquemaConfig.parse(dado) as Config);
}

export function carregarConfig(): Config {
  try {
    const bruto = localStorage.getItem(CHAVE_CONFIG);
    if (bruto) return lerConfigDeJson(JSON.parse(bruto));
  } catch {
    // corrompido → padrão
  }
  return configPadrao();
}

export function salvarConfig(c: Config) {
  localStorage.setItem(CHAVE_CONFIG, JSON.stringify(c));
}

/** Coloca `valor` no topo da lista de recentes (sem repetir, sem diferenciar maiúsculas). */
export function lembrar(lista: string[], valor: string): string[] {
  const v = valor.trim();
  if (!v) return lista;
  return [v, ...lista.filter((x) => x.toLowerCase() !== v.toLowerCase())].slice(0, MAX_RECENTES);
}

// ---------- Rascunho da compra em andamento ----------

export function carregarRascunho(): Compra | null {
  try {
    const bruto = localStorage.getItem(CHAVE_RASCUNHO);
    if (!bruto) return null;
    const c = JSON.parse(bruto) as Compra;
    if (!c || !Array.isArray(c.itens)) return null;
    // Rascunhos de antes da forma de pagamento.
    if (!c.pagamento) c.pagamento = { forma: null, quem: null };
    return c;
  } catch {
    return null;
  }
}

export function salvarRascunho(c: Compra) {
  try {
    localStorage.setItem(CHAVE_RASCUNHO, JSON.stringify(c));
  } catch {
    // cheio → ignora
  }
}

export function apagarRascunho() {
  localStorage.removeItem(CHAVE_RASCUNHO);
}

// ---------- Fotos do rascunho (IndexedDB, para não perder ao trocar de app) ----------

function abrirBanco(): Promise<IDBDatabase> {
  return new Promise((ok, falha) => {
    const req = indexedDB.open("zapmsg", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("fotos");
    req.onsuccess = () => ok(req.result);
    req.onerror = () => falha(req.error);
  });
}

type FotoSalva = { nome: string; tipo: string; dados: Blob };

export async function salvarFotos(fotos: File[]): Promise<void> {
  try {
    const db = await abrirBanco();
    const lista: FotoSalva[] = fotos.map((f) => ({ nome: f.name, tipo: f.type, dados: f }));
    await new Promise<void>((ok, falha) => {
      const tx = db.transaction("fotos", "readwrite");
      tx.objectStore("fotos").put(lista, "rascunho");
      tx.oncomplete = () => ok();
      tx.onerror = () => falha(tx.error);
    });
    db.close();
  } catch {
    // sem IndexedDB → as fotos só ficam na memória
  }
}

export async function carregarFotos(): Promise<File[]> {
  try {
    const db = await abrirBanco();
    const lista = await new Promise<FotoSalva[] | undefined>((ok, falha) => {
      const req = db.transaction("fotos", "readonly").objectStore("fotos").get("rascunho");
      req.onsuccess = () => ok(req.result as FotoSalva[] | undefined);
      req.onerror = () => falha(req.error);
    });
    db.close();
    return (lista ?? []).map((f) => new File([f.dados], f.nome, { type: f.tipo }));
  } catch {
    return [];
  }
}

// ---------- Backup ----------

export function arquivoBackup(c: Config): File {
  const conteudo = JSON.stringify({ app: "zap-msg", exportadoEm: new Date().toISOString(), config: c }, null, 2);
  const data = new Date().toISOString().slice(0, 10);
  return new File([conteudo], `zap-msg-backup-${data}.json`, { type: "application/json" });
}

export function lerBackup(textoArquivo: string): Config {
  const j = JSON.parse(textoArquivo) as { app?: string; config?: unknown };
  if (j?.app !== "zap-msg" || !j.config) throw new Error("Este arquivo não é um backup do Zap Msg.");
  return lerConfigDeJson(j.config);
}
