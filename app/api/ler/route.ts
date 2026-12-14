import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { COOKIE_SESSAO, tokenValido } from "@/lib/auth";
import { esquemaSaida, itensCompletos, normalizarItem, normalizarSaida, promptSistema } from "@/lib/leitura";
import { CATEGORIA_OUTROS } from "@/lib/tipos";

export const runtime = "nodejs";
export const maxDuration = 120;

const MAX_FOTOS = 3;
const MAX_BYTES_FOTO = 3_500_000;
const MAX_BYTES_TOTAL = 4_300_000;
const TIPOS_IMAGEM = ["image/jpeg", "image/png", "image/webp", "image/gif"] as const;
type TipoImagem = (typeof TIPOS_IMAGEM)[number];

const MODELO = process.env.ANTHROPIC_MODEL || "claude-opus-5-5";
const ESFORCO = (process.env.ANTHROPIC_EFFORT || "medium") as "low" | "medium" | "high" | "xhigh" | "max";
const VELOCIDADE = (process.env.ANTHROPIC_SPEED || "fast") as "fast" | "standard";

const esquemaContexto = z.object({
  categorias: z.array(z.string().trim().min(1).max(60)).min(1).max(60),
  instrucoes: z.array(z.string().trim().max(1000)).max(50),
  lojasConhecidas: z.array(z.string().trim().max(120)).max(40),
  hoje: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

function erro(mensagem: string, status: number) {
  return NextResponse.json({ erro: mensagem }, { status });
}

export async function POST(req: Request) {
  if (!(await tokenValido((await cookies()).get(COOKIE_SESSAO)?.value))) {
    return erro("Sessão expirada. Entre de novo com a senha.", 401);
  }
  if (!process.env.ANTHROPIC_API_KEY) return erro("Servidor sem ANTHROPIC_API_KEY configurada.", 500);

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return erro("Envio inválido. Tente de novo.", 400);
  }

  let contextoBruto: unknown = null;
  try {
    contextoBruto = JSON.parse(String(form.get("contexto") ?? "null"));
  } catch {
    // tratado abaixo
  }
  const ctx = esquemaContexto.safeParse(contextoBruto);
  if (!ctx.success) return erro("Configurações inválidas enviadas ao servidor.", 400);
  const categorias = Array.from(new Set([...ctx.data.categorias.filter((c) => c !== CATEGORIA_OUTROS), CATEGORIA_OUTROS]));

  const fotos = form.getAll("fotos").filter((f): f is File => f instanceof File);
  if (fotos.length === 0) return erro("Nenhuma foto recebida.", 400);
  if (fotos.length > MAX_FOTOS) return erro(`Máximo de ${MAX_FOTOS} fotos por comprovante.`, 400);
  let total = 0;
  for (const f of fotos) {
    if (!TIPOS_IMAGEM.includes(f.type as TipoImagem)) return erro("Formato de foto não suportado.", 400);
    if (f.size > MAX_BYTES_FOTO) return erro("Foto grande demais.", 413);
    total += f.size;
  }
  if (total > MAX_BYTES_TOTAL) return erro("Fotos grandes demais no total.", 413);

  const imagens: Anthropic.ImageBlockParam[] = await Promise.all(
    fotos.map(async (f) => ({
      type: "image" as const,
      source: {
        type: "base64" as const,
        media_type: f.type as TipoImagem,
        data: Buffer.from(await f.arrayBuffer()).toString("base64"),
      },
    })),
  );

  // O modo de depuração do SDK pode registrar fotos, instruções e erros do provedor.
  const client = new Anthropic({ timeout: 110_000, logLevel: "off" });
  const params = {
    model: MODELO,
    max_tokens: 16_000,
    thinking: { type: "adaptive" as const },
    output_config: { effort: ESFORCO, format: zodOutputFormat(esquemaSaida(categorias)) },
    system: promptSistema({
      categorias,
      instrucoes: ctx.data.instrucoes.filter(Boolean),
      lojasConhecidas: ctx.data.lojasConhecidas.filter(Boolean),
      hoje: ctx.data.hoje,
    }),
    messages: [
      {
        role: "user" as const,
        content: [
          ...imagens,
          {
            type: "text" as const,
            text: fotos.length > 1 ? `Leia este comprovante (${fotos.length} fotos do mesmo comprovante).` : "Leia este comprovante.",
          },
        ],
      },
    ],
  };

  // A resposta vem em linhas JSON (NDJSON): um "item" para cada linha da nota que a IA
  // termina de escrever, e no fim a leitura completa ("fim") ou um "erro".
  const codificador = new TextEncoder();
  const corpo = new ReadableStream<Uint8Array>({
    async start(controle) {
      const enviar = (evento: Record<string, unknown>) => controle.enqueue(codificador.encode(JSON.stringify(evento) + "\n"));
      let emitidos = 0;

      async function executar(rapido: boolean) {
        const fluxo = rapido
          ? client.messages.stream({ ...params, speed: "fast" as const }, { maxRetries: 0 })
          : client.messages.stream(params);
        fluxo.on("text", (_delta, parcial) => {
          const itens = itensCompletos(parcial);
          for (; emitidos < itens.length; emitidos++) {
            const item = normalizarItem(itens[emitidos], categorias);
            if (item) enviar({ tipo: "item", item });
          }
        });
        return fluxo.finalMessage();
      }

      try {
        let resposta;
        if (VELOCIDADE === "fast") {
          try {
            // Sem retentativas automáticas: se o modo rápido estiver sem capacidade, cai para a velocidade normal.
            resposta = await executar(true);
          } catch (e) {
            if (!(e instanceof Anthropic.RateLimitError || e instanceof Anthropic.InternalServerError)) throw e;
            if (emitidos > 0) enviar({ tipo: "reiniciar" });
            emitidos = 0;
            resposta = await executar(false);
          }
        } else {
          resposta = await executar(false);
        }

        if (resposta.stop_reason === "refusal") enviar({ tipo: "erro", erro: "A IA se recusou a ler esta imagem." });
        else if (resposta.stop_reason === "max_tokens")
          enviar({ tipo: "erro", erro: "Comprovante longo demais para ler de uma vez. Divida em fotos menores." });
        else if (!resposta.parsed_output) enviar({ tipo: "erro", erro: "A IA não devolveu uma leitura. Tente de novo ou preencha à mão." });
        else
          enviar({
            tipo: "fim",
            leitura: normalizarSaida(resposta.parsed_output, categorias),
            uso: {
              modelo: resposta.model,
              velocidade: resposta.usage.speed ?? "standard",
              tokensEntrada: resposta.usage.input_tokens,
              tokensSaida: resposta.usage.output_tokens,
            },
          });
      } catch (e) {
        enviar({ tipo: "erro", erro: mensagemDeErro(e) });
      } finally {
        controle.close();
      }
    },
  });

  return new Response(corpo, {
    headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" },
  });
}

function mensagemDeErro(e: unknown): string {
  if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) return "Chave da Anthropic inválida ou sem permissão.";
  if (e instanceof Anthropic.RateLimitError) return "Muitas leituras seguidas. Espere alguns segundos e tente de novo.";
  if (e instanceof Anthropic.BadRequestError) return "A IA recusou o pedido. Confira as fotos e a configuração do modelo.";
  if (e instanceof Anthropic.APIConnectionError || e instanceof Anthropic.InternalServerError) {
    return "A IA está indisponível no momento. Tente de novo ou preencha à mão.";
  }
  if (e instanceof Anthropic.AnthropicError) return "A IA respondeu num formato inesperado. Tente de novo.";
  return "Erro inesperado ao ler o comprovante.";
}
