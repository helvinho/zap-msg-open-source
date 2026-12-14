import { NextResponse } from "next/server";
import { COOKIE_SESSAO, DURACAO_SESSAO_S, criarToken, senhaCorreta } from "@/lib/auth";

export async function POST(req: Request) {
  if (!process.env.APP_PASSWORD || !process.env.AUTH_SECRET) {
    return NextResponse.json({ erro: "Servidor sem APP_PASSWORD/AUTH_SECRET configurados." }, { status: 500 });
  }
  let senha = "";
  try {
    const corpo = (await req.json()) as { senha?: unknown };
    if (typeof corpo.senha === "string") senha = corpo.senha.slice(0, 200);
  } catch {
    // corpo inválido → senha vazia
  }

  if (!(await senhaCorreta(senha))) {
    // Atraso pequeno para desestimular tentativa e erro.
    await new Promise((r) => setTimeout(r, 800));
    return NextResponse.json({ erro: "Senha incorreta." }, { status: 401 });
  }

  const res = NextResponse.json({ ok: true });
  res.cookies.set(COOKIE_SESSAO, await criarToken(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: DURACAO_SESSAO_S,
  });
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(COOKIE_SESSAO);
  return res;
}
