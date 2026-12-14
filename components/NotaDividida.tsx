"use client";

import { CircleAlert } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Resultado } from "@/lib/calculo";
import { corCategoria } from "@/lib/cores";
import { formatarReais } from "@/lib/dinheiro";
import { vibrar } from "@/lib/haptico";
import { CheckDesenhado, cx, Ponto, useNumeroAnimado } from "./ui";

type Props = {
  resultado: Resultado;
  categorias: string[];
  totalNotaCentavos: number | null;
  confirmouDivergencia: boolean;
  aoConfirmar: (v: boolean) => void;
  /** Enquanto a IA lê, a conferência espera. */
  lendo?: boolean;
};

type Estado = "vazio" | "lendo" | "sem-nota" | "confere" | "diverge";

/**
 * A assinatura do app: o total em serifa e, embaixo, a nota dividida em
 * categorias. A barra se refaz com mola quando um valor ou categoria muda e mostra,
 * hachurada em vermelho, a diferença para o total impresso na nota.
 */
export function NotaDividida({ resultado, categorias, totalNotaCentavos, confirmouDivergencia, aoConfirmar, lendo }: Props) {
  const total = resultado.totalCentavos;
  const nota = totalNotaCentavos;
  const escala = Math.max(total, nota ?? 0, 1);
  const falta = nota !== null && resultado.divergente && total < nota ? nota - total : 0;
  const sobra = nota !== null && resultado.divergente && total > nota ? total - nota : 0;
  const grupos = resultado.grupos.filter((g) => g.totalCentavos > 0);
  const vazio = resultado.linhas.length === 0;
  const totalAnimado = useNumeroAnimado(total);

  // Momento de assinatura: ao abrir e a cada leitura da IA (o pai remonta via key),
  // os segmentos crescem do zero até o rateio real.
  const [crescido, setCrescido] = useState(false);
  useEffect(() => {
    let interno = 0;
    const externo = requestAnimationFrame(() => {
      interno = requestAnimationFrame(() => setCrescido(true));
    });
    return () => {
      cancelAnimationFrame(externo);
      cancelAnimationFrame(interno);
    };
  }, []);
  const largura = (centavos: number) => (crescido ? `max(6px, ${(centavos / escala) * 100}%)` : "0%");

  const estado: Estado = lendo ? "lendo" : vazio ? "vazio" : nota === null ? "sem-nota" : resultado.divergente ? "diverge" : "confere";

  // Treme e vibra quando passa a não bater; vibra de alívio quando volta a bater.
  const anterior = useRef<Estado | null>(null);
  const [tremidas, setTremidas] = useState(0);
  useEffect(() => {
    const antes = anterior.current;
    anterior.current = estado;
    if (antes === null || antes === estado) return;
    if (estado === "diverge") {
      setTremidas((n) => n + 1);
      vibrar("alerta");
    } else if (estado === "confere") {
      vibrar("sucesso");
    }
  }, [estado]);

  return (
    <section aria-label="Total da compra" className="rounded-[20px] border border-line bg-paper px-5 pt-5 pb-4 text-center">
      <p className="text-[13px] font-medium text-ink-2">Total da compra</p>
      <p
        key={tremidas}
        className={cx(
          "mt-1 mb-4 inline-block font-serif text-[44px] leading-[1.05] font-medium tracking-[-0.02em] tabular-nums",
          vazio && "text-ink-3",
          tremidas > 0 && "tremer",
        )}
      >
        {formatarReais(totalAnimado)}
      </p>

      <div className="relative">
        <div
          className={cx("flex h-3.5 gap-[3px] overflow-hidden rounded-full", vazio && "border border-dashed border-borda")}
          role="img"
          aria-label={grupos.map((g) => `${g.categoria} ${formatarReais(g.totalCentavos)}`).join(", ") || "Sem itens"}
        >
          {grupos.map((g) => (
            <span
              key={g.categoria}
              className="h-full min-w-0 shrink transition-[width] duration-[900ms] ease-mola"
              style={{ width: largura(g.totalCentavos), background: corCategoria(g.categoria, categorias) }}
            />
          ))}
          {falta > 0 && (
            <span className="hachura-erro h-full min-w-0 shrink transition-[width] duration-[900ms] ease-mola" style={{ width: largura(falta) }} />
          )}
        </div>
        {sobra > 0 && (
          <span
            aria-hidden
            className="hachura-erro absolute inset-y-0 right-0 rounded-r-full opacity-80 transition-[width] duration-700 ease-mola"
            style={{ width: largura(sobra) }}
          />
        )}
      </div>

      {grupos.length > 0 && (
        <ul className="mx-auto mt-3.5 inline-grid grid-cols-[auto_auto] gap-x-6 gap-y-1.5 text-left text-[14px]">
          {grupos.map((g) => (
            <li key={g.categoria} className="surgir col-span-2 grid grid-cols-subgrid items-baseline">
              <span className="flex min-w-0 items-center gap-2 text-ink-2">
                <Ponto cor={corCategoria(g.categoria, categorias)} className="translate-y-px" />
                {g.categoria}
              </span>
              <span className="text-right font-medium text-ink tabular-nums">{formatarReais(g.totalCentavos)}</span>
            </li>
          ))}
        </ul>
      )}

      <div key={estado} className="surgir mt-3 border-t border-line-soft pt-3 text-[13px]">
        {estado === "vazio" ? (
          <p className="text-ink-2">Tire a foto da nota e toque em Ler com IA, ou adicione os itens à mão.</p>
        ) : estado === "lendo" ? (
          <p className="text-ink-2">A IA está lendo a nota…</p>
        ) : estado === "sem-nota" ? (
          <p className="text-ink-2">Informe o total da nota, mais abaixo, para conferir a soma.</p>
        ) : estado === "confere" ? (
          <p className="flex items-center justify-center gap-1.5 text-[14px] font-semibold text-ok">
            <CheckDesenhado className="size-[18px]" />
            Confere com o total da nota
          </p>
        ) : (
          <div className="flex flex-col items-center gap-2">
            <div className="text-danger">
              <p className="flex items-center justify-center gap-1.5 text-[15px] font-semibold">
                <CircleAlert className="size-4" strokeWidth={2.5} aria-hidden />
                {falta > 0 ? `Faltam ${formatarReais(falta)}` : `Sobram ${formatarReais(sobra)}`}
              </p>
              <p className="mt-0.5">A nota diz {formatarReais(nota ?? 0)}. Confira os itens e o desconto.</p>
            </div>
            <label className="flex min-h-11 items-center gap-2.5 rounded-full bg-danger-soft px-4 text-danger">
              <input
                type="checkbox"
                checked={confirmouDivergencia}
                onChange={(e) => aoConfirmar(e.target.checked)}
                className="size-5 accent-danger"
              />
              Conferi, quero enviar assim mesmo
            </label>
          </div>
        )}
      </div>
    </section>
  );
}
