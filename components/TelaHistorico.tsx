"use client";

import { Check, ChevronDown, ChevronLeft, ChevronRight, Copy } from "lucide-react";
import { useMemo, useState } from "react";
import { Botao, cx, TextoZap } from "./ui";
import { vibrar } from "@/lib/haptico";
import { comTransicao, nomeVT } from "@/lib/transicao";
import { formatarReais } from "@/lib/dinheiro";
import type { Config, EntradaHistorico } from "@/lib/tipos";

type Props = {
  config: Config;
  atualizarConfig: (fn: (c: Config) => Config) => void;
};

type Obra = {
  chave: string;
  nome: string;
  compras: EntradaHistorico[];
  totalCentavos: number;
  reembolsoCentavos: number;
  qtdReembolsos: number;
  ultima: number;
};

const fmtData = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
const fmtDia = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit" });
const SEM_OBRA = "Sem obra";

/** Junta as mensagens por obra (sem diferenciar maiúsculas), da obra com compra mais recente para a mais antiga. */
function agruparPorObra(historico: EntradaHistorico[]): Obra[] {
  const mapa = new Map<string, Obra>();
  for (const h of historico) {
    const nome = h.obra.trim() || SEM_OBRA;
    const chave = nome.toLowerCase();
    const quando = new Date(h.enviadoEm).getTime();
    let o = mapa.get(chave);
    if (!o) {
      o = { chave, nome, compras: [], totalCentavos: 0, reembolsoCentavos: 0, qtdReembolsos: 0, ultima: 0 };
      mapa.set(chave, o);
    }
    o.compras.push(h);
    o.totalCentavos += h.totalCentavos;
    if (h.reembolso) {
      o.reembolsoCentavos += h.totalCentavos;
      o.qtdReembolsos++;
    }
    if (quando > o.ultima) {
      o.ultima = quando;
      o.nome = nome; // usa a grafia mais recente
    }
  }
  for (const o of mapa.values()) o.compras.sort((a, b) => new Date(b.enviadoEm).getTime() - new Date(a.enviadoEm).getTime());
  return [...mapa.values()].sort((a, b) => b.ultima - a.ultima);
}

