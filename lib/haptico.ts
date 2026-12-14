/**
 * Vibração curta de confirmação.
 * Android: navigator.vibrate. iPhone (iOS 18+): o Safari não tem vibrate, mas tocar
 * num interruptor nativo (<input type="checkbox" switch>) gera um toque háptico leve.
 */
export type TipoVibracao = "leve" | "media" | "sucesso" | "alerta";

const PADROES: Record<TipoVibracao, number | number[]> = {
  leve: 8,
  media: 18,
  sucesso: [12, 70, 18],
  alerta: [28, 60, 28, 60, 28],
};

let rotuloIOS: HTMLLabelElement | null = null;

function interruptorIOS(): HTMLLabelElement | null {
  if (rotuloIOS) return rotuloIOS;
  if (typeof document === "undefined") return null;
  const id = "zap-haptico";
  const input = document.createElement("input");
  input.type = "checkbox";
  input.id = id;
  input.setAttribute("switch", "");
  input.tabIndex = -1;
  input.setAttribute("aria-hidden", "true");
  const label = document.createElement("label");
  label.htmlFor = id;
  label.setAttribute("aria-hidden", "true");
  for (const el of [input, label]) {
    el.style.cssText = "position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0;pointer-events:none";
    document.body.appendChild(el);
  }
  rotuloIOS = label;
  return label;
}

export function vibrar(tipo: TipoVibracao = "leve") {
  if (typeof window === "undefined") return;
  try {
    if (typeof navigator.vibrate === "function") {
      navigator.vibrate(PADROES[tipo]);
      return;
    }
    const rotulo = interruptorIOS();
    if (!rotulo) return;
    rotulo.click();
    if (tipo === "sucesso" || tipo === "alerta") setTimeout(() => rotulo.click(), 110);
  } catch {
    // Vibração é enfeite: nunca pode quebrar o app.
  }
}
