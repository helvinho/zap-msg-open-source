"use client";

import { Fragment, useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { CEU, OLIVA } from "@/lib/cores";

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

export function Cartao({ className, children, ...rest }: ComponentProps<"section">) {
  return (
    <section className={cx("rounded-[20px] border border-line bg-paper p-4", className)} {...rest}>
      {children}
    </section>
  );
}

export function Titulo({ children, extra }: { children: ReactNode; extra?: ReactNode }) {
  return (
    <div className="mb-3 flex min-h-8 items-center justify-between gap-3">
      <h2 className="font-serif text-[19px] leading-tight font-medium tracking-[-0.01em]">{children}</h2>
      {extra}
    </div>
  );
}

export const campo =
  "w-full min-w-0 rounded-xl border border-borda bg-white px-3 py-2.5 text-ink transition-[border-color,box-shadow] duration-200";

export function Rotulo({ texto, obrigatorio, children, className }: { texto: string; obrigatorio?: boolean; children: ReactNode; className?: string }) {
  return (
    <label className={cx("flex min-w-0 flex-col gap-1.5", className)}>
      <span className="text-[13px] font-medium text-ink-2">
        {texto}
        {obrigatorio && <span className="text-clay"> *</span>}
      </span>
      {children}
    </label>
  );
}

const botoes = {
  tinta: "bg-ink text-ivory active:bg-black disabled:bg-well disabled:text-ink-2",
  argila: "bg-clay text-white active:bg-clay-press disabled:bg-well disabled:text-ink-2",
  contorno: "border border-borda bg-paper text-ink active:bg-well disabled:opacity-40",
  suave: "bg-well text-ink active:bg-line disabled:text-ink-2",
  texto: "text-ink-2 active:text-ink",
  perigo: "text-danger active:opacity-70",
};

export function Botao({
  variante = "contorno",
  tamanho = "m",
  className,
  ...rest
}: ComponentProps<"button"> & { variante?: keyof typeof botoes; tamanho?: "p" | "m" | "g" }) {
  return (
    <button
      type="button"
      className={cx(
        "relative inline-flex items-center justify-center gap-2 overflow-hidden rounded-full font-semibold whitespace-nowrap transition-[background-color,color,opacity,scale] duration-300 ease-mola active:scale-[0.965] disabled:active:scale-100",
        tamanho === "p" && "min-h-11 px-3.5 text-sm",
        tamanho === "m" && "min-h-11 px-4.5 text-[15px]",
        tamanho === "g" && "min-h-14 px-6 text-[17px]",
        botoes[variante],
        className,
      )}
      {...rest}
    />
  );
}

export function IconeBotao({ className, ...rest }: ComponentProps<"button">) {
  return (
    <button
      type="button"
      className={cx(
        "inline-flex size-11 shrink-0 items-center justify-center rounded-full text-ink-2 transition-colors active:bg-well active:text-ink",
        className,
      )}
      {...rest}
    />
  );
}

export function Interruptor({
  ligado,
  aoMudar,
  rotulo,
  descricao,
}: {
  ligado: boolean;
  aoMudar: (v: boolean) => void;
  rotulo: string;
  descricao?: string;
}) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center justify-between gap-4">
      <span className="min-w-0">
        <span className="block text-[15px] text-ink">{rotulo}</span>
        {descricao && <span className="block text-[13px] text-ink-2">{descricao}</span>}
      </span>
      <span className="relative inline-flex shrink-0">
        <input type="checkbox" role="switch" aria-checked={ligado} checked={ligado} onChange={(e) => aoMudar(e.target.checked)} className="peer sr-only" />
        <span className="h-[31px] w-[51px] rounded-full bg-borda transition-colors duration-200 peer-checked:bg-ok peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-clay" />
        <span className="pointer-events-none absolute top-[2px] left-[2px] size-[27px] rounded-full bg-white shadow-[0_2px_4px_rgba(31,30,27,0.2)] transition-transform duration-[420ms] ease-mola peer-checked:translate-x-5" />
      </span>
    </label>
  );
}

/** Pontinho de cor de categoria. */
export function Ponto({ cor, className }: { cor: string; className?: string }) {
  return <span aria-hidden className={cx("inline-block size-2.5 shrink-0 rounded-[3px]", className)} style={{ background: cor }} />;
}

/** Mostra o texto como o WhatsApp: *negrito* vira negrito. */
export function TextoZap({ texto }: { texto: string }) {
  return (
    <>
      {texto.split("\n").map((linha, i) => (
        <Fragment key={i}>
          {i > 0 && <br />}
          {linha.split(/(\*[^*\n]+\*)/g).map((parte, j) =>
            /^\*[^*]+\*$/.test(parte) ? <strong key={j}>{parte.slice(1, -1)}</strong> : <Fragment key={j}>{parte}</Fragment>,
          )}
        </Fragment>
      ))}
    </>
  );
}

/** Marca da leitura por IA: uma faísca de oito raios, traço único. */
export function Faisca({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" aria-hidden className={className}>
      <path d="M12 2.5v6M12 15.5v6M2.5 12h6M15.5 12h6M5.3 5.3l4.2 4.2M14.5 14.5l4.2 4.2M5.3 18.7l4.2-4.2M14.5 9.5l4.2-4.2" />
    </svg>
  );
}

