import { flushSync } from "react-dom";

type Tipo = "itens" | "aba";

function semAnimacao() {
  return (
    typeof document === "undefined" ||
    typeof document.startViewTransition !== "function" ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

let emAndamento: ViewTransition | null = null;

/**
 * Aplica uma mudança de estado com View Transition: o navegador fotografa a tela antes
 * e depois e anima cada item marcado com data-vt de um lugar para o outro.
 * Sem suporte (ou com movimento reduzido), só aplica a mudança.
 */
export function comTransicao(mudar: () => void, tipo: Tipo = "itens", direcao?: "ir" | "voltar", depois?: () => void) {
  if (semAnimacao()) {
    flushSync(mudar);
    depois?.();
    return;
  }
  emAndamento?.skipTransition();
  const html = document.documentElement;
  html.classList.add(`vt-${tipo}`);
  if (direcao) html.dataset.direcao = direcao;
  const t = document.startViewTransition(() => {
    flushSync(mudar);
    depois?.();
  });
  emAndamento = t;
  t.finished.finally(() => {
    if (emAndamento !== t) return;
    emAndamento = null;
    html.classList.remove("vt-itens", "vt-aba");
    delete html.dataset.direcao;
  });
}

/** Valor de --vt para um elemento (nomes de transição precisam ser identificadores CSS). */
export function nomeVT(prefixo: string, chave: string): React.CSSProperties {
  let h = 0;
  for (const ch of chave) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const seguro = chave.replace(/[^a-zA-Z0-9_-]/g, "");
  return { ["--vt" as string]: `${prefixo}-${seguro || "x"}-${h.toString(36)}` } as React.CSSProperties;
}
