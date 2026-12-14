"use client";

import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { vibrar } from "@/lib/haptico";
import { MOLA, movimentoReduzido } from "@/lib/mola";
import { cx } from "./ui";

type Props = {
  urls: string[];
  /** Foto aberta; null fecha o visualizador. */
  indice: number | null;
  /** Retângulo da miniatura tocada: a foto "cresce" a partir dela. */
  origem: DOMRect | null;
  aoFechar: () => void;
};

/** Foto em tela cheia. Com mais de uma, desliza para os lados como um carrossel. */
export function VisualizadorFotos({ urls, indice, origem, aoFechar }: Props) {
  if (indice === null || typeof document === "undefined") return null;
  return createPortal(<Conteudo urls={urls} inicial={Math.min(indice, urls.length - 1)} origem={origem} aoFechar={aoFechar} />, document.body);
}

function Conteudo({ urls, inicial, origem, aoFechar }: { urls: string[]; inicial: number; origem: DOMRect | null; aoFechar: () => void }) {
  const trilho = useRef<HTMLDivElement>(null);
  const fundo = useRef<HTMLDivElement>(null);
  const fotos = useRef<(HTMLImageElement | null)[]>([]);
  const [atual, setAtual] = useState(inicial);
  const fechando = useRef(false);

  // Abre na foto tocada, sem animar a rolagem.
  useLayoutEffect(() => {
    const t = trilho.current;
    if (t) t.scrollLeft = inicial * t.clientWidth;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, [inicial]);

  // A foto cresce a partir da miniatura.
  useEffect(() => {
    if (movimentoReduzido()) return;
    fundo.current?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: "ease-out" });
    const img = fotos.current[inicial];
    if (!img || !origem) return;
    const animar = () => {
      const r = img.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const escala = Math.max(origem.width / r.width, origem.height / r.height);
      const dx = origem.left + origem.width / 2 - (r.left + r.width / 2);
      const dy = origem.top + origem.height / 2 - (r.top + r.height / 2);
      img.animate([{ transform: `translate(${dx}px, ${dy}px) scale(${escala})`, borderRadius: "40px" }, { transform: "none", borderRadius: "0px" }], {
        duration: 560,
        easing: MOLA,
      });
    };
    if (img.complete) animar();
    else img.addEventListener("load", animar, { once: true });
  }, [inicial, origem]);

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") fechar();
      if (e.key === "ArrowRight") irPara(atual + 1);
      if (e.key === "ArrowLeft") irPara(atual - 1);
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  });

  function fechar() {
    if (fechando.current) return;
    fechando.current = true;
    if (movimentoReduzido() || !fundo.current) return aoFechar();
    fundo.current
      .animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scale(0.97)" }], { duration: 200, easing: "ease-in", fill: "forwards" })
      .finished.then(aoFechar, aoFechar);
  }

  function irPara(i: number) {
    const t = trilho.current;
    if (!t || i < 0 || i >= urls.length) return;
    t.scrollTo({ left: i * t.clientWidth, behavior: "smooth" });
  }

  function aoRolar() {
    const t = trilho.current;
    if (!t) return;
    const i = Math.round(t.scrollLeft / t.clientWidth);
    if (i !== atual) {
      setAtual(i);
      vibrar("leve");
    }
  }

  return (
    <div ref={fundo} role="dialog" aria-modal="true" aria-label="Fotos da nota" className="fixed inset-0 z-50 flex flex-col bg-[#141311] text-ivory">
      <div className="flex items-center justify-between px-2 pt-[max(0.5rem,env(safe-area-inset-top))]">
        <button type="button" onClick={fechar} aria-label="Fechar" className="flex size-12 items-center justify-center rounded-full active:bg-white/10">
          <X className="size-6" />
        </button>
        <span className="text-[15px] font-medium tabular-nums">{urls.length > 1 ? `Foto ${atual + 1} de ${urls.length}` : "Foto da nota"}</span>
        <span className="size-12" />
      </div>

      <div
        ref={trilho}
        onScroll={aoRolar}
        className="flex min-h-0 flex-1 snap-x snap-mandatory overflow-x-auto overflow-y-hidden overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {urls.map((u, i) => (
          <div key={u} className="flex h-full w-full shrink-0 snap-center items-center justify-center p-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              ref={(el) => {
                fotos.current[i] = el;
              }}
              src={u}
              alt={`Foto ${i + 1} da nota`}
              draggable={false}
              className="max-h-full max-w-full rounded-md object-contain select-none"
            />
          </div>
        ))}
      </div>

      <div className="flex min-h-16 items-center justify-center gap-6 pb-[max(1rem,env(safe-area-inset-bottom))]">
        {urls.length > 1 && (
          <>
            <button
              type="button"
              onClick={() => irPara(atual - 1)}
              disabled={atual === 0}
              aria-label="Foto anterior"
              className="flex size-11 items-center justify-center rounded-full bg-white/10 transition-opacity active:bg-white/20 disabled:opacity-30"
            >
              <ChevronLeft className="size-5" />
            </button>
            <div className="flex gap-2" aria-hidden>
              {urls.map((u, i) => (
                <span
                  key={u}
                  className={cx("h-2 rounded-full transition-[width,background-color] duration-[450ms] ease-mola", i === atual ? "w-5 bg-ivory" : "w-2 bg-ivory/35")}
                />
              ))}
            </div>
            <button
              type="button"
              onClick={() => irPara(atual + 1)}
              disabled={atual === urls.length - 1}
              aria-label="Próxima foto"
              className="flex size-11 items-center justify-center rounded-full bg-white/10 transition-opacity active:bg-white/20 disabled:opacity-30"
            >
              <ChevronRight className="size-5" />
            </button>
          </>
        )}
      </div>
    </div>
  );
}
