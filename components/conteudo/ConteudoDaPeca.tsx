"use client";

import { useState } from "react";

import { EditorDeTexto } from "@/components/anotacoes/EditorDeTexto";
import { BOTAO, CAMPO } from "@/components/conteudo/Pecas";
import { emBranco } from "@/lib/anotacoes/documento";
import type { LugarDosArquivos } from "@/lib/anotacoes/midia/arquivos";
import { cabecalhosDoEnvio } from "@/lib/api/cabecalhos-do-envio";
import {
  criativoSchema,
  MAXIMO_DE_CRIATIVOS,
  type CriativoDaPeca,
  type Peca,
} from "@/lib/conteudo/pecas";
import { TAMANHO_MAXIMO_DA_IMAGEM } from "@/lib/marketing/imagens";
import { randomId } from "@/lib/random-id";
import { ArrowRight, CaretLeft, CaretRight, Play, Plus, Trash } from "@/lib/ui/icons";

/** A empresa vai no endereço: uma `<img>` não carrega o header do Modo agência. */
export const baseDasImagensDaPeca = (orgId: string) =>
  `/api/v1/marketing/conteudo/imagens/${orgId}/`;

export const ENVIO_DAS_IMAGENS_DA_PECA = "/api/v1/marketing/conteudo/imagens";

/** As portas dos arquivos do roteiro. Na leitura a empresa também vai no endereço. */
export const lugarDaPeca = (orgId: string): LugarDosArquivos => ({
  envio: "/api/v1/marketing/conteudo/arquivos",
  base: `/api/v1/marketing/conteudo/arquivos/${orgId}/`,
  baseDasImagens: baseDasImagensDaPeca(orgId),
});

/** O que o cliente lê: os criativos e o texto, sem nada de edição. */
export function LeituraDaPeca({ peca, orgId }: { peca: Peca; orgId: string }) {
  const semRoteiro = emBranco(peca.blocos);
  if (peca.criativos.length === 0 && semRoteiro && !peca.legenda) {
    return <p className="text-sm text-muted-foreground">Esta peça ainda está em branco.</p>;
  }
  return (
    <div className="grid grid-cols-1 gap-5">
      {peca.criativos.length > 0 ? (
        <ul className="flex snap-x gap-3 overflow-x-auto pb-1" aria-label="Criativos">
          {peca.criativos.map((c, i) => (
            <li key={c.id} className="shrink-0 snap-start">
              <Criativo criativo={c} orgId={orgId} numero={i + 1} />
            </li>
          ))}
        </ul>
      ) : null}
      {semRoteiro ? null : (
        <div className="min-w-0 text-base">
          {peca.legenda ? <h3 className="mb-2 text-sm font-semibold">Roteiro</h3> : null}
          <EditorDeTexto
            key={peca.versao}
            inicial={peca.blocos}
            editavel={false}
            lugar={lugarDaPeca(orgId)}
          />
        </div>
      )}
      {peca.legenda ? (
        <div className="rounded-xl border p-4">
          <h3 className="mb-2 text-sm font-semibold">Legenda</h3>
          <p className="text-base [overflow-wrap:anywhere] whitespace-pre-wrap">{peca.legenda}</p>
        </div>
      ) : null}
    </div>
  );
}

function Criativo({
  criativo,
  orgId,
  numero,
}: {
  criativo: CriativoDaPeca;
  orgId: string;
  numero: number;
}) {
  if (criativo.tipo === "imagem") {
    const endereco = `${baseDasImagensDaPeca(orgId)}${criativo.arquivo}`;
    return (
      <a href={endereco} target="_blank" rel="noopener noreferrer">
        {/* eslint-disable-next-line @next/next/no-img-element -- imagem privada, servida por rota nossa */}
        <img
          src={endereco}
          alt={`Criativo ${numero}`}
          loading="lazy"
          className="h-72 w-auto max-w-[78vw] rounded-xl border object-contain sm:max-w-md"
        />
      </a>
    );
  }
  let site = criativo.url;
  try {
    site = new URL(criativo.url).hostname.replace(/^www\./, "");
  } catch {
    // o endereço já foi validado ao salvar; aqui só se mostra
  }
  return (
    <a
      href={criativo.url}
      target="_blank"
      rel="noopener noreferrer"
      className="flex h-72 w-52 flex-col items-center justify-center gap-3 rounded-xl border bg-secondary/50 p-4 text-center hover:bg-secondary"
    >
      <span className="grid h-14 w-14 place-items-center rounded-full bg-primary text-primary-foreground">
        <Play size={24} weight="fill" aria-hidden />
      </span>
      <span className="text-sm font-semibold">Assistir ao vídeo</span>
      <span className="max-w-full truncate text-sm text-muted-foreground">{site}</span>
    </a>
  );
}

