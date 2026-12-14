"use client";

import { Tag, Trash2 } from "lucide-react";
import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { vibrar } from "@/lib/haptico";
import { MOLA, movimentoReduzido } from "@/lib/mola";
import { cx } from "./ui";

const LIMITE = 96;

type Props = {
  /** Conteúdo da linha (o botão que abre o editor). */
  children: ReactNode;
  /** Editor aberto embaixo da linha, se houver. Com o editor aberto, não arrasta. */
  editor?: ReactNode;
  aoApagar: () => void;
  aoMudarCategoria: () => void;
  /** Mostra uma vez o gesto: a linha desliza sozinha e volta. */
  dica?: boolean;
  className?: string;
  style?: CSSProperties;
};

/**
 * Linha de item que arrasta para os lados:
 * para a esquerda apaga, para a direita abre a escolha de categoria.
 * Movimento vertical continua rolando a tela normalmente.
 */
export function LinhaArrastavel({ children, editor, aoApagar, aoMudarCategoria, dica, className, style }: Props) {
  const raiz = useRef<HTMLLIElement>(null);
  const linha = useRef<HTMLDivElement>(null);
  const esq = useRef<HTMLSpanElement>(null);
  const dir = useRef<HTMLSpanElement>(null);
  const arrastou = useRef(false);
  const travado = !!editor;

  useEffect(() => {
    if (!dica || movimentoReduzido()) return;
    const t = setTimeout(() => {
      const o = { duration: 1300, easing: "cubic-bezier(.45,0,.2,1)" };
      linha.current?.animate(
        [{ transform: "none" }, { transform: "translateX(-64px)", offset: 0.35 }, { transform: "translateX(-64px)", offset: 0.6 }, { transform: "none" }],
        o,
      );
      dir.current?.animate([{ opacity: 0 }, { opacity: 1, offset: 0.3 }, { opacity: 1, offset: 0.65 }, { opacity: 0 }], o);
    }, 900);
    return () => clearTimeout(t);
  }, [dica]);

  function voltar(dx: number) {
    const el = linha.current;
    if (!el) return;
    el.style.transform = "";
    el.animate([{ transform: `translateX(${dx}px)` }, { transform: "none" }], { duration: 560, easing: MOLA });
    for (const a of [esq.current, dir.current]) {
      if (!a) continue;
      const o = Number(a.style.opacity) || 0;
      a.style.opacity = "0";
      if (o) a.animate([{ opacity: o }, { opacity: 0 }], { duration: 280 });
    }
    raiz.current?.removeAttribute("data-armado");
  }

  async function apagar(dx: number) {
    const el = linha.current;
    if (el && !movimentoReduzido()) {
      await el.animate([{ transform: `translateX(${dx}px)` }, { transform: "translateX(-110%)" }], {
        duration: 200,
        easing: "cubic-bezier(.4,0,1,1)",
        fill: "forwards",
      }).finished;
    }
    aoApagar();
  }

  function aoPressionar(e: React.PointerEvent) {
    if (travado || (e.pointerType === "mouse" && e.button !== 0)) return;
    const el = linha.current;
    const li = raiz.current;
    if (!el || !li) return;
    const x0 = e.clientX;
    const y0 = e.clientY;
    const id = e.pointerId;
    let modo: "arrastar" | "rolar" | null = null;
    let dx = 0;
    let armado = 0;
    arrastou.current = false;

    const mover = (ev: PointerEvent) => {
      if (ev.pointerId !== id) return;
      const mx = ev.clientX - x0;
      const my = ev.clientY - y0;
      if (!modo) {
        if (Math.abs(mx) > 10 && Math.abs(mx) > Math.abs(my) * 1.2) {
          modo = "arrastar";
          arrastou.current = true;
          try {
            li.setPointerCapture(id);
          } catch {
            // alguns navegadores não deixam capturar; segue sem
          }
        } else if (Math.abs(my) > 10) {
          modo = "rolar";
          fim();
          return;
        }
      }
      if (modo !== "arrastar") return;
      ev.preventDefault();
      const a = Math.abs(mx);
      dx = Math.sign(mx) * (a < LIMITE ? a : LIMITE + (a - LIMITE) * 0.45);
      el.style.transform = `translateX(${dx}px)`;
      if (esq.current) esq.current.style.opacity = String(dx > 0 ? Math.min(1, dx / 36) : 0);
      if (dir.current) dir.current.style.opacity = String(dx < 0 ? Math.min(1, -dx / 36) : 0);
      const n = dx <= -LIMITE ? -1 : dx >= LIMITE ? 1 : 0;
      if (n !== armado) {
        armado = n;
        if (n) {
          li.dataset.armado = n < 0 ? "apagar" : "categoria";
          vibrar("leve");
        } else li.removeAttribute("data-armado");
      }
    };
    const soltar = (ev: PointerEvent) => {
      if (ev.pointerId !== id) return;
      fim();
      if (modo !== "arrastar") return;
      if (armado === -1) void apagar(dx);
      else {
        voltar(dx);
        if (armado === 1) setTimeout(aoMudarCategoria, 120);
      }
    };
    const cancelar = (ev: PointerEvent) => {
      if (ev.pointerId !== id) return;
      fim();
      if (modo === "arrastar") voltar(dx);
    };
    function fim() {
      window.removeEventListener("pointermove", mover);
      window.removeEventListener("pointerup", soltar);
      window.removeEventListener("pointercancel", cancelar);
    }
    window.addEventListener("pointermove", mover, { passive: false });
    window.addEventListener("pointerup", soltar);
    window.addEventListener("pointercancel", cancelar);
  }

  return (
    <li
      ref={raiz}
      data-vt
      style={style}
      onPointerDown={aoPressionar}
      onClickCapture={(e) => {
        // Depois de arrastar, o navegador ainda dispara um clique: ignora.
        if (arrastou.current) {
          e.stopPropagation();
          e.preventDefault();
          arrastou.current = false;
        }
      }}
      className={cx("group/linha relative touch-pan-y", className)}
    >
      <div className="relative overflow-hidden rounded-[14px]">
        <div aria-hidden className="absolute inset-0 text-[14px] font-semibold">
          <span ref={esq} className="absolute inset-0 flex items-center gap-2 bg-well pl-4 text-ink opacity-0">
            <Tag className="size-[18px] transition-transform duration-300 ease-mola group-data-[armado=categoria]/linha:scale-125" />
            Categoria
          </span>
          <span ref={dir} className="absolute inset-0 flex items-center justify-end gap-2 bg-danger pr-4 text-white opacity-0">
            Apagar
            <Trash2 className="size-[18px] transition-transform duration-300 ease-mola group-data-[armado=apagar]/linha:scale-125" />
          </span>
        </div>
        <div ref={linha} className="relative rounded-[14px] bg-paper will-change-transform">
          {children}
        </div>
      </div>
      {editor}
    </li>
  );
}
