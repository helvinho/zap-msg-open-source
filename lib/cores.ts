import { CATEGORIA_OUTROS } from "./tipos";

/** Tons de categoria, tirados da paleta de ilustração no estilo Anthropic. */
export const CEU = "#6a9bcc";
export const OLIVA = "#788c5d";
export const ARGILA = "#b5552f";

const TONS = [
  CEU,
  OLIVA,
  "#c46686", // figo
  "#c99a6b", // kraft
  "#5f9c8f", // cacto
  "#8f84c2", // urze
  "#d4a72c", // mostarda
  "#4f6f8f", // ardósia
  "#a86b4f", // tijolo
  ARGILA, // por último: é a cor da ação da IA
];

export const TOM_OUTROS = "#a8a59a";

export function corCategoria(categoria: string, categorias: string[]): string {
  if (categoria === CATEGORIA_OUTROS) return TOM_OUTROS;
  const i = categorias.filter((c) => c !== CATEGORIA_OUTROS).indexOf(categoria);
  if (i >= 0) return TONS[i % TONS.length];
  // Categoria fora da lista: cor estável a partir do nome.
  let h = 0;
  for (const ch of categoria) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return TONS[h % TONS.length];
}
