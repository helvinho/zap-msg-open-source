import { NextResponse, type NextRequest } from "next/server";
import { COOKIE_SESSAO, tokenValido } from "@/lib/auth";

/** Bloqueia tudo sem o cookie de acesso, exceto login, manifest e ícones. */
export async function proxy(req: NextRequest) {
  if (await tokenValido(req.cookies.get(COOKIE_SESSAO)?.value)) return NextResponse.next();

  if (req.nextUrl.pathname.startsWith("/api/")) {
    return NextResponse.json({ erro: "Sessão expirada. Entre de novo com a senha." }, { status: 401 });
  }
  return NextResponse.redirect(new URL("/login", req.url));
}

export const config = {
  matcher: [
    "/((?!login|api/login|manifest.webmanifest|icon|apple-icon|pwa-icon|favicon.ico|_next/static|_next/image).*)",
  ],
};
