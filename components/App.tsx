"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { TelaAjustes } from "./TelaAjustes";
import { TelaCompra } from "./TelaCompra";
import { TelaHistorico } from "./TelaHistorico";
import { cx } from "./ui";
import { vibrar } from "@/lib/haptico";
import { MOLA_SUAVE } from "@/lib/mola";
import { carregarConfig, salvarConfig } from "@/lib/armazenamento";
import type { Config } from "@/lib/tipos";

type Aba = "compra" | "historico" | "ajustes";

const ABAS: { id: Aba; nome: string }[] = [
  { id: "compra", nome: "Compra" },
  { id: "historico", nome: "Histórico" },
  { id: "ajustes", nome: "Ajustes" },
];

export function App() {
  const [config, setConfig] = useState<Config | null>(null);
  const [aba, setAba] = useState<Aba>("compra");

  useEffect(() => {
    setConfig(carregarConfig());
  }, []);

  useEffect(() => {
    if (config) salvarConfig(config);
  }, [config]);

  const atualizarConfig = useCallback((fn: (c: Config) => Config) => {
    setConfig((c) => (c ? fn(c) : c));
  }, []);

  // Pontinho na aba Histórico quando uma mensagem nova entra e você está em outra aba.
  const [novidade, setNovidade] = useState(false);
  const qtdHistorico = useRef<number | null>(null);
  useEffect(() => {
    if (!config) return;
    const n = config.historico.length;
    if (qtdHistorico.current !== null && n > qtdHistorico.current && aba !== "historico") setNovidade(true);
    qtdHistorico.current = n;
  }, [config, aba]);

  // Cada aba lembra onde estava rolada; a Compra volta exatamente para o item que você editava.
  const rolagem = useRef<Record<Aba, number>>({ compra: 0, historico: 0, ajustes: 0 });
  const principal = useRef<HTMLElement>(null);
  const direcao = useRef<1 | -1>(1);
  // Troca na hora do toque (no pointerdown, sem esperar o clique terminar).
  function trocarAba(nova: Aba) {
    if (nova === aba) return;
    vibrar("leve");
    rolagem.current[aba] = window.scrollY;
    direcao.current = ABAS.findIndex((a) => a.id === nova) > ABAS.findIndex((a) => a.id === aba) ? 1 : -1;
    setAba(nova);
    if (nova === "historico") setNovidade(false);
  }

  // Depois de trocar: volta a rolagem da aba e faz a tela entrar deslizando, sem bloquear o toque.
  const primeira = useRef(true);
  useLayoutEffect(() => {
    window.scrollTo({ top: rolagem.current[aba] });
    if (primeira.current) {
      primeira.current = false;
      return;
    }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    principal.current?.animate(
      [
        { transform: `translateX(${direcao.current * 56}px)`, opacity: 0.4 },
        { transform: "none", opacity: 1 },
      ],
      { duration: 420, easing: MOLA_SUAVE },
    );
  }, [aba]);

  const indice = ABAS.findIndex((a) => a.id === aba);

  return (
    <div className="mx-auto min-h-dvh max-w-xl">
      <header className="cabecalho sticky top-0 z-20 bg-ivory/92 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 backdrop-blur-md">
        <div className="relative mb-2.5 flex min-h-6 items-center justify-center">
          <h1 className="flex items-center gap-2 font-serif text-[22px] leading-none font-medium tracking-[-0.01em]">
            <MarcaBarra />
            Zap Msg
          </h1>
          {/* Ações da tela atual (ex.: descartar a compra) aparecem aqui, no canto. */}
          <div id="acao-topo" className="absolute top-1/2 right-0 flex -translate-y-1/2 items-center" />
        </div>
        <nav aria-label="Seções" className="relative grid grid-cols-3 rounded-full bg-well p-[3px]">
          <span
            aria-hidden
            className="absolute top-[3px] bottom-[3px] left-[3px] w-[calc((100%-6px)/3)] rounded-full bg-paper shadow-[0_1px_3px_rgba(31,30,27,0.14)] transition-transform duration-[560ms] ease-mola"
            style={{ transform: `translateX(${indice * 100}%)` }}
          />
          {ABAS.map((a) => (
            <button
              key={a.id}
              type="button"
              onPointerDown={(e) => e.button === 0 && trocarAba(a.id)}
              onClick={() => trocarAba(a.id)}
              aria-current={aba === a.id ? "page" : undefined}
              className={cx(
                "relative min-h-11 rounded-full text-[15px] font-semibold transition-colors duration-200",
                aba === a.id ? "text-ink" : "text-ink-2",
              )}
            >
              {a.nome}
              {a.id === "historico" && (
                <span
                  aria-hidden
                  className={cx(
                    "absolute top-2.5 right-[18%] size-[7px] rounded-full bg-clay transition-transform duration-500 ease-mola",
                    novidade ? "scale-100" : "scale-0",
                  )}
                />
              )}
            </button>
          ))}
        </nav>
      </header>
      <main ref={principal} className="px-4 pt-1">
        {!config ? (
          <p className="p-8 text-center text-ink-2">Carregando…</p>
        ) : (
          <>
            {/* A tela de compra fica montada para não perder fotos e estado ao trocar de aba. */}
            <div hidden={aba !== "compra"}>
              <TelaCompra config={config} atualizarConfig={atualizarConfig} ativa={aba === "compra"} />
            </div>
            {aba === "historico" && <TelaHistorico config={config} atualizarConfig={atualizarConfig} />}
            {aba === "ajustes" && <TelaAjustes config={config} atualizarConfig={atualizarConfig} />}
          </>
        )}
      </main>
    </div>
  );
}

/** A marca do app em miniatura: a nota dividida em três categorias. */
function MarcaBarra() {
  return (
    <span aria-hidden className="flex h-[9px] w-[22px] gap-[2px]">
      <span className="flex-[3] rounded-[3px] bg-[#6a9bcc]" />
      <span className="flex-[2] rounded-[3px] bg-clay" />
      <span className="flex-[2] rounded-[3px] bg-[#788c5d]" />
    </span>
  );
}
