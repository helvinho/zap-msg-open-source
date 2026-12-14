/**
 * Acesso simples por senha: o servidor grava um cookie httpOnly assinado
 * (HMAC-SHA256 com AUTH_SECRET) no formato "v1.<expiraEmMs>.<assinatura>".
 * Usa só Web Crypto, então roda tanto no proxy quanto nas rotas.
 */

export const COOKIE_SESSAO = "zap_sessao";
export const DURACAO_SESSAO_S = 365 * 24 * 60 * 60;

const enc = new TextEncoder();

function segredo(): string {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 16) throw new Error("AUTH_SECRET ausente ou curto (mínimo 16 caracteres).");
  return s;
}

async function hmac(chave: string, dado: string): Promise<Uint8Array> {
  const k = await crypto.subtle.importKey("raw", enc.encode(chave), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", k, enc.encode(dado)));
}

function hex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function iguaisTempoConstante(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let dif = 0;
  for (let i = 0; i < a.length; i++) dif |= a[i] ^ b[i];
  return dif === 0;
}

export async function criarToken(agora = Date.now()): Promise<string> {
  const expira = agora + DURACAO_SESSAO_S * 1000;
  const corpo = `v1.${expira}`;
  return `${corpo}.${hex(await hmac(segredo(), corpo))}`;
}

export async function tokenValido(token: string | undefined, agora = Date.now()): Promise<boolean> {
  if (!token) return false;
  const partes = token.split(".");
  if (partes.length !== 3 || partes[0] !== "v1") return false;
  const expira = Number(partes[1]);
  if (!Number.isFinite(expira) || expira < agora) return false;
  let esperado: string;
  try {
    esperado = hex(await hmac(segredo(), `v1.${partes[1]}`));
  } catch {
    return false;
  }
  return iguaisTempoConstante(enc.encode(esperado), enc.encode(partes[2]));
}

/** Compara a senha digitada com APP_PASSWORD sem vazar tempo (compara HMACs de tamanho fixo). */
export async function senhaCorreta(digitada: string): Promise<boolean> {
  const certa = process.env.APP_PASSWORD;
  if (!certa) return false;
  const s = segredo();
  const [a, b] = await Promise.all([hmac(s, `senha:${digitada}`), hmac(s, `senha:${certa}`)]);
  return iguaisTempoConstante(a, b);
}
