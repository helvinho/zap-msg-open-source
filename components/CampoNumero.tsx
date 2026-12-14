"use client";

import { useEffect, useState } from "react";
import { centavosParaTexto, formatarQuantidade, textoParaCentavos, textoParaNumero } from "@/lib/dinheiro";

type Props = {
  valor: number | null;
  aoMudar: (v: number | null) => void;
  /** "dinheiro" trabalha em centavos; "quantidade" em número decimal. */
  tipo: "dinheiro" | "quantidade";
  placeholder?: string;
  className?: string;
  ariaLabel?: string;
};

function paraTexto(v: number | null, tipo: Props["tipo"]) {
  if (v === null) return "";
  return tipo === "dinheiro" ? centavosParaTexto(v) : formatarQuantidade(v);
}

/** Campo numérico que aceita vírgula ou ponto e reformata ao sair do campo. */
export function CampoNumero({ valor, aoMudar, tipo, placeholder, className, ariaLabel }: Props) {
  const [texto, setTexto] = useState(() => paraTexto(valor, tipo));
  const [focado, setFocado] = useState(false);

  // Atualiza quando o valor muda por fora (ex.: leitura da IA).
  useEffect(() => {
    if (!focado) setTexto(paraTexto(valor, tipo));
  }, [valor, tipo, focado]);

  return (
    <input
      inputMode="decimal"
      aria-label={ariaLabel}
      placeholder={placeholder}
      value={texto}
      onFocus={() => setFocado(true)}
      onBlur={() => {
        setFocado(false);
        setTexto(paraTexto(valor, tipo));
      }}
      onChange={(e) => {
        setTexto(e.target.value);
        const v = tipo === "dinheiro" ? textoParaCentavos(e.target.value) : textoParaNumero(e.target.value);
        if (e.target.value.trim() === "" || v !== null) aoMudar(v);
      }}
      className={`w-full min-w-0 rounded-xl border border-borda bg-white px-3 py-2.5 text-right text-ink tabular-nums transition-[border-color,box-shadow] duration-200 ${className ?? ""}`}
    />
  );
}