/** Os criativos em edição: imagens (sobem na hora) e vídeos por link, na ordem em que aparecem. */
export function EditorDeCriativos({
  criativos,
  orgId,
  aoMudar,
}: {
  criativos: CriativoDaPeca[];
  orgId: string;
  aoMudar: (criativos: CriativoDaPeca[]) => void;
}) {
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [link, setLink] = useState("");
  const vagas = MAXIMO_DE_CRIATIVOS - criativos.length;

  async function enviar(arquivos: File[]) {
    setErro(null);
    const novos: CriativoDaPeca[] = [];
    setEnviando(true);
    for (const f of arquivos.slice(0, vagas)) {
      if (f.size > TAMANHO_MAXIMO_DA_IMAGEM) {
        setErro(`"${f.name}" tem mais de 5 MB e ficou de fora.`);
        continue;
      }
      try {
        const form = new FormData();
        form.set("file", f);
        const r = await fetch(ENVIO_DAS_IMAGENS_DA_PECA, {
          method: "POST",
          body: form,
          headers: cabecalhosDoEnvio(ENVIO_DAS_IMAGENS_DA_PECA),
        });
        const corpo = (await r.json().catch(() => null)) as {
          data?: { arquivo?: string };
          error?: { message?: string };
        } | null;
        if (!r.ok || !corpo?.data?.arquivo) throw new Error(corpo?.error?.message);
        novos.push({ id: randomId(), tipo: "imagem", arquivo: corpo.data.arquivo });
      } catch (e) {
        setErro((e instanceof Error && e.message) || `Não deu para enviar "${f.name}".`);
      }
    }
    if (arquivos.length > vagas) setErro(`Cabem até ${MAXIMO_DE_CRIATIVOS} criativos por peça.`);
    setEnviando(false);
    if (novos.length > 0) aoMudar([...criativos, ...novos]);
  }

  function adicionarVideo() {
    const novo = criativoSchema.safeParse({ id: randomId(), tipo: "video", url: link });
    if (!novo.success) {
      setErro("Cole o endereço completo do vídeo, começando com https://");
      return;
    }
    setErro(null);
    setLink("");
    aoMudar([...criativos, novo.data]);
  }

  const mover = (i: number, d: -1 | 1) => {
    const lista = [...criativos];
    [lista[i], lista[i + d]] = [lista[i + d]!, lista[i]!];
    aoMudar(lista);
  };

  return (
    <div className="grid grid-cols-1 gap-3">
      {criativos.length > 0 ? (
        <ul className="flex gap-3 overflow-x-auto pb-1">
          {criativos.map((c, i) => (
            <li key={c.id} className="grid shrink-0 gap-1">
              <Criativo criativo={c} orgId={orgId} numero={i + 1} />
              <div className="flex justify-center gap-1">
                <BotaoPequeno
                  rotulo="Mover para antes"
                  desligado={i === 0}
                  aoClicar={() => mover(i, -1)}
                >
                  <CaretLeft size={16} aria-hidden />
                </BotaoPequeno>
                <BotaoPequeno
                  rotulo="Tirar este criativo"
                  aoClicar={() => aoMudar(criativos.filter((x) => x.id !== c.id))}
                >
                  <Trash size={16} aria-hidden />
                </BotaoPequeno>
                <BotaoPequeno
                  rotulo="Mover para depois"
                  desligado={i === criativos.length - 1}
                  aoClicar={() => mover(i, 1)}
                >
                  <CaretRight size={16} aria-hidden />
                </BotaoPequeno>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
      {vagas > 0 ? (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-[auto_1fr]">
          <label
            className={`${BOTAO} cursor-pointer focus-within:ring-2 focus-within:ring-primary/40 ${enviando ? "pointer-events-none opacity-50" : ""}`}
          >
            <Plus size={16} weight="bold" aria-hidden />
            {enviando ? "Enviando…" : "Adicionar imagens"}
            <input
              type="file"
              multiple
              accept="image/png,image/jpeg"
              className="sr-only"
              disabled={enviando}
              onChange={(e) => {
                const arquivos = [...(e.target.files ?? [])];
                e.target.value = "";
                if (arquivos.length > 0) void enviar(arquivos);
              }}
            />
          </label>
          <form
            className="flex min-w-0 gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              adicionarVideo();
            }}
          >
            <input
              value={link}
              onChange={(e) => setLink(e.target.value)}
              inputMode="url"
              aria-label="Link do vídeo"
              placeholder="Link do vídeo (https://…)"
              className={CAMPO}
            />
            <button
              type="submit"
              disabled={!link.trim()}
              aria-label="Adicionar vídeo"
              className={BOTAO}
            >
              <ArrowRight size={16} aria-hidden />
            </button>
          </form>
        </div>
      ) : null}
      {erro ? (
        <p role="alert" className="text-sm text-error-fg">
          {erro}
        </p>
      ) : (
        <p className="text-sm text-muted-foreground">
          Imagens em PNG ou JPG, até 5 MB cada. Vídeo entra pelo link (Drive, YouTube…).
        </p>
      )}
    </div>
  );
}

function BotaoPequeno({
  rotulo,
  desligado,
  aoClicar,
  children,
}: {
  rotulo: string;
  desligado?: boolean;
  aoClicar: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={rotulo}
      disabled={desligado}
      onClick={aoClicar}
      className="grid h-11 w-11 place-items-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground disabled:opacity-30"
    >
      {children}
    </button>
  );
}
