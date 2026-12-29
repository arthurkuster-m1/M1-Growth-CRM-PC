"use client";

import { useMutation } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as React from "react";
import { toast } from "sonner";

import { showApiError } from "@/components/feedback/ApiErrorToast";
import { CartaoDoLink } from "@/components/site/CartaoDoLink";
import { SiteDaEmpresa } from "@/components/site/SiteDaEmpresa";
import { Button } from "@/components/ui/button";
import { telefoneDoCliente } from "@/lib/agenda/pagina-publica";
import { apiClient } from "@/lib/api/client";
import { proximoTelefone } from "@/lib/contacts/mascara-de-telefone";
import {
  caminhoDoSite,
  LIMITES,
  telefoneParaLer,
  type ServicoDoSite,
  type SiteDaOrganizacao,
  type TextosDoSite,
} from "@/lib/site/site";
import { cn } from "@/lib/utils";

const CARTAO = "grid min-w-0 gap-4 rounded-3xl border border-border bg-card p-5";
const CAMPO =
  "h-11 w-full rounded-xl border border-border bg-card px-3 text-base outline-hidden focus:border-primary/60 focus:ring-2 focus:ring-primary/20";

export function MeuSiteClient({
  slug,
  nome,
  logoUrl,
  temCor,
  site,
  servicos,
  agendar,
  politicaDePrivacidade,
  podeEditar,
  podeTrocarMarca,
  temAgendamento,
}: {
  slug: string;
  nome: string;
  logoUrl: string | null;
  temCor: boolean;
  site: SiteDaOrganizacao;
  servicos: ServicoDoSite[];
  agendar: { caminho: string; servicos: string[] } | null;
  politicaDePrivacidade: string | null;
  podeEditar: boolean;
  podeTrocarMarca: boolean;
  /** O plano da empresa tem a página de agendamento. */
  temAgendamento: boolean;
}) {
  const router = useRouter();
  const [ativo, setAtivo] = React.useState(site.ativo);
  const [textos, setTextos] = React.useState<TextosDoSite>({
    frase: site.frase,
    sobre: site.sobre,
    whatsapp: site.whatsapp ? telefoneParaLer(site.whatsapp) : "",
    endereco: site.endereco,
  });
  const [mudou, setMudou] = React.useState(false);
  const mudar = (parte: Partial<TextosDoSite>) => {
    setTextos((t) => ({ ...t, ...parte }));
    setMudou(true);
  };

  // Colocar no ar salva também o que está escrito: nada fica para trás.
  const salvar = useMutation({
    mutationFn: (no?: boolean) =>
      apiClient.patch("/api/v1/site", no === undefined ? textos : { ...textos, ativo: no }),
    onSuccess: (_r, no) => {
      setMudou(false);
      if (no !== undefined) setAtivo(no);
      toast.success(no === undefined ? "Site salvo." : no ? "Site no ar." : "Site fora do ar.");
      router.refresh();
    },
    onError: showApiError,
  });

  const previa = (
    <SiteDaEmpresa
      nome={nome}
      logoUrl={logoUrl}
      textos={{ ...textos, whatsapp: telefoneDoCliente(textos.whatsapp) ?? "" }}
      servicos={servicos}
      agendar={agendar}
      politicaDePrivacidade={politicaDePrivacidade}
      previa
    />
  );

  return (
    <>
      <CartaoDoLink
        data-testid="cartao-do-site"
        titulo="Seu site"
        texto={
          ativo
            ? "No ar: qualquer pessoa pode abrir, e o Google pode mostrar."
            : "Fora do ar: só você vê a prévia. Ao colocar no ar, qualquer pessoa pode abrir."
        }
        ativa={ativo}
        caminho={caminhoDoSite(slug)}
        trocando={salvar.isPending}
        aoTrocar={podeEditar ? (no) => salvar.mutate(no) : undefined}
      />

      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-2">
        <div className="grid min-w-0 gap-5">
          {podeEditar ? (
            <form
              className={CARTAO}
              onSubmit={(e) => {
                e.preventDefault();
                salvar.mutate(undefined);
              }}
            >
              <h2 className="text-lg font-semibold">O que o site diz</h2>
              <Campo rotulo="Frase de abertura">
                <input
                  className={CAMPO}
                  maxLength={LIMITES.frase}
                  placeholder="Ex.: Corte e barba com hora marcada"
                  value={textos.frase}
                  onChange={(e) => mudar({ frase: e.target.value })}
                />
              </Campo>
              <Campo rotulo="WhatsApp">
                <input
                  className={CAMPO}
                  type="tel"
                  inputMode="tel"
                  placeholder="(11) 90000-0000"
                  value={textos.whatsapp}
                  onChange={(e) =>
                    mudar({ whatsapp: proximoTelefone(textos.whatsapp, e.target.value) })
                  }
                />
              </Campo>
              <Campo rotulo="Endereço">
                <input
                  className={CAMPO}
                  maxLength={LIMITES.endereco}
                  placeholder="Rua, número, bairro e cidade"
                  value={textos.endereco}
                  onChange={(e) => mudar({ endereco: e.target.value })}
                />
              </Campo>
              <Campo rotulo="Sobre a empresa">
                <textarea
                  className={cn(CAMPO, "h-auto min-h-32 py-2.5")}
                  rows={5}
                  maxLength={LIMITES.sobre}
                  value={textos.sobre}
                  onChange={(e) => mudar({ sobre: e.target.value })}
                />
              </Campo>
              <p className="text-sm text-muted-foreground">O que ficar em branco não aparece.</p>
              <Button
                type="submit"
                className="h-11 w-full rounded-full"
                disabled={!mudou || salvar.isPending}
              >
                {salvar.isPending ? "Salvando…" : mudou ? "Salvar" : "Tudo salvo"}
              </Button>
            </form>
          ) : (
            <p className={cn(CARTAO, "text-sm text-muted-foreground")}>
              Quem edita o site é o gerente ou o administrador da empresa.
            </p>
          )}

          <section className={CARTAO}>
            <h2 className="text-lg font-semibold">De onde vem o resto</h2>
            <Origem
              titulo="Logo e cor"
              texto={
                logoUrl && temCor
                  ? "São os da sua empresa."
                  : `Falta ${[!logoUrl && "o logo", !temCor && "a cor"].filter(Boolean).join(" e ")}. ${podeTrocarMarca ? "Leva um minuto." : "Peça ao administrador."}`
              }
              link={
                podeTrocarMarca ? { href: "/app/settings/tenant", rotulo: "Trocar" } : undefined
              }
            />
            <Origem
              titulo="Serviços e preços"
              texto={
                servicos.length === 0
                  ? "Nenhum serviço ligado na Agenda."
                  : `${servicos.length === 1 ? "1 serviço ligado" : `${servicos.length} serviços ligados`} na Agenda.`
              }
              link={podeEditar ? { href: "/app/agenda", rotulo: "Abrir a Agenda" } : undefined}
            />
            {temAgendamento ? (
              <Origem
                titulo="Botão de agendar"
                texto={
                  !agendar
                    ? "Não aparece: a página de agendamento está fora do ar."
                    : agendar.servicos.length === 0
                      ? "Não aparece: nenhum serviço tem profissional com horário."
                      : "Aparece e leva para a página de agendamento."
                }
                link={
                  podeEditar && !agendar?.servicos.length
                    ? { href: "/app/agenda", rotulo: "Ligar na Agenda" }
                    : undefined
                }
              />
            ) : null}
          </section>
        </div>

        <section className={CARTAO} aria-label="Prévia do site">
          <h2 className="text-lg font-semibold">Prévia</h2>
          <div className="rounded-3xl bg-background p-3">{previa}</div>
        </section>
      </div>
    </>
  );
}

function Campo({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  return (
    <label className="grid gap-1.5 text-sm font-medium">
      {rotulo}
      {children}
    </label>
  );
}

function Origem({
  titulo,
  texto,
  link,
}: {
  titulo: string;
  texto: string;
  link?: { href: string; rotulo: string };
}) {
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-border px-4 py-3">
      <span className="min-w-0 flex-1 basis-44">
        <span className="block text-base font-medium">{titulo}</span>
        <span className="block text-sm text-muted-foreground">{texto}</span>
      </span>
      {link ? (
        <Button asChild variant="outline" className="h-11 rounded-full px-4">
          <Link href={link.href}>{link.rotulo}</Link>
        </Button>
      ) : null}
    </div>
  );
}
