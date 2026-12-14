"use client";

import { CircleAlert, LoaderCircle } from "lucide-react";
import { useState } from "react";
import { Botao, campo, MarcaNota } from "@/components/ui";

export default function LoginPage() {
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function entrar(e: React.FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setErro("");
    try {
      const r = await fetch("/api/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ senha }),
      });
      if (r.ok) {
        window.location.replace("/");
        return;
      }
      const j = (await r.json().catch(() => ({}))) as { erro?: string };
      setErro(j.erro ?? "Não foi possível entrar.");
    } catch {
      setErro("Sem conexão. Tente de novo.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-6 pb-16">
      <div className="mb-8 text-center">
        <MarcaNota className="mx-auto mb-6 w-24" />
        <h1 className="font-serif text-[34px] leading-tight font-medium tracking-[-0.02em]">Zap Msg</h1>
        <p className="mt-1 text-[15px] text-ink-2">Notas de compra direto para o grupo</p>
      </div>
      <form onSubmit={entrar} className="flex flex-col gap-3 rounded-[20px] border border-line bg-paper p-4">
        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] font-medium text-ink-2">Senha</span>
          <input
            type="password"
            autoComplete="current-password"
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
            className={campo}
            autoFocus
          />
        </label>
        {erro && (
          <p role="alert" className="flex items-center gap-2 text-[14px] text-danger">
            <CircleAlert className="size-4 shrink-0" aria-hidden />
            {erro}
          </p>
        )}
        <Botao type="submit" variante="tinta" tamanho="g" disabled={enviando || !senha} className="w-full">
          {enviando && <LoaderCircle className="size-5 animate-spin" aria-hidden />}
          {enviando ? "Entrando…" : "Entrar"}
        </Botao>
      </form>
    </main>
  );
}
