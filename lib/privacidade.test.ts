import { inspect } from "node:util";
import { afterEach, expect, it, vi } from "vitest";
import { POST } from "../app/api/ler/route";
import { criarToken } from "./auth";

const sessao = vi.hoisted(() => ({ token: "" }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => ({ value: sessao.token }) }),
}));

afterEach(() => {
  sessao.token = "";
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("não chama a IA sem sessão", async () => {
  const enviar = vi.fn();
  vi.stubGlobal("fetch", enviar);
  const resposta = await POST(new Request("https://localhost/api/ler", { method: "POST" }));
  expect(resposta.status).toBe(401);
  expect(enviar).not.toHaveBeenCalled();
});

it("protege dados da leitura e erros do provedor mesmo com depuração habilitada", async () => {
  const chave = crypto.randomUUID();
  const segredo = crypto.randomUUID();
  vi.stubEnv("AUTH_SECRET", segredo);
  vi.stubEnv("ANTHROPIC_API_KEY", chave);
  vi.stubEnv("ANTHROPIC_LOG", "debug");
  vi.stubEnv("ANTHROPIC_BASE_URL", "https://localhost");
  sessao.token = await criarToken();

  const registros: string[] = [];
  for (const nivel of ["debug", "info", "log", "warn", "error"] as const) {
    vi.spyOn(console, nivel).mockImplementation((...args) => {
      registros.push(inspect(args, { depth: 10 }));
    });
  }
  const detalhe = "detalhe-reservado";
  const enviar = vi.fn(async () =>
    Response.json({ type: "error", error: { type: "invalid_request_error", message: detalhe } }, { status: 400 }),
  );
  vi.stubGlobal("fetch", enviar);

  const loja = "loja-ficticia";
  const regra = "instrucao-ficticia";
  const foto = "conteudo-ficticio";
  const dados = new FormData();
  dados.append("fotos", new File([foto], "teste.png", { type: "image/png" }));
  dados.append("contexto", JSON.stringify({
    categorias: ["Outros"], instrucoes: [regra], lojasConhecidas: [loja], hoje: "2020-01-01",
  }));
  const resposta = await POST(new Request("https://localhost/api/ler", { method: "POST", body: dados }));
  const texto = await resposta.text();

  expect(enviar).toHaveBeenCalledTimes(1);
  expect(resposta.headers.get("cache-control")).toBe("no-store");
  expect(JSON.parse(texto).tipo).toBe("erro");
  const saida = [texto, ...registros].join("\n");
  const privados = [chave, segredo, sessao.token, loja, regra, detalhe, Buffer.from(foto).toString("base64")];
  expect(privados.some((valor) => saida.includes(valor))).toBe(false);
});
