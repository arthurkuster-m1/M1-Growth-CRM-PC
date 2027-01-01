"use client";

import Link from "next/link";

import { NOME_DO_GRUPO, type TarefaDoCaminho } from "@/lib/guia/caminho";
import { destinosDaAcao, destinosDaConfiguracao, type Destino } from "@/lib/guia/destinos";
import { oQueSignifica } from "@/lib/guia/o-que-significa";
import { comRetornoAoGuia } from "@/lib/guia/retorno";
import {
  NOME_DA_AREA,
  type AcaoDaTrilha,
  type FaseDaTrilha,
  type PrazoDaAcao,
  type QuemFaz,
  type SuporteDoApp,
} from "@/lib/guia/trilha";
import { passoDoApp, type configuracoesQueValem } from "@/lib/guia/trilha-calculos";
import { CaretRight } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

export const QUEM: Record<QuemFaz, string> = {
  agencia: "Agência",
  cliente: "Cliente",
  ambos: "Agência e cliente",
};

const SUPORTE: Record<SuporteDoApp, string> = {
  completo: "O app faz",
  parcial: "O app ajuda, parte é manual",
  lacuna: "O app ainda não tem (plano de lacunas)",
};

const RITMO = {
  semanal: "Toda semana",
  quinzenal: "A cada 2 semanas",
  mensal: "Todo mês",
  trimestral: "Todo trimestre",
  semestral: "A cada 6 meses",
} as const;

export function rotuloDoPrazo(fase: FaseDaTrilha, prazo: PrazoDaAcao): string {
  if ("recorrencia" in prazo) return RITMO[prazo.recorrencia];
  if ("sobDemanda" in prazo) return "Quando houver demanda";
  const [ini, fim] = prazo.dias;
  const sufixo = fase === 1 ? "" : " da fase";
  return ini === fim ? `Dia ${ini}${sufixo}` : `Dias ${ini} a ${fim}${sufixo}`;
}

const ETIQUETA =
  "inline-flex items-center rounded-full border bg-card px-3 py-1 text-sm font-medium text-muted-foreground";
const BOTAO =
  "inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-4 py-2 text-base font-medium text-primary-foreground sm:text-sm";

/** A própria lista, na parte dos motores: não é outra tela, é só rolar até lá. */
const MOTORES_DO_GUIA = "/app/guia?fase=2";

/**
 * Os botões que levam direto à tela do app onde se preenche. Quem sai chega lá com o "Voltar" para o
 * Guia (`comRetornoAoGuia`); o que não é tela do app aparece como texto.
 */
function LinksDeDestino({
  destinos,
  titulo,
  aoVerMotores,
}: {
  destinos: Destino[];
  titulo: string;
  aoVerMotores: () => void;
}) {
  if (destinos.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-2" aria-label={titulo}>
      {destinos.map((d) => {
        const chave = `${d.rotulo}-${d.href}`;
        const miolo = (
          <>
            {titulo}: {d.rotulo}
            <CaretRight size={16} aria-hidden />
          </>
        );
        if (!d.href)
          return (
            <span
              key={chave}
              className="inline-flex min-h-11 items-center rounded-xl border px-4 py-2 text-base text-muted-foreground sm:text-sm"
            >
              {d.rotulo}
            </span>
          );
        if (d.href === MOTORES_DO_GUIA)
          return (
            <button key={chave} type="button" onClick={aoVerMotores} className={BOTAO}>
              {miolo}
            </button>
          );
        if (d.href.startsWith("https://"))
          return (
            <a
              key={chave}
              href={d.href}
              target="_blank"
              rel="noopener noreferrer"
              className={BOTAO}
            >
              {miolo}
            </a>
          );
        const noGuia = d.href.startsWith("/app/guia") && !d.href.startsWith("/app/guia/ir/");
        return (
          <Link
            key={chave}
            href={noGuia ? d.href : comRetornoAoGuia(d.href, "caminho")}
            className={BOTAO}
          >
            {miolo}
          </Link>
        );
      })}
    </div>
  );
}

/**
 * O topo do pop-up de uma tarefa: por que fazer, como, onde e as configurações do app que ela pede. A
 * linha do Caminho que ocupa o lugar de uma ação mostra as duas partes.
 */
