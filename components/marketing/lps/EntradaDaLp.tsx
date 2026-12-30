"use client";

import Link from "next/link";
import { useState } from "react";

import { BOTAO, BOTAO_PRINCIPAL, CAMPO, copiarTexto } from "@/components/conteudo/Pecas";
import { inteiro, useComCampanhas } from "@/components/marketing/lps/comum";
import { SelectDoApp } from "@/components/ui/SelectDoApp";
import { useCampanhasDeDemanda } from "@/hooks/marketing/useCampanhasDeDemanda";
import { usePipelines, usePipelineStages } from "@/hooks/webhooks/useWebhookSources";
import type { EscolhaDaEntrada } from "@/lib/marketing/entrada-da-pagina";
import type { EntradaDaPagina } from "@/lib/marketing/landing-pages-central";
import { Copy, WebhooksLogo } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

const QUANDO = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" });

/** POR ONDE OS LEADS DA PÁGINA ENTRAM: cria e configura o webhook dela sem sair da ficha. */
export function EntradaDaLp({
  entrada,
  podeEditar,
  aoMudar,
}: {
  entrada: EntradaDaPagina | null;
  podeEditar: boolean;
  aoMudar: (escolha: EscolhaDaEntrada, criar: boolean) => Promise<void>;
}) {
  // No Essencial não há campanha nem funil para escolher: tudo entra em Clientes.
  const comCampanhas = useComCampanhas();
  const [ocupado, setOcupado] = useState(false);
  const [campanhaNova, setCampanhaNova] = useState("");
  async function mudar(escolha: EscolhaDaEntrada, criar = false) {
    setOcupado(true);
    await aoMudar(escolha, criar);
    setOcupado(false);
  }
  const travado = !podeEditar || ocupado;
  return (
    <section
      aria-label="Webhook desta página"
      aria-busy={ocupado}
      className="grid grid-cols-1 gap-4 rounded-2xl border bg-background p-4"
    >
      <div className="flex flex-wrap items-center gap-3">
        <WebhooksLogo size={24} aria-hidden className="shrink-0 text-primary" />
        <div className="min-w-0 flex-1 basis-60 text-sm">
          <h3 className="text-base font-semibold">
            {!entrada
              ? "Esta página ainda não tem webhook"
              : entrada.ativa
                ? "Webhook ligado ao CRM"
                : "Webhook desligado"}
          </h3>
          <p className="text-muted-foreground">
            {!entrada
              ? "Crie aqui antes de copiar os prompts: o código já sai com o endereço certo."
              : !entrada.ativa
                ? "Os leads desta página não estão entrando no CRM."
                : entrada.ultimo
                  ? `Leads recebidos: ${inteiro(entrada.recebidos)}. O último envio foi em ${QUANDO.format(new Date(entrada.ultimo))}.`
                  : "Nenhum lead recebido ainda."}
          </p>
        </div>
        {entrada ? (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void copiarTexto(entrada.url, "Endereço copiado.")}
              className={BOTAO}
            >
              <Copy size={16} aria-hidden />
              Copiar webhook
            </button>
            {podeEditar ? (
              <button
                type="button"
                disabled={ocupado}
                onClick={() => void mudar({ ativa: !entrada.ativa })}
                className={entrada.ativa ? BOTAO : BOTAO_PRINCIPAL}
              >
                {entrada.ativa ? "Desligar" : "Ligar"}
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
      {entrada && !comCampanhas ? (
        <p className="text-sm text-muted-foreground">
          Quem preenche a página entra em Clientes, e o horário marcado nela entra na Agenda.
        </p>
      ) : entrada ? (
        <Destino entrada={entrada} travado={travado} mudar={mudar} />
      ) : podeEditar ? (
        <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
          {comCampanhas ? (
            <div className="grid gap-1.5">
              <span className="text-sm font-medium">Campanha (opcional)</span>
              <SeletorDeCampanha
                valor={campanhaNova}
                vazio="Nenhuma por enquanto"
                travado={ocupado}
                aoMudar={setCampanhaNova}
              />
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              Quem preencher a página vai entrar em Clientes.
            </p>
          )}
          <button
            type="button"
            disabled={ocupado}
            onClick={() => void mudar(campanhaNova ? { campanha_id: campanhaNova } : {}, true)}
            className={BOTAO_PRINCIPAL}
          >
            {ocupado ? "Criando…" : "Criar webhook"}
          </button>
        </div>
      ) : null}
    </section>
  );
}

/** A campanha, o funil e a etapa em que os leads nascem. Salva a cada escolha. */
function Destino({
  entrada,
  travado,
  mudar,
}: {
  entrada: EntradaDaPagina;
  travado: boolean;
  mudar: (escolha: EscolhaDaEntrada) => Promise<void>;
}) {
  const { campanhas } = useCampanhasDeDemanda();
  const { data: funis } = usePipelines();
  const { data: quadro } = usePipelineStages(entrada.funil_id);
  const campanha = campanhas.find((c) => c.id === entrada.campanha_id);
  const listaDeFunis = funis?.data ?? [];
  const etapas = quadro?.data.stages ?? [];
  const nasce = [entrada.funil, entrada.etapa].filter(Boolean).join(" › ");
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      <div className={cn("grid content-start gap-1.5", campanha?.pipeline_id && "sm:col-span-2")}>
        <span className="text-sm font-medium">Campanha</span>
        <SeletorDeCampanha
          valor={entrada.campanha_id ?? ""}
          vazio="Reconhecer pelo anúncio e pelo link"
          travado={travado}
          aoMudar={(id) => void mudar({ campanha_id: id || null })}
        />
      </div>
      {campanha?.pipeline_id ? null : (
        <>
          <div className="grid content-start gap-1.5">
            <span className="text-sm font-medium">Funil</span>
            <SelectDoApp
              aria-label="Funil"
              className={CAMPO}
              disabled={travado}
              value={entrada.funil_id}
              onChange={(e) => void mudar({ funil_id: e.target.value })}
            >
              {listaDeFunis.some((f) => f.id === entrada.funil_id) ? null : (
                <option value={entrada.funil_id}>{entrada.funil ?? "Funil"}</option>
              )}
              {listaDeFunis.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </SelectDoApp>
          </div>
          <div className="grid content-start gap-1.5">
            <span className="text-sm font-medium">Etapa</span>
            <SelectDoApp
              aria-label="Etapa"
              className={CAMPO}
              disabled={travado}
              value={entrada.etapa_id}
              onChange={(e) => void mudar({ funil_id: entrada.funil_id, etapa_id: e.target.value })}
            >
              {etapas.some((s) => s.id === entrada.etapa_id) ? null : (
                <option value={entrada.etapa_id}>{entrada.etapa ?? "Etapa"}</option>
              )}
              {etapas.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </SelectDoApp>
          </div>
        </>
      )}
      <p className="text-sm text-muted-foreground sm:col-span-3">
        {campanha
          ? `Todo lead desta página conta na campanha "${campanha.name}" e nasce em ${nasce}. A página também entrou na lista de landing pages dela.`
          : `Os leads nascem em ${nasce}. Quando o lead vem do anúncio de uma campanha, ele vai para o funil dela.`}{" "}
        <Link href="/app/connections?aba=webhooks" className="font-medium text-primary underline">
          Ver todos os webhooks
        </Link>
      </p>
    </div>
  );
}

/** As campanhas em que dá para pôr a página. */
export function SeletorDeCampanha({
  valor,
  vazio,
  travado = false,
  aoMudar,
}: {
  valor: string;
  vazio: string;
  travado?: boolean;
  aoMudar: (id: string) => void;
}) {
  const { campanhas } = useCampanhasDeDemanda();
  return (
    <SelectDoApp
      aria-label="Campanha"
      className={CAMPO}
      disabled={travado}
      value={valor}
      onChange={(e) => aoMudar(e.target.value)}
    >
      <option value="">{vazio}</option>
      {campanhas
        .filter((c) => c.status !== "encerrada" || c.id === valor)
        .map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
    </SelectDoApp>
  );
}