/** A marca do app (a nota dividida), a mesma do ícone e do login. */
export function MarcaNota({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cx("flex flex-col gap-[14%]", className)} style={{ aspectRatio: "64 / 34" }}>
      <div className="flex h-[16%] gap-[6%]">
        <span className="flex-[3] rounded-full bg-ink" />
        <span className="flex-1 rounded-full bg-ink/30" />
      </div>
      <div className="flex h-[44%] gap-[3%] overflow-hidden rounded-full">
        <span className="flex-[5]" style={{ background: CEU }} />
        <span className="flex-[4] bg-clay" />
        <span className="flex-[3]" style={{ background: OLIVA }} />
      </div>
      <div className="flex h-[16%] gap-[6%]">
        <span className="flex-[2] rounded-full bg-ink/30" />
        <span className="flex-[2] rounded-full bg-ink" />
      </div>
    </div>
  );
}

/** Check que se desenha ao aparecer. */
export function CheckDesenhado({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden className={cx("desenhar", className)}>
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

/** Número que corre até o novo valor (o total contando). */
export function useNumeroAnimado(alvo: number, duracao = 800): number {
  const [valor, setValor] = useState(0);
  const atual = useRef(0);
  useEffect(() => {
    const reduzido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const de = atual.current;
    if (reduzido || de === alvo) {
      atual.current = alvo;
      setValor(alvo);
      return;
    }
    const t0 = performance.now();
    let id = 0;
    const passo = (agora: number) => {
      const p = Math.min(1, (agora - t0) / duracao);
      const e = p >= 1 ? 1 : 1 - Math.pow(2, -10 * p);
      atual.current = Math.round(de + (alvo - de) * e);
      setValor(atual.current);
      if (p < 1) id = requestAnimationFrame(passo);
    };
    id = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(id);
  }, [alvo, duracao]);
  return valor;
}

/** Folha que sobe de baixo, com fundo escurecido. Fecha tocando fora. */
export function Folha({ aberta, aoFechar, titulo, children }: { aberta: boolean; aoFechar: () => void; titulo: string; children: ReactNode }) {
  // Mantém o conteúdo enquanto a folha desce, para não sumir no meio da animação.
  const ultimo = useRef<ReactNode>(children);
  if (aberta) ultimo.current = children;
  useEffect(() => {
    if (!aberta) return;
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && aoFechar();
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [aberta, aoFechar]);
  return (
    <div className={cx("fixed inset-0 z-40", !aberta && "pointer-events-none")} aria-hidden={!aberta}>
      <div
        onClick={aoFechar}
        className={cx("absolute inset-0 bg-ink/35 transition-opacity duration-300", aberta ? "opacity-100" : "opacity-0")}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={titulo}
        className={cx(
          "absolute inset-x-0 bottom-0 mx-auto max-h-[86dvh] max-w-xl overflow-y-auto rounded-t-[28px] bg-paper px-4 pt-2 pb-[max(1.5rem,env(safe-area-inset-bottom))] transition-transform duration-[560ms] ease-mola-suave",
          aberta ? "translate-y-0" : "translate-y-[105%]",
        )}
      >
        <div className="mx-auto mt-1.5 mb-3.5 h-1 w-9 rounded-full bg-field" />
        {ultimo.current}
      </div>
    </div>
  );
}

/** Escolha entre poucas opções, com a pílula deslizando até a escolhida. Sem escolha, nenhuma fica marcada. */
export function Segmentado<T extends string>({
  opcoes,
  valor,
  aoMudar,
  rotulo,
}: {
  opcoes: { valor: T; nome: string }[];
  valor: T | null;
  aoMudar: (v: T) => void;
  rotulo: string;
}) {
  const indice = opcoes.findIndex((o) => o.valor === valor);
  return (
    <div role="radiogroup" aria-label={rotulo} className="relative grid rounded-full bg-well p-[3px]" style={{ gridTemplateColumns: `repeat(${opcoes.length}, minmax(0, 1fr))` }}>
      <span
        aria-hidden
        className={cx(
          "absolute top-[3px] bottom-[3px] left-[3px] rounded-full bg-ink transition-[translate,opacity,scale] duration-[560ms] ease-mola",
          indice < 0 ? "scale-90 opacity-0" : "scale-100 opacity-100",
        )}
        style={{ width: `calc((100% - 6px) / ${opcoes.length})`, translate: `${Math.max(indice, 0) * 100}% 0` }}
      />
      {opcoes.map((o) => {
        const marcado = o.valor === valor;
        return (
          <button
            key={o.valor}
            type="button"
            role="radio"
            aria-checked={marcado}
            onClick={() => aoMudar(o.valor)}
            className={cx(
              "relative min-h-11 truncate rounded-full px-2 text-[15px] font-semibold transition-[color,scale] duration-300 ease-mola active:scale-95",
              marcado ? "text-ivory" : "text-ink",
            )}
          >
            {o.nome}
          </button>
        );
      })}
    </div>
  );
}
