"use client";

import { ArrowDown, ArrowUp, Download, LogOut, Pencil, Plus, Upload, X } from "lucide-react";
import { useRef, useState } from "react";
import { Botao, Cartao, campo, cx, IconeBotao, Ponto, Titulo } from "./ui";
import { arquivoBackup, lerBackup, normalizarConfig } from "@/lib/armazenamento";
import { corCategoria } from "@/lib/cores";
import { vibrar } from "@/lib/haptico";
import { CATEGORIA_OUTROS, type Config } from "@/lib/tipos";

type Props = {
  config: Config;
  atualizarConfig: (fn: (c: Config) => Config) => void;
};

function Explicacao({ children }: { children: React.ReactNode }) {
  return <p className="-mt-1.5 mb-3 text-[14px] leading-snug text-ink-2">{children}</p>;
}

export function TelaAjustes({ config, atualizarConfig }: Props) {
  const [novaCategoria, setNovaCategoria] = useState("");
  const [novaInstrucao, setNovaInstrucao] = useState("");
  const [msg, setMsg] = useState("");
  const [editando, setEditando] = useState<number | null>(null);
  const [nome, setNome] = useState("");
  const [erroNome, setErroNome] = useState("");
  const inputBackup = useRef<HTMLInputElement>(null);

  const editaveis = config.categorias.filter((c) => c !== CATEGORIA_OUTROS);

  function salvarCategorias(lista: string[]) {
    atualizarConfig((c) => normalizarConfig({ ...c, categorias: lista }));
  }

  /** Lista com o nome digitado aplicado à categoria em edição, ou null se o nome for inválido. */
  function listaComNome(): string[] | null {
    if (editando === null) return editaveis;
    const v = nome.trim();
    const atual = editaveis[editando];
    if (!v) {
      setErroNome("Digite um nome.");
      return null;
    }
    const repetido = v.toLowerCase() === CATEGORIA_OUTROS.toLowerCase() ||
      editaveis.some((x, j) => j !== editando && x.toLowerCase() === v.toLowerCase());
    if (repetido && v !== atual) {
      setErroNome("Já existe uma categoria com esse nome.");
      return null;
    }
    return editaveis.map((x, j) => (j === editando ? v : x));
  }

  function abrirEditor(i: number) {
    if (editando !== null) {
      const lista = listaComNome();
      if (!lista) return;
      salvarCategorias(lista);
    }
    setEditando(i);
    setNome(editaveis[i]);
    setErroNome("");
  }

  function fecharEditor() {
    const lista = listaComNome();
    if (!lista) return;
    salvarCategorias(lista);
    setEditando(null);
  }

  function moverEditando(delta: number) {
    if (editando === null) return;
    const lista = listaComNome();
    if (!lista) return;
    const j = editando + delta;
    if (j < 0 || j >= lista.length) return;
    [lista[editando], lista[j]] = [lista[j], lista[editando]];
    salvarCategorias(lista);
    setEditando(j);
  }

  function salvarInstrucoes(lista: string[]) {
    atualizarConfig((c) => ({ ...c, instrucoes: lista }));
  }

  async function exportar() {
    const arq = arquivoBackup(config);
    try {
      if (navigator.canShare?.({ files: [arq] })) {
        await navigator.share({ files: [arq] });
        setMsg("Backup exportado. Guarde o arquivo em Arquivos ou no seu e-mail.");
        return;
      }
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
    }
    const url = URL.createObjectURL(arq);
    const a = document.createElement("a");
    a.href = url;
    a.download = arq.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    setMsg("Backup baixado.");
  }

  async function importar(arquivos: FileList | null) {
    const arq = arquivos?.[0];
    if (!arq) return;
    try {
      const nova = lerBackup(await arq.text());
      if (!window.confirm("Trocar categorias, instruções, obras, lojas e histórico pelos deste backup?")) return;
      atualizarConfig(() => nova);
      setMsg("Backup importado.");
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Arquivo inválido.");
    } finally {
      if (inputBackup.current) inputBackup.current.value = "";
    }
  }

  async function sair() {
    if (!window.confirm("Sair? Você vai precisar digitar a senha de novo.")) return;
    await fetch("/api/login", { method: "DELETE" });
    window.location.replace("/login");
  }

  return (
    <div className="flex flex-col gap-3 pb-10">
      <Cartao className="surgir-mola" style={{ ["--atraso" as string]: "0ms" }}>
        <Titulo>Instruções para a IA</Titulo>
        <Explicacao>Regras que a IA segue em toda leitura. Escreva como falaria com uma pessoa.</Explicacao>
        <ul className="flex flex-col gap-2">
          {config.instrucoes.map((t, i) => (
            <li key={i} className="flex items-start gap-1">
              <textarea
                value={t}
                rows={2}
                aria-label={`Instrução ${i + 1}`}
                onChange={(e) => salvarInstrucoes(config.instrucoes.map((x, j) => (j === i ? e.target.value : x)))}
                onBlur={() => salvarInstrucoes(config.instrucoes.filter((x) => x.trim()))}
                className={cx(campo, "resize-none leading-snug")}
              />
              <IconeBotao
                onClick={() => salvarInstrucoes(config.instrucoes.filter((_, j) => j !== i))}
                aria-label="Remover instrução"
                className="text-ink-3"
              >
                <X className="size-5" />
              </IconeBotao>
            </li>
          ))}
        </ul>
        <form
          className="mt-2 flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!novaInstrucao.trim()) return;
            salvarInstrucoes([...config.instrucoes, novaInstrucao.trim()]);
            setNovaInstrucao("");
          }}
        >
          <textarea
            value={novaInstrucao}
            rows={2}
            onChange={(e) => setNovaInstrucao(e.target.value)}
            aria-label="Nova instrução"
            placeholder="Ex.: Na loja X, tubo e conexão entram em Conexões hidráulicas."
            className={cx(campo, "resize-none leading-snug")}
          />
          <Botao type="submit" variante="suave" className="self-end" disabled={!novaInstrucao.trim()}>
            <Plus className="size-4" aria-hidden />
            Adicionar instrução
          </Botao>
        </form>
      </Cartao>

      <Cartao className="surgir-mola" style={{ ["--atraso" as string]: "45ms" }}>
        <Titulo>Categorias</Titulo>
        <Explicacao>
          Use os nomes do seu controle de despesas. A IA classifica os itens que não reconhecer em {CATEGORIA_OUTROS}.
        </Explicacao>
        <ul className="flex flex-col">
          {editaveis.map((c, i) => {
            const cor = corCategoria(c, config.categorias);
            if (editando !== i) {
              return (
                <li key={`cat-${c}`} className="border-t border-line-soft first:border-t-0">
                  <button
                    type="button"
                    onClick={() => abrirEditor(i)}
                    className="flex min-h-12 w-full items-center gap-3 py-2 text-left"
                    aria-label={`Editar a categoria ${c}`}
                  >
                    <Ponto cor={cor} />
                    <span className="min-w-0 flex-1 text-[16px] leading-snug">{c}</span>
                    <Pencil className="size-4 shrink-0 text-ink-3" aria-hidden />
                  </button>
                </li>
              );
            }
            return (
              // Chave fixa: o editor não é recriado ao renomear ou mover, então o toque não se perde.
              <li key="editor" className="border-t border-line-soft first:border-t-0">
                <div className="surgir my-2 flex flex-col gap-3 rounded-2xl bg-ivory p-3">
                  <div className="flex items-center gap-3">
                    <Ponto cor={cor} />
                    <input
                      value={nome}
                      onChange={(e) => {
                        setNome(e.target.value);
                        setErroNome("");
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          fecharEditor();
                        }
                      }}
                      aria-label="Nome da categoria"
                      aria-invalid={!!erroNome}
                      enterKeyHint="done"
                      className={campo}
                    />
                  </div>
                  {erroNome && <p className="text-[14px] text-danger">{erroNome}</p>}
                  <div className="grid grid-cols-2 gap-2">
                    <Botao tamanho="p" disabled={i === 0} onClick={() => moverEditando(-1)}>
                      <ArrowUp className="size-4" aria-hidden />
                      Subir
                    </Botao>
                    <Botao tamanho="p" disabled={i === editaveis.length - 1} onClick={() => moverEditando(1)}>
                      <ArrowDown className="size-4" aria-hidden />
                      Descer
                    </Botao>
                  </div>
                  <div className="mt-1 flex items-center justify-between">
                    <Botao
                      variante="perigo"
                      tamanho="p"
                      className="-ml-2"
                      onClick={() => {
                        if (window.confirm(`Remover a categoria "${c}"?`)) {
                          salvarCategorias(editaveis.filter((_, j) => j !== i));
                          setEditando(null);
                        }
                      }}
                    >
                      Remover categoria
                    </Botao>
                    <Botao variante="tinta" tamanho="p" className="px-5" onClick={fecharEditor}>
                      Pronto
                    </Botao>
                  </div>
                </div>
              </li>
            );
          })}
          <li className="flex min-h-12 items-center gap-3 border-t border-line-soft py-2">
            <Ponto cor={corCategoria(CATEGORIA_OUTROS, config.categorias)} />
            <span className="flex-1 text-ink-2">{CATEGORIA_OUTROS}</span>
            <span className="text-[13px] text-ink-3">fixa</span>
          </li>
        </ul>
        <form
          className="mt-2 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!novaCategoria.trim()) return;
            salvarCategorias([...editaveis, novaCategoria.trim()]);
            setNovaCategoria("");
          }}
        >
          <input value={novaCategoria} onChange={(e) => setNovaCategoria(e.target.value)} placeholder="Nova categoria" aria-label="Nova categoria" className={campo} />
          <Botao type="submit" variante="suave" disabled={!novaCategoria.trim()}>
            Adicionar
          </Botao>
        </form>
      </Cartao>

      <Cartao className="surgir-mola" style={{ ["--atraso" as string]: "90ms" }}>
        <Titulo>Envio no WhatsApp</Titulo>
        <Explicacao>O texto também é copiado. Se ele chegar separado da foto, use a segunda opção.</Explicacao>
        <div className="flex flex-col gap-2">
          {(
            [
              ["foto-e-texto", "Foto com o texto", "O texto vai como legenda da foto."],
              ["so-foto", "Só a foto", "Você cola o texto, já copiado, na legenda."],
            ] as const
          ).map(([valor, titulo, desc]) => {
            const marcado = config.modoEnvio === valor;
            return (
              <label
                key={valor}
                className={cx(
                  "flex cursor-pointer items-center gap-3 rounded-2xl border px-4 py-3 transition-[background-color,border-color,scale] duration-300 ease-mola active:scale-[0.985]",
                  marcado ? "border-ink bg-white" : "border-borda bg-paper",
                )}
              >
                <input
                  type="radio"
                  name="modoEnvio"
                  checked={marcado}
                  onChange={() => {
                    vibrar("leve");
                    atualizarConfig((c) => ({ ...c, modoEnvio: valor }));
                  }}
                  className="size-5 accent-ink"
                />
                <span>
                  <span className="block text-[15px] font-semibold">{titulo}</span>
                  <span className="block text-[13px] text-ink-2">{desc}</span>
                </span>
              </label>
            );
          })}
        </div>
      </Cartao>

      <Cartao className="surgir-mola" style={{ ["--atraso" as string]: "135ms" }}>
        <Titulo>Obras e lojas lembradas</Titulo>
        <Explicacao>Aparecem como sugestão quando você digita. Toque em uma para esquecer.</Explicacao>
        {(
          [
            ["obrasRecentes", "Obras", "Nenhuma obra ainda."],
            ["lojasRecentes", "Lojas", "Nenhuma loja ainda."],
          ] as const
        ).map(([chave, nome, vazio]) => (
          <div key={chave} className="mt-1 mb-3 last:mb-0">
            <p className="mb-2 text-[13px] font-medium text-ink-2">{nome}</p>
            <div className="flex flex-wrap gap-2">
              {config[chave].length === 0 && <span className="text-[14px] text-ink-3">{vazio}</span>}
              {config[chave].map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => atualizarConfig((c) => ({ ...c, [chave]: c[chave].filter((x) => x !== v) }))}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-well px-4 text-[15px] active:bg-line"
                  aria-label={`Esquecer ${v}`}
                >
                  {v}
                  <X className="size-3.5 text-ink-3" aria-hidden />
                </button>
              ))}
            </div>
          </div>
        ))}
      </Cartao>

      <Cartao className="surgir-mola" style={{ ["--atraso" as string]: "180ms" }}>
        <Titulo>Backup</Titulo>
        <Explicacao>O backup inclui ajustes e histórico, sem fotos. Guarde o arquivo em local seguro.</Explicacao>
        <div className="grid grid-cols-2 gap-2.5">
          <Botao onClick={exportar}>
            <Download className="size-4" aria-hidden />
            Exportar
          </Botao>
          <Botao onClick={() => inputBackup.current?.click()}>
            <Upload className="size-4" aria-hidden />
            Importar
          </Botao>
          <input ref={inputBackup} type="file" accept="application/json,.json" className="hidden" onChange={(e) => importar(e.target.files)} />
        </div>
        {msg && <p className="mt-3 text-[14px] text-ink-2">{msg}</p>}
      </Cartao>

      <div className="mt-6 flex justify-center">
        <Botao variante="perigo" tamanho="p" onClick={sair}>
          <LogOut className="size-4" aria-hidden />
          Sair
        </Botao>
      </div>
    </div>
  );
}
