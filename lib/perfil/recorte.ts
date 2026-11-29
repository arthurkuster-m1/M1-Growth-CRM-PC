/**
 * A conta do enquadramento da foto de perfil — pura, para o recortador só desenhar.
 *
 * Mundo: uma janela QUADRADA de `lado` pixels (a máscara redonda é só enfeite por cima) e uma foto
 * de `w`×`h` pixels atrás dela. O `zoom` vai de 1 (a foto cobre a janela, sem sobra) até `ZOOM_MAXIMO`.
 * `x`/`y` dizem quanto o CENTRO da foto está deslocado do centro da janela, em pixels da janela.
 */
export interface Enquadramento {
  x: number;
  y: number;
  zoom: number;
}

export const ZOOM_MINIMO = 1;
export const ZOOM_MAXIMO = 4;

/** A escala (pixels da janela por pixel da foto) em que a foto apenas cobre a janela. */
export function escalaBase(w: number, h: number, lado: number): number {
  return Math.max(lado / w, lado / h);
}

function escala(e: Enquadramento, w: number, h: number, lado: number): number {
  return escalaBase(w, h, lado) * e.zoom;
}

/** Mantém o zoom no intervalo e a foto sempre cobrindo a janela (nunca aparece fundo vazio). */
export function limitar(e: Enquadramento, w: number, h: number, lado: number): Enquadramento {
  const zoom = Math.min(Math.max(e.zoom, ZOOM_MINIMO), ZOOM_MAXIMO);
  const s = escalaBase(w, h, lado) * zoom;
  const folgaX = Math.max(0, (w * s - lado) / 2);
  const folgaY = Math.max(0, (h * s - lado) / 2);
  return {
    zoom,
    x: Math.min(Math.max(e.x, -folgaX), folgaX),
    y: Math.min(Math.max(e.y, -folgaY), folgaY),
  };
}

/** Muda o zoom mexendo o deslocamento junto, para o centro da janela continuar olhando o mesmo ponto. */
export function comZoom(e: Enquadramento, zoom: number, w: number, h: number, lado: number) {
  const alvo = Math.min(Math.max(zoom, ZOOM_MINIMO), ZOOM_MAXIMO);
  const razao = alvo / e.zoom;
  return limitar({ x: e.x * razao, y: e.y * razao, zoom: alvo }, w, h, lado);
}

/** O quadrado da FOTO (em pixels dela) que está dentro da janela — é o que vai para o arquivo final. */
export function quadradoDeOrigem(e: Enquadramento, w: number, h: number, lado: number) {
  const s = escala(e, w, h, lado);
  const sLado = lado / s;
  return {
    sx: w / 2 - (lado / 2 + e.x) / s,
    sy: h / 2 - (lado / 2 + e.y) / s,
    sLado,
  };
}
