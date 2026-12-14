"use client";

import { Camera, Check, ChevronDown, CircleAlert, Copy, LoaderCircle, Plus, Send, Trash2, TriangleAlert, Wallet, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CampoNumero } from "./CampoNumero";
import { LinhaArrastavel } from "./LinhaArrastavel";
import { VisualizadorFotos } from "./VisualizadorFotos";
import { NotaDividida } from "./NotaDividida";
import { Botao, Cartao, campo, CheckDesenhado, cx, Faisca, Folha, Interruptor, Ponto, Rotulo, Segmentado, TextoZap, Titulo } from "./ui";
import { vibrar } from "@/lib/haptico";
import { comTransicao, nomeVT } from "@/lib/transicao";
import { apagarRascunho, carregarFotos, carregarRascunho, lembrar, MAX_HISTORICO, salvarFotos, salvarRascunho } from "@/lib/armazenamento";
import { calcular, type LinhaCalculada } from "@/lib/calculo";
import { corCategoria } from "@/lib/cores";
import { formatarQuantidade, formatarReais } from "@/lib/dinheiro";
import { comprimirFoto } from "@/lib/imagem";
import { montarMensagem } from "@/lib/mensagem";
import {
  CATEGORIA_OUTROS,
  compraVazia,
  hojeISO,
  NOMES_FORMA,
  novoId,
  type Compra,
  type Config,
  type FormaPagamento,
  type Item,
  type LeituraIA,
  type QuemPagou,
} from "@/lib/tipos";

const MAX_FOTOS = 3;
const CHAVE_DICA = "zapmsg:dica-arrastar";

/** Mostra o gesto de arrastar só nas primeiras leituras. */
function deveMostrarDica(): boolean {
  try {
    const n = Number(localStorage.getItem(CHAVE_DICA) ?? 0);
    if (n >= 3) return false;
    localStorage.setItem(CHAVE_DICA, String(n + 1));
    return true;
  } catch {
    return false;
  }
}

type Props = {
  config: Config;
  atualizarConfig: (fn: (c: Config) => Config) => void;
  /** A aba Compra está na tela (a tela fica montada mesmo escondida). */
  ativa: boolean;
};

function itemVazio(categoria: string): Item {
  return {
    id: novoId(),
    descricao: "",
    quantidade: null,
    unidade: "",
    valorBrutoCentavos: null,
    descontoItemCentavos: 0,
    categoria,
    elegivelDescontoGeral: true,
  };
}