export function InfoDaTarefa({
  caminho,
  acao,
  passosFeitos,
  feitas,
  onMarcar,
  configuracoes,
  aoVerMotores,
  semLinks = false,
}: {
  caminho: TarefaDoCaminho | null;
  acao: AcaoDaTrilha | null;
  passosFeitos: ReadonlySet<string>;
  feitas: ReadonlySet<string>;
  onMarcar?: (itemId: string, feito: boolean) => void;
  configuracoes: ReturnType<typeof configuracoesQueValem>;
  aoVerMotores: () => void;
  /** Sem os botões que levam às telas do app (no Modo agência eles abririam outra empresa). */
  semLinks?: boolean;
}) {
  const doApp = passoDoApp(acao?.passo);
  const detectada = !!acao?.passo && passosFeitos.has(acao.passo);
  // Os dois lados podem apontar para a mesma tela: um botão só.
  const daAcao = acao ? destinosDaAcao(acao) : [];
  const destinos =
    caminho?.onde && !daAcao.some((d) => d.href === caminho.onde!.href)
      ? [caminho.onde, ...daAcao]
      : daAcao;
  // A linha do Caminho já diz por quê e como; a ação sozinha diz o que é.
  const significado = acao && !caminho ? oQueSignifica(acao) : null;
  return (
    <section
      aria-label="O que fazer"
      className="grid shrink-0 gap-3 rounded-2xl border bg-secondary/50 p-4 text-base leading-relaxed"
    >
      <div className="flex flex-wrap gap-1.5">
        <span className={ETIQUETA}>
          {acao ? NOME_DA_AREA[acao.area] : NOME_DO_GRUPO[caminho!.grupo]}
        </span>
        <span className={ETIQUETA}>{QUEM[caminho?.quem ?? acao!.quem]}</span>
        {caminho ? null : (
          <span className={ETIQUETA}>{rotuloDoPrazo(acao!.fase, acao!.prazo)}</span>
        )}
        {!caminho && acao?.tipo === "arte" ? <span className={ETIQUETA}>Decisão</span> : null}
        {acao?.opcional ? <span className={ETIQUETA}>Opcional</span> : null}
        {!caminho && acao ? <span className={ETIQUETA}>{SUPORTE[acao.suporte]}</span> : null}
        {caminho && !caminho.contratada ? <span className={ETIQUETA}>Fora do contrato</span> : null}
      </div>
      {caminho ? (
        <>
          <p>
            <b>Por quê:</b> {caminho.porque}
          </p>
          {caminho.como ? <p className="whitespace-pre-line">{caminho.como}</p> : null}
        </>
      ) : null}
      {significado ? (
        <p>
          <b>O que é:</b> {significado}
        </p>
      ) : null}
      {acao?.dica ? <p>{acao.dica}</p> : null}
      {semLinks ? null : (
        <LinksDeDestino destinos={destinos} titulo="Onde fazer" aoVerMotores={aoVerMotores} />
      )}
      {configuracoes.length === 0 && doApp ? (
        <p
          className={cn(
            "rounded-xl px-4 py-3",
            detectada ? "bg-success-bg text-success-fg" : "border bg-card",
          )}
        >
          {detectada
            ? "Feita no app (já publicada ou configurada). Se você desfizer lá, volta a ficar pendente aqui."
            : "O app conclui sozinho quando você publicar ou configurar."}
        </p>
      ) : null}
      {acao && configuracoes.length > 0 ? (
        <ul className="grid gap-2" aria-label="Configurações no app">
          {configuracoes.map((c) => {
            const feitaNoApp = c.passo !== undefined && passosFeitos.has(c.passo);
            const soOApp = passoDoApp(c.passo);
            return (
              <li
                key={c.id}
                className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border bg-card p-3"
              >
                <label className="flex min-h-11 min-w-56 flex-1 items-center gap-3">
                  {onMarcar ? (
                    <input
                      type="checkbox"
                      className="size-5 shrink-0 accent-primary"
                      checked={feitaNoApp || (!soOApp && feitas.has(c.id))}
                      disabled={soOApp}
                      onChange={(e) => onMarcar(c.id, e.target.checked)}
                    />
                  ) : (
                    <span
                      aria-hidden
                      className={feitaNoApp ? "text-success-fg" : "text-muted-foreground"}
                    >
                      {feitaNoApp ? "✓" : "○"}
                    </span>
                  )}
                  <span>
                    {c.texto}
                    {feitaNoApp ? (
                      <span className="ml-2 text-sm font-medium text-success-fg">Feito no app</span>
                    ) : null}
                  </span>
                </label>
                {feitaNoApp || semLinks ? null : (
                  <LinksDeDestino
                    destinos={destinosDaConfiguracao(c, acao)}
                    titulo="Configurar"
                    aoVerMotores={aoVerMotores}
                  />
                )}
              </li>
            );
          })}
        </ul>
      ) : null}
    </section>
  );
}
