"use client";

import { useEffect, useRef, useState, type PointerEvent, type WheelEvent } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useT } from "@/hooks/i18n/useT";
import { TAMANHO_MAXIMO_DA_FOTO } from "@/lib/perfil/foto";
import {
  comZoom,
  escalaBase,
  limitar,
  quadradoDeOrigem,
  ZOOM_MAXIMO,
  ZOOM_MINIMO,
  type Enquadramento,
} from "@/lib/perfil/recorte";
import { MagnifyingGlassMinus, MagnifyingGlassPlus } from "@/lib/ui/icons";

/** O lado da janela de enquadramento, em pixels da tela. */
const LADO = 280;
/** O lado da foto que vai para o arquivo. 512 de sobra para o maior avatar do produto. */
const LADO_FINAL = 512;

interface Props {
  /** A foto escolhida; `null` = janela fechada. */
  arquivo: File | null;
  /** Sobe o recorte (JPEG). Quem chama controla `enviando` e fecha a janela ao terminar. */
  aoConfirmar: (recorte: File) => void;
  aoCancelar: () => void;
  enviando?: boolean;
}

interface Carregada {
  url: string;
  w: number;
  h: number;
  img: HTMLImageElement;
}

/**
 * A janelinha de enquadrar a foto de perfil: arrastar para mover, roda do mouse, controle deslizante
 * ou botões +/− para o zoom. O que está dentro do círculo é o que vira a foto. O recorte sai deste
 * navegador já em 512×512 (JPEG), então o arquivo é leve e a rota só precisa guardá-lo.
 */
