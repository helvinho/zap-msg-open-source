/**
 * Reduz a foto no próprio celular para JPEG (lado maior ≤ 2000px).
 * O mesmo arquivo vai para a IA e para o WhatsApp.
 */
const TENTATIVAS = [
  { lado: 2000, qualidade: 0.85 },
  { lado: 1600, qualidade: 0.8 },
  { lado: 1280, qualidade: 0.75 },
];
const LIMITE_BYTES = 1_400_000;

function carregarImagem(arquivo: File): Promise<HTMLImageElement> {
  return new Promise((ok, falha) => {
    const url = URL.createObjectURL(arquivo);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      ok(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      falha(new Error("Não foi possível abrir a foto."));
    };
    img.src = url;
  });
}

function paraBlob(canvas: HTMLCanvasElement, qualidade: number): Promise<Blob> {
  return new Promise((ok, falha) =>
    canvas.toBlob((b) => (b ? ok(b) : falha(new Error("Falha ao converter a foto."))), "image/jpeg", qualidade),
  );
}

export async function comprimirFoto(arquivo: File, indice: number): Promise<File> {
  const img = await carregarImagem(arquivo);
  let blob: Blob | null = null;
  for (const t of TENTATIVAS) {
    const escala = Math.min(1, t.lado / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.naturalWidth * escala);
    canvas.height = Math.round(img.naturalHeight * escala);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Seu navegador não conseguiu processar a foto.");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    blob = await paraBlob(canvas, t.qualidade);
    if (blob.size <= LIMITE_BYTES) break;
  }
  const hora = new Date().toTimeString().slice(0, 8).replace(/:/g, "");
  return new File([blob!], `comprovante-${hora}-${indice + 1}.jpg`, { type: "image/jpeg" });
}