export function TelaCompra({ config, atualizarConfig, ativa }: Props) {
  const [compra, setCompra] = useState<Compra | null>(null);
  const [fotos, setFotos] = useState<File[]>([]);
  const [processandoFotos, setProcessandoFotos] = useState(false);
  const [lendo, setLendo] = useState(false);
  const [segundos, setSegundos] = useState(0);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const [infoLeitura, setInfoLeitura] = useState("");
  const [confirmouDivergencia, setConfirmouDivergencia] = useState(false);
  const [enviado, setEnviado] = useState(false);
  const [aberto, setAberto] = useState<string | null>(null);
  const [leituras, setLeituras] = useState(0);
  const [itemNovo, setItemNovo] = useState<string | null>(null);
  const [copiaFalhou, setCopiaFalhou] = useState(false);
  /** Itens entram em cascata logo depois de uma leitura da IA. */
  const [cascata, setCascata] = useState(false);
  const [dica, setDica] = useState(false);
  const [opcoesMsg, setOpcoesMsg] = useState(false);
  /** Folha "Enviado ao grupo" com Nova compra / Fechar. */
  const [posEnvio, setPosEnvio] = useState(false);
  const fecharPosEnvio = useCallback(() => setPosEnvio(false), []);
  /** Foto aberta em tela cheia e a miniatura de onde ela "cresce". */
  const [fotoAberta, setFotoAberta] = useState<{ indice: number; origem: DOMRect } | null>(null);
  const [cantoTopo, setCantoTopo] = useState<HTMLElement | null>(null);
  useEffect(() => setCantoTopo(document.getElementById("acao-topo")), []);
  /** Item escolhendo categoria na folha. */
  const [escolhendo, setEscolhendo] = useState<string | null>(null);
  /** Último item apagado, para desfazer. */
  const [apagado, setApagado] = useState<{ item: Item; indice: number } | null>(null);
  const abortar = useRef<AbortController | null>(null);
  const inputFoto = useRef<HTMLInputElement>(null);
  const fotosCarregadas = useRef(false);

  // Restaura o rascunho (texto + fotos) ao abrir o app.
  useEffect(() => {
    setCompra(carregarRascunho() ?? compraVazia());
    carregarFotos().then((f) => {
      setFotos((atual) => (atual.length ? atual : f));
      fotosCarregadas.current = true;
    });
  }, []);

  useEffect(() => {
    if (compra) salvarRascunho(compra);
  }, [compra]);

  useEffect(() => {
    if (fotosCarregadas.current) void salvarFotos(fotos);
  }, [fotos]);

  const previews = useMemo(() => fotos.map((f) => URL.createObjectURL(f)), [fotos]);
  useEffect(() => () => previews.forEach((u) => URL.revokeObjectURL(u)), [previews]);

  useEffect(() => {
    if (!lendo) return;
    setSegundos(0);
    const t = setInterval(() => setSegundos((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [lendo]);

  const resultado = useMemo(() => (compra ? calcular(compra, config.categorias) : null), [compra, config.categorias]);
  const mensagem = useMemo(() => (compra && resultado ? montarMensagem(compra, resultado) : ""), [compra, resultado]);

  useEffect(() => {
    setConfirmouDivergencia(false);
  }, [resultado?.diferencaCentavos]);

  useEffect(() => {
    if (!cascata) return;
    const t = setTimeout(() => setCascata(false), 2500);
    return () => clearTimeout(t);
  }, [cascata]);

  useEffect(() => {
    if (!apagado) return;
    const t = setTimeout(() => setApagado(null), 5000);
    return () => clearTimeout(t);
  }, [apagado]);

  const fecharFolha = useCallback(() => setEscolhendo(null), []);

  if (!compra || !resultado) return <p className="p-8 text-center text-ink-2">Carregando…</p>;

  const alterar = (patch: Partial<Compra>) => {
    setCompra((c) => (c ? { ...c, ...patch } : c));
    setEnviado(false);
  };
  const alterarItem = (id: string, patch: Partial<Item>) => {
    setCompra((c) => (c ? { ...c, itens: c.itens.map((it) => (it.id === id ? { ...it, ...patch } : it)) } : c));
    setItemNovo(null);
    setEnviado(false);
  };
  const removerItem = (id: string) => {
    const indice = compra.itens.findIndex((it) => it.id === id);
    if (indice < 0) return;
    const item = compra.itens[indice];
    vibrar("media");
    comTransicao(() => {
      setCompra((c) => (c ? { ...c, itens: c.itens.filter((it) => it.id !== id) } : c));
      setAberto(null);
      setEnviado(false);
      setApagado({ item, indice });
    });
  };
  const desfazer = () => {
    if (!apagado) return;
    const { item, indice } = apagado;
    vibrar("leve");
    comTransicao(() => {
      setCompra((c) => {
        if (!c) return c;
        const itens = [...c.itens];
        itens.splice(Math.min(indice, itens.length), 0, item);
        return { ...c, itens };
      });
      setApagado(null);
      setEnviado(false);
    });
  };
  const mudarCategoria = (id: string, categoria: string) => {
    setEscolhendo(null);
    const atual = compra.itens.find((it) => it.id === id);
    if (!atual || atual.categoria === categoria) return;
    // Espera a folha descer para o item "voar" até o novo grupo.
    setTimeout(() => {
      vibrar("leve");
      comTransicao(() => alterarItem(id, { categoria }));
    }, 260);
  };
  const adicionarItem = (categoria: string) => {
    const novo = itemVazio(categoria);
    comTransicao(() => {
      setCompra((c) => (c ? { ...c, itens: [...c.itens, novo] } : c));
      setAberto(novo.id);
      setItemNovo(novo.id);
      setEnviado(false);
    });
  };

  async function adicionarFotos(lista: FileList | null) {
    if (!lista?.length) return;
    setErro("");
    const livres = MAX_FOTOS - fotos.length;
    if (livres <= 0) {
      setErro(`Cabem até ${MAX_FOTOS} fotos por nota.`);
      return;
    }
    setProcessandoFotos(true);
    try {
      const novas = await Promise.all(Array.from(lista).slice(0, livres).map((f, i) => comprimirFoto(f, fotos.length + i)));
      setFotos((f) => [...f, ...novas]);
      setEnviado(false);
      vibrar("leve");
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível usar essa foto.");
    } finally {
      setProcessandoFotos(false);
      if (inputFoto.current) inputFoto.current.value = "";
    }
  }

  async function lerComIA() {
    if (!fotos.length || !compra) return;
    if (compra.itens.length && !window.confirm("Trocar os itens atuais pela leitura da IA?")) return;
    setErro("");
    setInfoLeitura("");
    setLendo(true);
    setAberto(null);
    setApagado(null);
    vibrar("leve");
    window.scrollTo({ top: 0, behavior: "smooth" });
    const ctrl = new AbortController();
    abortar.current = ctrl;
    const inicio = Date.now();

    // Guarda o que havia, para voltar se a leitura falhar ou for cancelada.
    const antes = compra;
    let terminou = false;
    const idsAoVivo: string[] = [];
    setLeituras((n) => n + 1);
    setCompra((c) => (c ? { ...c, itens: [], descontoGeralCentavos: 0, totalNotaCentavos: null, avisosIA: [] } : c));

    const aplicarFinal = (l: LeituraIA, velocidade?: string) => {
      terminou = true;
      const lojaConhecida = l.loja ? config.lojasRecentes.find((x) => x.toLowerCase() === l.loja!.toLowerCase()) : undefined;
      setCompra((c) =>
        c
          ? {
              ...c,
              loja: lojaConhecida ?? l.loja ?? c.loja,
              data: l.data ?? c.data,
              // Reaproveita os ids dos itens que já apareceram, para não piscarem.
              itens: l.itens.map((it, i) => ({ ...it, id: idsAoVivo[i] ?? novoId() })),
              descontoGeralCentavos: l.descontoGeralCentavos,
              totalNotaCentavos: l.totalNotaCentavos,
              avisosIA: l.avisos,
              pagamento: { ...c.pagamento, forma: c.pagamento.forma ?? l.formaPagamento },
            }
          : c,
      );
      setEnviado(false);
      if (idsAoVivo.length === 0) setCascata(true);
      setDica(deveMostrarDica());
      const s = Math.round((Date.now() - inicio) / 1000);
      setInfoLeitura(`Lida em ${s}s${velocidade === "fast" ? ", modo rápido" : ""}. Confira os valores antes de enviar.`);
    };

    try {
      const form = new FormData();
      fotos.forEach((f) => form.append("fotos", f));
      form.append(
        "contexto",
        JSON.stringify({
          categorias: config.categorias,
          instrucoes: config.instrucoes,
          lojasConhecidas: config.lojasRecentes.slice(0, 40),
          hoje: hojeISO(),
        }),
      );
      const r = await fetch("/api/ler", { method: "POST", body: form, signal: ctrl.signal });
      if (r.status === 401) {
        window.location.replace("/login");
        return;
      }
      const tipo = r.headers.get("content-type") ?? "";
      if (!r.ok || !r.body || !tipo.includes("ndjson")) {
        // Erros antes de começar a leitura (e servidores antigos) respondem JSON de uma vez.
        const j = (await r.json().catch(() => ({}))) as { leitura?: LeituraIA; erro?: string; uso?: { velocidade: string } };
        if (r.ok && j.leitura) aplicarFinal(j.leitura, j.uso?.velocidade);
        else setErro(j.erro ?? "Não foi possível ler a nota. Preencha à mão ou tente de novo.");
        return;
      }

      // Itens chegam um por linha enquanto a IA lê.
      const leitor = r.body.pipeThrough(new TextDecoderStream()).getReader();
      let resto = "";
      for (;;) {
        const { value, done } = await leitor.read();
        if (done) break;
        resto += value;
        const linhas = resto.split("\n");
        resto = linhas.pop() ?? "";
        for (const linha of linhas) {
          if (!linha.trim()) continue;
          const ev = JSON.parse(linha) as
            | { tipo: "item"; item: Omit<Item, "id"> }
            | { tipo: "reiniciar" }
            | { tipo: "fim"; leitura: LeituraIA; uso?: { velocidade: string } }
            | { tipo: "erro"; erro: string };
          if (ev.tipo === "item") {
            const id = novoId();
            idsAoVivo.push(id);
            setCompra((c) => (c ? { ...c, itens: [...c.itens, { ...ev.item, id }] } : c));
          } else if (ev.tipo === "reiniciar") {
            idsAoVivo.length = 0;
            setCompra((c) => (c ? { ...c, itens: [] } : c));
          } else if (ev.tipo === "fim") {
            aplicarFinal(ev.leitura, ev.uso?.velocidade);
          } else if (ev.tipo === "erro") {
            setErro(ev.erro);
            vibrar("alerta");
          }
        }
      }
      if (!terminou && !erro) setErro((e) => e || "A leitura foi interrompida. Tente de novo ou preencha à mão.");
    } catch (e) {
      if ((e as Error).name !== "AbortError") {
        setErro("Sem conexão com o servidor. Tente de novo.");
        vibrar("alerta");
      }
    } finally {
      if (!terminou) setCompra(antes);
      setLendo(false);
      abortar.current = null;
    }
  }

  function novaCompra(perguntar: boolean) {
    const temDados = compra && (compra.itens.length || fotos.length || compra.obra);
    if (perguntar && temDados && !enviado && !window.confirm("Descartar esta compra e começar outra?")) return;
    abortar.current?.abort();
    apagarRascunho();
    setCompra(compraVazia());
    setFotos([]);
    setErro("");
    setAviso("");
    setInfoLeitura("");
    setAberto(null);
    setCopiaFalhou(false);
    setEnviado(false);
    setApagado(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function registrarEnvio() {
    if (!compra || !resultado) return;
    setEnviado(true);
    setPosEnvio(true);
    vibrar("sucesso");
    atualizarConfig((c) => ({
      ...c,
      obrasRecentes: lembrar(c.obrasRecentes, compra.obra),
      lojasRecentes: lembrar(c.lojasRecentes, compra.loja),
      historico: [
        {
          id: novoId(),
          enviadoEm: new Date().toISOString(),
          obra: compra.obra.trim(),
          loja: compra.loja.trim(),
          totalCentavos: resultado.totalCentavos,
          texto: mensagem,
          reembolso: compra.pagamento.quem === "reembolso",
        },
        ...c.historico,
      ].slice(0, MAX_HISTORICO),
    }));
  }

  function copiarTexto() {
    navigator.clipboard?.writeText(mensagem).then(
      () => {
        setAviso("Texto copiado.");
        setCopiaFalhou(false);
      },
      () => {
        setAviso("Não deu para copiar. Copie o texto do quadro abaixo da mensagem.");
        setCopiaFalhou(true);
      },
    );
  }

  /** Tudo síncrono dentro do toque: o iPhone exige o gesto do usuário para copiar e compartilhar. */
  function enviar() {
    setErro("");
    navigator.clipboard?.writeText(mensagem).catch(() => {});

    const dados: ShareData = {};
    const podeArquivos = fotos.length > 0 && typeof navigator.canShare === "function" && navigator.canShare({ files: fotos });
    if (podeArquivos) {
      dados.files = fotos;
      if (config.modoEnvio === "foto-e-texto") dados.text = mensagem;
    } else {
      dados.text = mensagem;
    }

    if (typeof navigator.share !== "function") {
      setAviso("Texto copiado. Abra o WhatsApp, anexe a foto e cole o texto.");
      registrarEnvio();
      return;
    }

    setAviso(
      podeArquivos && config.modoEnvio === "so-foto"
        ? "Texto copiado. Escolha o grupo e cole o texto na legenda."
        : "Texto copiado. Se não aparecer como legenda, é só colar.",
    );
    navigator.share(dados).then(registrarEnvio, (e: Error) => {
      if (e.name !== "AbortError") setAviso("Não abriu o compartilhamento. O texto está copiado: cole no WhatsApp.");
    });
  }

  const faltaObra = !compra.obra.trim();
  const semItens = compra.itens.length === 0;
  const faltaPagamento = !compra.pagamento.forma || !compra.pagamento.quem;
  const bloqueado = faltaObra || faltaPagamento || semItens || (resultado.divergente && !confirmouDivergencia);
  const avisos = [...compra.avisosIA.map((a) => `IA: ${a}`), ...resultado.avisos];
  const opcoesCategoria = (atual: string) => (config.categorias.includes(atual) ? config.categorias : [...config.categorias, atual]);
  const temDescontoGeral = resultado.descontoGeralAplicadoCentavos > 0 || compra.descontoGeralCentavos > 0;
  const ordemItem = new Map(compra.itens.map((it, i) => [it.id, i]));
  const atraso = (id: string): React.CSSProperties => ({ ["--atraso" as string]: `${(ordemItem.get(id) ?? 0) * 70 + 120}ms` });
  const itemEscolhendo = escolhendo ? compra.itens.find((it) => it.id === escolhendo) : undefined;
  const linhaEscolhendo = escolhendo ? resultado.linhas.find((l) => l.item.id === escolhendo) : undefined;
  const obrasSugeridas = config.obrasRecentes.slice(0, 8);
  const primeiroItem = resultado.grupos[0]?.linhas[0]?.item.id;

  /** O que o botão grande da barra faz agora. */
  type Acao = { rotulo: string; variante: "tinta" | "argila"; icone?: React.ReactNode; aoTocar?: () => void; desativado?: boolean };
  const acao: Acao = processandoFotos
    ? { rotulo: "Preparando a foto…", variante: "tinta", icone: <LoaderCircle className="size-5 animate-spin" aria-hidden />, desativado: true }
    : fotos.length === 0 && semItens
      ? { rotulo: "Fotografar a nota", variante: "tinta", icone: <Camera className="size-5" aria-hidden />, aoTocar: () => inputFoto.current?.click() }
      : semItens
        ? { rotulo: "Ler com IA", variante: "argila", icone: <Faisca className="size-[18px]" />, aoTocar: lerComIA }
        : faltaObra
          ? { rotulo: "Informe a obra para enviar", variante: "tinta", desativado: true }
          : faltaPagamento
            ? { rotulo: "Informe o pagamento para enviar", variante: "tinta", desativado: true }
          : resultado.divergente && !confirmouDivergencia
            ? { rotulo: "Confira o total para enviar", variante: "tinta", desativado: true }
            : {
                rotulo: `Enviar no WhatsApp · ${formatarReais(resultado.totalCentavos)}`,
                variante: "tinta",
                icone: <Send className="size-[18px]" aria-hidden />,
                aoTocar: enviar,
                desativado: bloqueado,
              };

  /** Função de render (não componente) para não remontar os campos a cada tecla. */
  function linhaItem(linha: LinhaCalculada) {
    const { item, rateioGeral, liquido } = linha;
    const estaAberto = aberto === item.id;
    const desconto = rateioGeral + (item.descontoItemCentavos || 0);
    return (
      <LinhaArrastavel
        key={item.id}
        style={{ ...nomeVT("it", item.id), ...(cascata ? atraso(item.id) : {}) }}
        className={cx("border-t border-line-soft first:border-t-0", (cascata || lendo) && "surgir-mola")}
        aoApagar={() => removerItem(item.id)}
        aoMudarCategoria={() => setEscolhendo(item.id)}
        dica={dica && item.id === primeiroItem}
        editor={
          estaAberto ? (
            <div className="surgir mb-3 flex flex-col gap-3 rounded-2xl bg-ivory p-3">
              <Rotulo texto="Material">
                <input
                  value={item.descricao}
                  onChange={(e) => alterarItem(item.id, { descricao: e.target.value })}
                  placeholder="Ex.: Tinta 1 L"
                  className={campo}
                  autoFocus={itemNovo === item.id}
                />
              </Rotulo>
              <div className="grid grid-cols-[4.5rem_4rem_1fr] gap-2">
                <Rotulo texto="Qtd">
                  <CampoNumero tipo="quantidade" valor={item.quantidade} aoMudar={(v) => alterarItem(item.id, { quantidade: v })} placeholder="0" />
                </Rotulo>
                <Rotulo texto="Un.">
                  <input
                    value={item.unidade}
                    onChange={(e) => alterarItem(item.id, { unidade: e.target.value })}
                    placeholder="un"
                    className={cx(campo, "text-center")}
                  />
                </Rotulo>
                <Rotulo texto="Valor (sem desconto)">
                  <CampoNumero
                    tipo="dinheiro"
                    valor={item.valorBrutoCentavos}
                    aoMudar={(v) => alterarItem(item.id, { valorBrutoCentavos: v })}
                    placeholder="0,00"
                    className={item.valorBrutoCentavos === null ? "border-warn" : ""}
                  />
                </Rotulo>
              </div>
              <Rotulo texto="Categoria">
                <select
                  value={item.categoria}
                  onChange={(e) => {
                    const v = e.target.value;
                    comTransicao(() => alterarItem(item.id, { categoria: v }));
                  }}
                  className={cx(campo, "pr-9")}
                >
                  {opcoesCategoria(item.categoria).map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </Rotulo>
              <Interruptor
                ligado={item.elegivelDescontoGeral}
                aoMudar={(v) => alterarItem(item.id, { elegivelDescontoGeral: v })}
                rotulo="Recebe o desconto geral"
                descricao={rateioGeral > 0 ? `Parte dele aqui: ${formatarReais(rateioGeral)}` : undefined}
              />
              <label className="flex min-h-11 items-center justify-between gap-4">
                <span className="text-[15px] text-ink">Desconto só deste item</span>
                <CampoNumero
                  tipo="dinheiro"
                  valor={item.descontoItemCentavos || null}
                  aoMudar={(v) => alterarItem(item.id, { descontoItemCentavos: v ?? 0 })}
                  placeholder="0,00"
                  className="w-28!"
                />
              </label>
              <div className="mt-1 flex items-center justify-between">
                <Botao variante="perigo" tamanho="p" className="-ml-2" onClick={() => removerItem(item.id)}>
                  Remover item
                </Botao>
                <Botao variante="tinta" tamanho="p" className="px-5" onClick={() => setAberto(null)}>
                  Pronto
                </Botao>
              </div>
            </div>
          ) : null
        }
      >
        <button
          type="button"
          onClick={() => setAberto(estaAberto ? null : item.id)}
          aria-expanded={estaAberto}
          className="flex min-h-12 w-full items-start gap-3 px-1 py-3 text-left select-none"
        >
          <span className="w-9 shrink-0 pt-px text-right text-[15px] text-ink-3 tabular-nums">
            {item.quantidade !== null ? formatarQuantidade(item.quantidade) : "–"}
          </span>
          <span className="min-w-0 flex-1">
            <span className={cx("block text-[15px] leading-snug", !item.descricao && "text-ink-3 italic")}>
              {item.descricao || "Sem descrição"}
            </span>
            {(desconto > 0 || (temDescontoGeral && !item.elegivelDescontoGeral)) && (
              <span className="mt-0.5 block text-[12px] text-ink-2">
                {desconto > 0 && `−${formatarReais(desconto)} de desconto`}
                {desconto > 0 && temDescontoGeral && !item.elegivelDescontoGeral && " · "}
                {temDescontoGeral && !item.elegivelDescontoGeral && "sem desconto geral"}
              </span>
            )}
          </span>
          <span
            className={cx(
              "shrink-0 pt-px text-right text-[15px] tabular-nums",
              item.valorBrutoCentavos === null ? "font-medium text-warn" : "text-ink",
            )}
          >
            {item.valorBrutoCentavos === null ? "sem valor" : formatarReais(liquido)}
          </span>
        </button>
      </LinhaArrastavel>
    );
  }

  const qtdLidos = compra.itens.length;
  const temDados = compra.itens.length > 0 || fotos.length > 0 || !!compra.obra.trim();

  return (
    <div className="flex flex-col gap-3 pb-44">
      {/* Fotos da nota e leitura */}
      <Cartao>
        {lendo ? (
          <div className="surgir">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="font-serif text-[19px] font-medium tracking-[-0.01em]">Lendo a nota</h2>
              <span key={qtdLidos} className="rotulo-entra text-[13px] text-ink-2 tabular-nums">
                {qtdLidos === 0 ? (
                  "A IA lê. As contas são do app."
                ) : (
                  <>
                    <b className="font-semibold text-ink">
                      {qtdLidos} {qtdLidos === 1 ? "item" : "itens"}
                    </b>{" "}
                    · {formatarReais(resultado.totalCentavos)}
                  </>
                )}
              </span>
            </div>
            <div className="mt-3 flex justify-center rounded-2xl bg-ivory px-4 py-5">
              <div className="relative overflow-hidden rounded-md shadow-[0_10px_24px_-12px_rgba(31,30,27,0.4)]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={previews[0]} alt="Foto da nota sendo lida" className="block max-h-[300px] w-auto max-w-full" />
                <span aria-hidden className="linha-leitura" />
                {fotos.length > 1 && (
                  <span className="absolute right-2 bottom-2 rounded-full bg-ink/75 px-2.5 py-1 text-[12px] font-semibold text-ivory">
                    +{fotos.length - 1} {fotos.length > 2 ? "fotos" : "foto"}
                  </span>
                )}
              </div>
            </div>
          </div>
        ) : fotos.length === 0 ? (
          <button
            type="button"
            onClick={() => inputFoto.current?.click()}
            disabled={processandoFotos}
            className="flex min-h-34 w-full flex-col items-center justify-center gap-2 rounded-2xl border-[1.5px] border-dashed border-borda bg-ivory text-ink transition-[background-color,scale] duration-300 ease-mola active:scale-[0.985] active:bg-well"
          >
            {processandoFotos ? (
              <LoaderCircle className="size-7 animate-spin text-ink-2" aria-hidden />
            ) : (
              <Camera className="size-7" strokeWidth={1.75} aria-hidden />
            )}
            <span className="font-serif text-[19px] font-medium">Fotografar a nota</span>
            <span className="text-[13px] text-ink-2">Até {MAX_FOTOS} fotos para nota longa</span>
          </button>
        ) : (
          <>
            <div className="mb-3 flex min-h-7 items-center justify-between gap-3">
              <h2 className="font-serif text-[19px] font-medium tracking-[-0.01em]">Fotos da nota</h2>
              {infoLeitura ? (
                <span className="pop inline-flex h-7 items-center gap-1.5 rounded-full bg-ok-soft px-2.5 text-[13px] font-semibold text-ok">
                  <CheckDesenhado className="size-3.5" />
                  {infoLeitura.split(".")[0]}
                </span>
              ) : (
                <span className="text-[13px] text-ink-2">
                  {fotos.length} de {MAX_FOTOS}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2.5">
              {previews.map((src, i) => (
                <div key={src} className="pop relative h-24 w-[72px] shrink-0 overflow-hidden rounded-xl border border-line bg-well">
                  <button
                    type="button"
                    onClick={(e) => {
                      vibrar("leve");
                      setFotoAberta({ indice: i, origem: e.currentTarget.getBoundingClientRect() });
                    }}
                    aria-label={`Ver a foto ${i + 1}`}
                    className="block size-full transition-[scale] duration-300 ease-mola active:scale-95"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={src} alt="" className="size-full object-cover" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setFotos((f) => f.filter((_, j) => j !== i))}
                    className="absolute top-0 right-0 flex size-11 items-start justify-end p-1"
                    aria-label={`Remover foto ${i + 1}`}
                  >
                    <span className="flex size-6 items-center justify-center rounded-full bg-ink/70 text-white">
                      <X className="size-3.5" strokeWidth={2.5} />
                    </span>
                  </button>
                </div>
              ))}
              {fotos.length < MAX_FOTOS && (
                <button
                  type="button"
                  onClick={() => inputFoto.current?.click()}
                  disabled={processandoFotos}
                  className="flex h-24 w-[72px] shrink-0 items-center justify-center rounded-xl border-[1.5px] border-dashed border-borda bg-ivory text-ink-2 transition-[background-color,scale] duration-300 ease-mola active:scale-95 active:bg-well"
                  aria-label="Adicionar outra foto"
                >
                  {processandoFotos ? <LoaderCircle className="size-5 animate-spin" /> : <Plus className="size-5" />}
                </button>
              )}
              {!semItens && (
                <Botao variante="texto" tamanho="p" className="ml-auto" onClick={lerComIA}>
                  <Faisca className="size-4" />
                  Ler de novo
                </Botao>
              )}
            </div>
            {semItens && <p className="mt-3 text-[13px] text-ink-2">Toque em Ler com IA, embaixo, ou adicione os itens à mão.</p>}
          </>
        )}
        <input ref={inputFoto} type="file" accept="image/*" multiple className="hidden" onChange={(e) => adicionarFotos(e.target.files)} />

        {erro && (
          <p role="alert" className="surgir mt-3 flex items-start gap-2 rounded-xl bg-danger-soft p-3 text-[14px] text-danger">
            <CircleAlert className="mt-px size-4 shrink-0" aria-hidden />
            {erro}
          </p>
        )}
      </Cartao>

      {avisos.length > 0 && !lendo && (
        <section className="surgir-mola rounded-[20px] bg-warn-soft p-4 text-warn">
          <h2 className="mb-1.5 flex items-center gap-2 text-[15px] font-semibold">
            <TriangleAlert className="size-4" aria-hidden />
            Confira antes de enviar
          </h2>
          <ul className="flex flex-col gap-1 pl-6 text-[14px] leading-snug">
            {avisos.map((a, i) => (
              <li key={i} className="list-disc">
                {a}
              </li>
            ))}
          </ul>
          <Botao className="mt-3 text-ink" onClick={() => adicionarItem(CATEGORIA_OUTROS)}>
            <Plus className="size-4" aria-hidden />
            Adicionar item à mão
          </Botao>
        </section>
      )}

      <NotaDividida
        key={leituras}
        resultado={resultado}
        categorias={config.categorias}
        totalNotaCentavos={compra.totalNotaCentavos}
        confirmouDivergencia={confirmouDivergencia}
        aoConfirmar={setConfirmouDivergencia}
        lendo={lendo}
      />

      {/* Obra, loja e data */}
      <Cartao className="flex flex-col gap-3">
        <div className="flex min-w-0 flex-col gap-1.5">
          <Rotulo texto="Obra" obrigatorio>
            <input
              list="obras"
              value={compra.obra}
              onChange={(e) => alterar({ obra: e.target.value })}
              placeholder="Para qual obra é esta compra?"
              autoCapitalize="words"
              aria-invalid={faltaObra && !semItens}
              className={cx(campo, faltaObra && !semItens && "border-warn")}
            />
          </Rotulo>
          <datalist id="obras">
            {config.obrasRecentes.map((o) => (
              <option key={o} value={o} />
            ))}
          </datalist>
          {obrasSugeridas.length > 0 && (
            <div className="-mx-4 mt-1 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {obrasSugeridas.map((o) => {
                const escolhida = compra.obra.trim() === o;
                return (
                  <button
                    key={o}
                    type="button"
                    onClick={() => {
                      vibrar("leve");
                      alterar({ obra: escolhida ? "" : o });
                    }}
                    aria-pressed={escolhida}
                    className={cx(
                      "min-h-10 shrink-0 rounded-full px-3.5 text-[15px] transition-[background-color,color,scale] duration-300 ease-mola active:scale-95",
                      escolhida ? "bg-ink text-ivory" : "bg-well text-ink",
                    )}
                  >
                    {o}
                  </button>
                );
              })}
            </div>
          )}
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2.5">
          <Rotulo texto="Loja">
            <input list="lojas" value={compra.loja} onChange={(e) => alterar({ loja: e.target.value })} placeholder="Ex.: Loja Exemplo" className={campo} />
            <datalist id="lojas">
              {config.lojasRecentes.map((o) => (
                <option key={o} value={o} />
              ))}
            </datalist>
          </Rotulo>
          <Rotulo texto="Data">
            <input type="date" value={compra.data} onChange={(e) => alterar({ data: e.target.value })} className={campo} />
          </Rotulo>
        </div>
      </Cartao>

      {/* Pagamento */}
      <Cartao className="flex flex-col gap-3">
        <div>
          <h2 className="font-serif text-[19px] font-medium tracking-[-0.01em]">
            Pagamento<span className="text-clay"> *</span>
          </h2>
          <p className="text-[13px] text-ink-2">Vai na mensagem, para a equipe saber se há reembolso.</p>
        </div>
        <div className="flex flex-col gap-1.5">
          <span className="text-[13px] font-medium text-ink-2">Forma</span>
          <Segmentado
            rotulo="Forma de pagamento"
            opcoes={(Object.keys(NOMES_FORMA) as FormaPagamento[]).map((f) => ({ valor: f, nome: NOMES_FORMA[f] }))}
            valor={compra.pagamento.forma}
            aoMudar={(forma) => {
              vibrar("leve");
              alterar({ pagamento: { ...compra.pagamento, forma } });
            }}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <span className="text-[13px] font-medium text-ink-2">Quem pagou</span>
          <Segmentado
            rotulo="Quem pagou"
            opcoes={[
              { valor: "empresa" as QuemPagou, nome: "A empresa" },
              { valor: "reembolso" as QuemPagou, nome: "Eu · reembolso" },
            ]}
            valor={compra.pagamento.quem}
            aoMudar={(quem) => {
              vibrar("leve");
              alterar({ pagamento: { ...compra.pagamento, quem } });
            }}
          />
        </div>
        {compra.pagamento.quem === "reembolso" && (
          <p className="surgir flex items-center gap-2 rounded-xl bg-ivory px-3 py-2.5 text-[14px] text-ink">
            <Wallet className="size-4 shrink-0 text-ink-2" aria-hidden />
            <span>
              A mensagem vai pedir o reembolso de <b className="font-semibold whitespace-nowrap tabular-nums">{formatarReais(resultado.totalCentavos)}</b>.
            </span>
          </p>
        )}
      </Cartao>

      {/* Itens por categoria */}
      {!semItens && (
        <div className="px-1 pt-2">
          <h2 className="font-serif text-[19px] font-medium tracking-[-0.01em]">Itens da nota</h2>
          <p className="text-[13px] text-ink-2">Arraste um item: para a esquerda apaga, para a direita muda a categoria. Toque para editar.</p>
        </div>
      )}
      {resultado.grupos.map((g) => (
        <section
          key={g.categoria}
          data-vt
          style={{ ...nomeVT("gr", g.categoria), ...(cascata ? atraso(g.linhas[0].item.id) : {}) }}
          className={cx("rounded-[20px] border border-line bg-paper px-3 pt-4 pb-2", (cascata || lendo) && "surgir-mola")}
        >
          <div className="flex items-baseline justify-between gap-3 px-1 pb-1">
            <h2 className="flex min-w-0 items-center gap-2 font-serif text-[19px] leading-tight font-medium">
              <Ponto cor={corCategoria(g.categoria, config.categorias)} className="translate-y-[-1px]" />
              <span className="truncate">{g.categoria}</span>
            </h2>
            <span className="shrink-0 text-[16px] font-semibold tabular-nums">{formatarReais(g.totalCentavos)}</span>
          </div>
          <ul>{g.linhas.map(linhaItem)}</ul>
          {!lendo && (
            <Botao variante="texto" tamanho="p" onClick={() => adicionarItem(g.categoria)}>
              <Plus className="size-4" aria-hidden />
              Item em {g.categoria}
            </Botao>
          )}
        </section>
      ))}

      {!lendo && (
        <button
          type="button"
          onClick={() => adicionarItem(CATEGORIA_OUTROS)}
          className="flex min-h-13 items-center justify-center gap-2 rounded-[20px] border-[1.5px] border-dashed border-borda text-[15px] font-semibold text-ink-2 transition-[background-color,scale] duration-300 ease-mola active:scale-[0.985] active:bg-well"
        >
          <Plus className="size-4" aria-hidden />
          {semItens ? "Adicionar os itens à mão" : "Adicionar item"}
        </button>
      )}

      {/* Desconto e conferência */}
      {(!semItens || compra.descontoGeralCentavos > 0 || compra.totalNotaCentavos !== null) && !lendo && (
        <Cartao className="surgir-mola">
          <Titulo>Desconto e conferência</Titulo>
          <div className="grid grid-cols-2 gap-2.5">
            <Rotulo texto="Desconto geral">
              <CampoNumero
                tipo="dinheiro"
                valor={compra.descontoGeralCentavos || null}
                aoMudar={(v) => alterar({ descontoGeralCentavos: v ?? 0 })}
                placeholder="0,00"
              />
            </Rotulo>
            <Rotulo texto="Total da nota">
              <CampoNumero tipo="dinheiro" valor={compra.totalNotaCentavos} aoMudar={(v) => alterar({ totalNotaCentavos: v })} placeholder="0,00" />
            </Rotulo>
          </div>
          <p className="mt-2.5 text-[13px] leading-snug text-ink-2">
            O desconto geral é dividido só entre os itens que recebem desconto.
            {resultado.descontoTotalCentavos > 0 && ` Descontos aplicados: ${formatarReais(resultado.descontoTotalCentavos)}.`}
          </p>
        </Cartao>
      )}

      {/* Mensagem */}
      {!semItens && !lendo && (
        <Cartao className="surgir-mola">
          <Titulo
            extra={
              <Botao tamanho="p" onClick={copiarTexto}>
                <Copy className="size-4" aria-hidden />
                Copiar
              </Botao>
            }
          >
            Mensagem
          </Titulo>
          <p className="-mt-2 mb-3 text-[13px] text-ink-2">Assim ela chega no grupo.</p>
          <div className="rounded-2xl bg-ivory p-3">
            <div
              key={enviado ? "enviada" : "rascunho"}
              className={cx(
                "max-w-[94%] rounded-2xl rounded-bl-md bg-zap p-1.5 text-[15px] leading-[1.45] break-words shadow-[0_1px_0.5px_rgba(0,0,0,0.13)] select-text",
                enviado && "pop",
              )}
            >
              {previews[0] && config.modoEnvio === "foto-e-texto" && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={previews[0]} alt="" className="mb-1 block max-h-44 w-full rounded-xl object-cover object-top" />
              )}
              <div className="px-2.5 py-1">
                <TextoZap texto={mensagem} />
              </div>
              {enviado && (
                <div className="flex items-center justify-end gap-1 px-2 text-[11px] text-[#667781]">
                  enviada
                  <span className="tiques relative inline-flex h-3 w-[18px]" aria-hidden>
                    <svg viewBox="0 0 16 12" className="absolute left-0 h-3 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
                      <path d="M1.5 6.5 5 10l8-8.5" />
                    </svg>
                    <svg viewBox="0 0 16 12" className="absolute left-1 h-3 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
                      <path d="M1.5 6.5 5 10l8-8.5" />
                    </svg>
                  </span>
                </div>
              )}
            </div>
          </div>
          {copiaFalhou && (
            <textarea
              readOnly
              value={mensagem}
              rows={6}
              aria-label="Texto da mensagem para copiar"
              onFocus={(e) => e.target.select()}
              className={cx(campo, "mt-3 resize-none font-mono text-[16px] leading-snug")}
            />
          )}
          <button
            type="button"
            onClick={() => setOpcoesMsg((v) => !v)}
            aria-expanded={opcoesMsg}
            className="mt-2 -mb-1 flex min-h-11 w-full items-center justify-between text-[15px] font-medium text-ink-2"
          >
            Opções da mensagem
            <ChevronDown className={cx("size-4 transition-transform duration-[450ms] ease-mola", opcoesMsg && "rotate-180")} aria-hidden />
          </button>
          <div className="sanfona" data-aberta={opcoesMsg} inert={!opcoesMsg}>
            <div>
              <div className="flex flex-col gap-3 pt-2">
                <Interruptor ligado={compra.mostrarItens} aoMudar={(v) => alterar({ mostrarItens: v })} rotulo="Mostrar itens na mensagem" />
                <Rotulo texto="Observação">
                  <textarea
                    value={compra.obs}
                    onChange={(e) => alterar({ obs: e.target.value })}
                    rows={2}
                    placeholder="Opcional. Ex.: retirar na loja amanhã"
                    className={cx(campo, "resize-none")}
                  />
                </Rotulo>
              </div>
            </div>
          </div>
        </Cartao>
      )}

      {/* Descartar: lixeira no topo da tela, ao lado do nome do app. */}
      {ativa &&
        cantoTopo &&
        temDados &&
        !lendo &&
        createPortal(
          <button
            type="button"
            onClick={() => novaCompra(true)}
            aria-label="Descartar esta compra"
            className="pop flex size-11 items-center justify-center rounded-full text-ink-2 transition-[background-color,color,scale] duration-300 ease-mola active:scale-90 active:bg-danger-soft active:text-danger"
          >
            <Trash2 className="size-5" />
          </button>,
          cantoTopo,
        )}

      {/* Depois de enviar: confirmação com Nova compra / Fechar */}
      <Folha aberta={posEnvio} aoFechar={fecharPosEnvio} titulo="Enviado ao grupo">
        <div className="mb-3.5 flex items-center gap-3">
          <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-ok-soft text-ok">
            {posEnvio && <CheckDesenhado className="size-[26px]" />}
          </span>
          <div className="min-w-0">
            <p className="font-serif text-[23px] leading-tight font-medium tracking-[-0.01em]">Enviado ao grupo</p>
            <p className="text-[14px] text-ink-2">O texto também foi copiado.</p>
          </div>
        </div>
        <dl className="rounded-[14px] bg-ivory px-3 text-[15px]">
          <div className="flex min-h-11 items-center justify-between gap-3">
            <dt className="text-ink-2">Obra</dt>
            <dd className="truncate text-right font-semibold">{compra.obra.trim() || "—"}</dd>
          </div>
          <div className="flex min-h-11 items-center justify-between gap-3 border-t border-line-soft">
            <dt className="text-ink-2">Total</dt>
            <dd className="font-semibold tabular-nums">{formatarReais(resultado.totalCentavos)}</dd>
          </div>
          <div className="flex min-h-11 items-center justify-between gap-3 border-t border-line-soft">
            <dt className="text-ink-2">Pagamento</dt>
            <dd className="flex items-center gap-1.5 font-semibold">
              {compra.pagamento.quem === "reembolso" && (
                <span className="rounded-full bg-ink px-2 py-0.5 text-[11.5px] text-ivory">Reembolso</span>
              )}
              {compra.pagamento.forma ? NOMES_FORMA[compra.pagamento.forma] : ""}
              {compra.pagamento.quem === "empresa" && " da empresa"}
            </dd>
          </div>
        </dl>
        <div className="mt-3.5 flex flex-col gap-2">
          <Botao
            variante="tinta"
            tamanho="g"
            className="w-full"
            onClick={() => {
              setPosEnvio(false);
              novaCompra(false);
            }}
          >
            <Plus className="size-5" aria-hidden />
            Nova compra
          </Botao>
          <Botao tamanho="g" className="w-full" onClick={fecharPosEnvio}>
            Fechar
          </Botao>
        </div>
      </Folha>

      <VisualizadorFotos urls={previews} indice={fotoAberta?.indice ?? null} origem={fotoAberta?.origem ?? null} aoFechar={() => setFotoAberta(null)} />

      {/* Desfazer depois de apagar um item */}
      <div
        aria-live="polite"
        className={cx(
          "fixed inset-x-4 bottom-[calc(max(0.75rem,env(safe-area-inset-bottom))+84px)] z-30 mx-auto flex min-h-[50px] max-w-[calc(36rem-2rem)] items-center justify-between rounded-[14px] bg-ink pr-1.5 pl-4 text-[14px] text-ivory transition-[translate,opacity] duration-[480ms] ease-mola",
          apagado ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-6 opacity-0",
        )}
      >
        <span>Item apagado</span>
        <button type="button" onClick={desfazer} className="min-h-11 rounded-full px-3 font-semibold text-[#efb79c] active:bg-white/10">
          Desfazer
        </button>
      </div>

      {/* Escolha de categoria (arrastar para a direita) */}
      <Folha aberta={!!itemEscolhendo} aoFechar={fecharFolha} titulo="Categoria do item">
        {itemEscolhendo && (
          <>
            <div className="px-1 pb-2.5">
              <p className="font-serif text-[19px] font-medium">Categoria</p>
              <p className="truncate text-[14px] text-ink-2">{itemEscolhendo.descricao || "Sem descrição"}</p>
            </div>
            <ul>
              {opcoesCategoria(itemEscolhendo.categoria).map((c) => {
                const atual = c === itemEscolhendo.categoria;
                return (
                  <li key={c}>
                    <button
                      type="button"
                      onClick={() => mudarCategoria(itemEscolhendo.id, c)}
                      className={cx(
                        "flex min-h-[50px] w-full items-center gap-3 rounded-[14px] px-3 text-left text-[16px] transition-colors active:bg-well",
                        atual && "bg-ivory font-semibold",
                      )}
                    >
                      <Ponto cor={corCategoria(c, config.categorias)} className="size-3" />
                      {c}
                      {atual && <Check className="ml-auto size-[18px]" strokeWidth={2.5} aria-hidden />}
                    </button>
                  </li>
                );
              })}
            </ul>
            <div className="mt-1.5 border-t border-line-soft px-3 pt-1.5">
              <Interruptor
                ligado={itemEscolhendo.elegivelDescontoGeral}
                aoMudar={(v) => alterarItem(itemEscolhendo.id, { elegivelDescontoGeral: v })}
                rotulo="Recebe o desconto geral"
                descricao={linhaEscolhendo && linhaEscolhendo.rateioGeral > 0 ? `Parte dele aqui: ${formatarReais(linhaEscolhendo.rateioGeral)}` : undefined}
              />
            </div>
          </>
        )}
      </Folha>

      {/* Barra de envio */}
      <div className="barra-envio fixed inset-x-0 bottom-0 z-20 border-t border-line bg-ivory/92 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-md">
        <div className="mx-auto flex max-w-xl flex-col gap-2">
          {lendo ? (
            <div key="lendo" className="surgir flex items-center gap-2.5">
              <span
                role="status"
                className="brilho relative inline-flex min-h-14 flex-1 items-center justify-center gap-2.5 overflow-hidden rounded-full bg-clay-soft px-4 text-[16px] font-semibold text-clay-press tabular-nums"
              >
                <LoaderCircle className="size-5 animate-spin" aria-hidden />
                Lendo a nota… {segundos}s
              </span>
              <Botao tamanho="g" onClick={() => abortar.current?.abort()}>
                Cancelar
              </Botao>
            </div>
          ) : enviado ? (
            <div key="enviado" className="surgir-mola flex flex-col gap-2">
              <div className="text-center">
                <p className="flex items-center justify-center gap-1.5 text-[15px] font-semibold text-ok">
                  <CheckDesenhado className="size-[18px] shrink-0" />
                  Enviado
                </p>
                {aviso && <p className="mt-0.5 text-[13px] text-ink-2">{aviso}</p>}
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <Botao variante="contorno" tamanho="g" onClick={enviar}>
                  Enviar de novo
                </Botao>
                <Botao variante="tinta" tamanho="g" onClick={() => novaCompra(false)}>
                  <Plus className="size-5" aria-hidden />
                  Nova compra
                </Botao>
              </div>
            </div>
          ) : (
            <>
              {aviso && <p className="surgir text-center text-[13px] text-ink-2">{aviso}</p>}
              <Botao variante={acao.variante} tamanho="g" onClick={acao.aoTocar} disabled={acao.desativado} className="w-full">
                <span key={acao.rotulo} className="rotulo-entra inline-flex items-center gap-2">
                  {acao.icone}
                  {acao.rotulo}
                </span>
              </Botao>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