export function RecortadorDeFoto({ arquivo, aoConfirmar, aoCancelar, enviando = false }: Props) {
  const t = useT();
  const [foto, setFoto] = useState<Carregada | null>(null);
  const [erro, setErro] = useState(false);
  const [enq, setEnq] = useState<Enquadramento>({ x: 0, y: 0, zoom: 1 });
  const arrasto = useRef<{ x: number; y: number } | null>(null);

  // Lê a foto escolhida. O endereço temporário é liberado quando ela some ou a janela fecha.
  useEffect(() => {
    if (!arquivo) return;
    let vivo = true;
    const url = URL.createObjectURL(arquivo);
    const img = new Image();
    img.onload = () => {
      if (!vivo) return;
      setErro(false);
      setFoto({ url, w: img.naturalWidth, h: img.naturalHeight, img });
      setEnq({ x: 0, y: 0, zoom: 1 });
    };
    img.onerror = () => vivo && setErro(true);
    img.src = url;
    return () => {
      vivo = false;
      URL.revokeObjectURL(url);
      setFoto(null);
    };
  }, [arquivo]);

  const mover = (dx: number, dy: number) => {
    if (!foto) return;
    setEnq((e) => limitar({ ...e, x: e.x + dx, y: e.y + dy }, foto.w, foto.h, LADO));
  };
  const dar = (zoom: number) => {
    if (!foto) return;
    setEnq((e) => comZoom(e, zoom, foto.w, foto.h, LADO));
  };

  const aoPressionar = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture?.(e.pointerId);
    arrasto.current = { x: e.clientX, y: e.clientY };
  };
  const aoArrastar = (e: PointerEvent<HTMLDivElement>) => {
    const a = arrasto.current;
    if (!a) return;
    mover(e.clientX - a.x, e.clientY - a.y);
    arrasto.current = { x: e.clientX, y: e.clientY };
  };
  const aoSoltar = (e: PointerEvent<HTMLDivElement>) => {
    arrasto.current = null;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
  };
  const aoRolar = (e: WheelEvent<HTMLDivElement>) =>
    dar(enq.zoom * (e.deltaY < 0 ? 1.08 : 1 / 1.08));

  async function confirmar() {
    if (!foto || !arquivo) return;
    const { sx, sy, sLado } = quadradoDeOrigem(enq, foto.w, foto.h, LADO);
    const lona = document.createElement("canvas");
    lona.width = LADO_FINAL;
    lona.height = LADO_FINAL;
    const ctx = lona.getContext("2d");
    if (!ctx) return setErro(true);
    // Fundo branco: um PNG com transparência não vira um quadrado preto no JPEG.
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, LADO_FINAL, LADO_FINAL);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(foto.img, sx, sy, sLado, sLado, 0, 0, LADO_FINAL, LADO_FINAL);
    // Desce a qualidade até caber no teto do servidor (raro: 512×512 em JPEG costuma ter ~60 KB).
    for (const qualidade of [0.9, 0.8, 0.7, 0.55]) {
      const blob = await new Promise<Blob | null>((ok) => lona.toBlob(ok, "image/jpeg", qualidade));
      if (blob && blob.size <= TAMANHO_MAXIMO_DA_FOTO) {
        aoConfirmar(new File([blob], "foto.jpg", { type: "image/jpeg" }));
        return;
      }
    }
    setErro(true);
  }

  const s = foto ? escalaBase(foto.w, foto.h, LADO) * enq.zoom : 1;

  return (
    <Dialog open={arquivo !== null} onOpenChange={(aberto) => !aberto && !enviando && aoCancelar()}>
      <DialogContent className="max-w-[26rem]">
        <DialogHeader>
          <DialogTitle>{t("Enquadre sua foto")}</DialogTitle>
          <DialogDescription>
            {t("Arraste para mover e use o zoom. O que está dentro do círculo vira a sua foto.")}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col items-center gap-4">
          <div
            data-recortador=""
            onPointerDown={aoPressionar}
            onPointerMove={aoArrastar}
            onPointerUp={aoSoltar}
            onPointerCancel={aoSoltar}
            onWheel={aoRolar}
            style={{ width: LADO, height: LADO }}
            className="relative cursor-grab touch-none overflow-hidden rounded-2xl bg-neutral-900 select-none active:cursor-grabbing"
          >
            {foto ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={foto.url}
                alt=""
                draggable={false}
                style={{
                  position: "absolute",
                  maxWidth: "none",
                  width: foto.w * s,
                  height: foto.h * s,
                  left: LADO / 2 + enq.x - (foto.w * s) / 2,
                  top: LADO / 2 + enq.y - (foto.h * s) / 2,
                }}
              />
            ) : (
              <div className="grid h-full place-items-center text-sm text-white/70">
                {erro ? t("Não consegui abrir esta imagem.") : t("Carregando…")}
              </div>
            )}
            {/* O círculo: tudo fora dele escurece. */}
            <div
              aria-hidden
              className="pointer-events-none absolute inset-2 rounded-full border-2 border-white/90"
              style={{ boxShadow: "0 0 0 999px rgba(0,0,0,0.55)" }}
            />
          </div>

          <div className="flex w-full items-center gap-3">
            <button
              type="button"
              aria-label={t("Menos zoom")}
              onClick={() => dar(enq.zoom - 0.25)}
              className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-text-muted hover:bg-secondary"
            >
              <MagnifyingGlassMinus size={18} aria-hidden />
            </button>
            <input
              type="range"
              aria-label={t("Zoom")}
              min={ZOOM_MINIMO}
              max={ZOOM_MAXIMO}
              step={0.01}
              value={enq.zoom}
              onChange={(e) => dar(Number(e.target.value))}
              className="h-2 w-full cursor-pointer accent-[var(--color-accent,#366d6f)]"
            />
            <button
              type="button"
              aria-label={t("Mais zoom")}
              onClick={() => dar(enq.zoom + 0.25)}
              className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-text-muted hover:bg-secondary"
            >
              <MagnifyingGlassPlus size={18} aria-hidden />
            </button>
          </div>
          {erro && foto ? (
            <p role="alert" className="text-sm text-error-fg">
              {t("Não consegui preparar a foto. Tente outra imagem.")}
            </p>
          ) : null}
        </div>

        <DialogFooter className="gap-2 sm:gap-2">
          <Button type="button" variant="outline" onClick={aoCancelar} disabled={enviando}>
            {t("Cancelar")}
          </Button>
          <Button type="button" onClick={() => void confirmar()} disabled={!foto || enviando}>
            {enviando ? t("Salvando…") : t("Salvar foto")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