export function TelaHistorico({ config, atualizarConfig }: Props) {
  const [obraAberta, setObraAberta] = useState<string | null>(null);
  const [sentido, setSentido] = useState<"entra" | "volta" | null>(null);
  const [aberto, setAberto] = useState<string | null>(null);
  const [copiado, setCopiado] = useState<string | null>(null);
  // Mensagens enviadas há pouco ganham um destaque ao abrir o histórico.
  const [agora] = useState(() => Date.now());

  const obras = useMemo(() => agruparPorObra(config.historico), [config.historico]);
  const obra = obraAberta ? obras.find((o) => o.chave === obraAberta) : undefined;

  function abrirObra(chave: string) {
    vibrar("leve");
    setSentido("entra");
    setAberto(null);
    setObraAberta(chave);
    window.scrollTo({ top: 0 });
  }
  function voltar() {
    vibrar("leve");
    setSentido("volta");
    setObraAberta(null);
    window.scrollTo({ top: 0 });
  }

  if (config.historico.length === 0) {
    return (
      <div className="surgir-mola flex flex-col items-center px-8 pt-20 text-center">
        <p className="font-serif text-[22px] font-medium">Nada enviado ainda</p>
        <p className="mt-2 text-[15px] text-ink-2">Cada mensagem que você enviar ao grupo fica guardada aqui, separada por obra.</p>
      </div>
    );
  }

  // ---------- Compras de uma obra ----------
  if (obra) {
    return (
      <div key={obra.chave} className={cx("flex flex-col gap-3 pb-10", sentido === "entra" && "deslizar-entra")}>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={voltar}
            className="-ml-2 flex min-h-11 items-center gap-0.5 rounded-full pr-3 pl-1 text-[15px] font-semibold text-ink-2 active:bg-well"
          >
            <ChevronLeft className="size-5" aria-hidden />
            Obras
          </button>
        </div>
        <div className="px-1">
          <h2 className="font-serif text-[26px] leading-tight font-medium tracking-[-0.02em]">{obra.nome}</h2>
          <p className="mt-0.5 text-[14px] text-ink-2">
            {obra.compras.length} {obra.compras.length === 1 ? "compra" : "compras"} ·{" "}
            <b className="font-semibold text-ink tabular-nums">{formatarReais(obra.totalCentavos)}</b>
          </p>
          {obra.qtdReembolsos > 0 && (
            <p className="mt-2 inline-flex items-center gap-2 rounded-full bg-well px-3 py-1.5 text-[13px] text-ink">
              <span className="font-semibold">Reembolso</span>
              {obra.qtdReembolsos} {obra.qtdReembolsos === 1 ? "compra paga" : "compras pagas"} por você ·{" "}
              <b className="font-semibold tabular-nums">{formatarReais(obra.reembolsoCentavos)}</b>
            </p>
          )}
        </div>
        <ul className="flex flex-col gap-3">
          {obra.compras.map((h, i) => {
            const estaAberto = aberto === h.id;
            const recente = agora - new Date(h.enviadoEm).getTime() < 60_000;
            return (
              <li
                key={h.id}
                data-vt
                style={{ ...nomeVT("hi", h.id), ["--atraso" as string]: `${Math.min(i, 8) * 45 + 80}ms` }}
                className={cx("surgir-mola rounded-[20px] border border-line bg-paper", recente && "destaque")}
              >
                <button
                  type="button"
                  aria-expanded={estaAberto}
                  onClick={() => {
                    vibrar("leve");
                    setAberto(estaAberto ? null : h.id);
                  }}
                  className="flex min-h-16 w-full items-center gap-3 px-4 py-3.5 text-left"
                >
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-3">
                      <span className="truncate font-serif text-[17px] font-medium">{h.loja || "Loja não informada"}</span>
                      <span className="shrink-0 text-[16px] font-semibold tabular-nums">{formatarReais(h.totalCentavos)}</span>
                    </span>
                    <span className="mt-0.5 flex items-center gap-2 text-[13px] text-ink-2">
                      <span className="truncate">{fmtData.format(new Date(h.enviadoEm))}</span>
                      {h.reembolso && <span className="shrink-0 rounded-full bg-ink px-2 py-0.5 text-[11px] font-semibold text-ivory">Reembolso</span>}
                    </span>
                  </span>
                  <ChevronDown
                    className={cx("size-4 shrink-0 text-ink-3 transition-transform duration-[450ms] ease-mola", estaAberto && "rotate-180")}
                    aria-hidden
                  />
                </button>
                <div className="sanfona" data-aberta={estaAberto} inert={!estaAberto}>
                  <div>
                    <div className="flex flex-col gap-3 px-4 pb-4">
                      <div className="rounded-2xl rounded-bl-md bg-zap px-4 py-3 text-[15px] leading-[1.45] break-words select-text">
                        <TextoZap texto={h.texto} />
                      </div>
                      <div className="flex items-center justify-between">
                        <Botao
                          variante="perigo"
                          tamanho="p"
                          className="-ml-2"
                          onClick={() => {
                            if (!window.confirm("Apagar esta mensagem do histórico?")) return;
                            const ultima = obra.compras.length === 1;
                            comTransicao(() => {
                              atualizarConfig((c) => ({ ...c, historico: c.historico.filter((x) => x.id !== h.id) }));
                              if (ultima) setObraAberta(null);
                            });
                          }}
                        >
                          Apagar
                        </Botao>
                        <Botao
                          variante="tinta"
                          onClick={() =>
                            navigator.clipboard?.writeText(h.texto).then(() => {
                              vibrar("leve");
                              setCopiado(h.id);
                              setTimeout(() => setCopiado(null), 2000);
                            })
                          }
                        >
                          <span key={copiado === h.id ? "ok" : "copiar"} className="rotulo-entra inline-flex items-center gap-2">
                            {copiado === h.id ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
                            {copiado === h.id ? "Copiado" : "Copiar texto"}
                          </span>
                        </Botao>
                      </div>
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    );
  }

  // ---------- Lista de obras ----------
  return (
    <div className={cx("flex flex-col gap-3 pb-10", sentido === "volta" && "deslizar-volta")}>
      <p className="px-1 text-[13px] text-ink-2">
        {config.historico.length === 1 ? "1 mensagem enviada" : `${config.historico.length} mensagens enviadas`}, separadas por obra. Ficam guardadas
        neste celular.
      </p>
      <ul className="flex flex-col gap-3">
        {obras.map((o, i) => {
          const temNova = o.compras.some((h) => agora - new Date(h.enviadoEm).getTime() < 60_000);
          return (
            <li
              key={o.chave}
              style={{ ["--atraso" as string]: `${Math.min(i, 8) * 45}ms` }}
              className={cx("surgir-mola rounded-[20px] border border-line bg-paper", temNova && "destaque")}
            >
              <button
                type="button"
                onClick={() => abrirObra(o.chave)}
                className="flex min-h-[72px] w-full items-center gap-3 rounded-[20px] px-4 py-3.5 text-left transition-[scale,background-color] duration-300 ease-mola active:scale-[0.985] active:bg-ivory"
              >
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="truncate font-serif text-[18px] font-medium">{o.nome}</span>
                    <span className="shrink-0 text-[16px] font-semibold tabular-nums">{formatarReais(o.totalCentavos)}</span>
                  </span>
                  <span className="mt-0.5 flex items-center gap-2 text-[13px] text-ink-2">
                    <span className="truncate">
                      {o.compras.length} {o.compras.length === 1 ? "compra" : "compras"} · última em {fmtDia.format(new Date(o.ultima))}
                    </span>
                    {o.qtdReembolsos > 0 && (
                      <span className="shrink-0 rounded-full bg-ink px-2 py-0.5 text-[11px] font-semibold text-ivory">
                        {o.qtdReembolsos === 1 ? "1 reembolso" : `${o.qtdReembolsos} reembolsos`}
                      </span>
                    )}
                  </span>
                </span>
                <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
