"use client";

import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { BlocoRecolhivel } from "@/components/agenda/BlocoRecolhivel";
import { CompromissosDoLead } from "@/components/agenda/CompromissosDoLead";
import { BotaoWhatsApp } from "@/components/clientes/BotaoWhatsApp";
import { CelulaDeEtiquetas } from "@/components/clientes/CelulaDeEtiquetas";
import { CascaDaFicha } from "@/components/clientes/CascaDaFicha";
import { MenuDaFichaUnica } from "@/components/clientes/MenuDaFichaUnica";
import { AnotacoesDoLead } from "@/components/contacts/ficha/AnotacoesDoLead";
import { AvisoDeNaoSalvoProvider } from "@/components/contacts/ficha/AvisoDeNaoSalvo";
import { BlocoDaFicha, EstiloDosBlocos } from "@/components/contacts/ficha/BlocoDaFicha";
import { CadastroDoLead } from "@/components/contacts/ficha/CadastroDoLead";
import { CampoInline } from "@/components/contacts/ficha/CampoInline";
import { CamposPersonalizadosDoLead } from "@/components/contacts/ficha/CamposPersonalizadosDoLead";
import { dataBr, reais, telefoneNaTela } from "@/components/crm-simples/pecas";
import { RegistrarVenda } from "@/components/crm-simples/RegistrarVenda";
import { VendasDoClienteSimples } from "@/components/crm-simples/VendasDoClienteSimples";
import { AbrirConversaDoLead } from "@/components/kanban/AbrirConversaDoLead";
import { telefoneE164 } from "@/components/leads/FichaDoLead";
import { Etiqueta } from "@/components/motor/Etiqueta";
import { useAuth } from "@/hooks/auth/AuthProvider";
import { useContact } from "@/hooks/contacts/useContact";
import { useUpdateContact } from "@/hooks/contacts/useUpdateContact";
import { useClienteSimples } from "@/hooks/crm/useClientesSimples";
import { abrirNovoCompromisso } from "@/lib/agenda/abrir-novo";
import { ROLE_RANK } from "@/lib/auth/types";
import { haQuantoTempo } from "@/lib/crm/clientes-simples";
import { origemDoContato } from "@/lib/leads/origem-do-contato";
import type { Contact } from "@/lib/types/contacts";
import { CalendarBlank, ChatCircle, CurrencyDollar, NotePencil } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

export type AbaDaFichaSimples = "atendimento" | "vendas" | "dados";
const ABAS: ReadonlyArray<{ id: AbaDaFichaSimples; rotulo: string }> = [
  { id: "atendimento", rotulo: "Atendimento" },
  { id: "vendas", rotulo: "Vendas" },
  { id: "dados", rotulo: "Dados" },
];

const BOTAO =
  "inline-flex h-14 min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl border bg-card px-2 text-sm font-medium hover:bg-secondary sm:h-11 sm:flex-row sm:gap-1.5 sm:px-3";

interface Props {
  contactId: string;
  abaInicial?: AbaDaFichaSimples;
  /** O lugar deste cliente na lista da tela, para ir ao próximo e voltar sem fechar a ficha. */
  navegacao?: {
    posicao: number;
    total: number;
    aoIr: (passo: 1 | -1, aba: AbaDaFichaSimples) => void;
  };
  /** As tags que a empresa já usa, oferecidas ao adicionar uma. */
  sugestoesDeTags?: readonly string[];
  aoFechar: () => void;
}

/**
 * A FICHA DO CLIENTE no plano Essencial: o mesmo pop-up da Ficha única, com as mesmas setas, e só o que
 * um pequeno negócio usa. Nada de funil, etapa, cadência ou campanha: os horários, as anotações, as
 * vendas e o cadastro.
 */
export function FichaSimples(props: Props) {
  return (
    <AvisoDeNaoSalvoProvider>
      <FichaAberta {...props} />
    </AvisoDeNaoSalvoProvider>
  );
}

function FichaAberta({
  contactId,
  abaInicial = "atendimento",
  navegacao,
  sugestoesDeTags = [],
  aoFechar,
}: Props) {
  const contato = useContact(contactId);
  const contact = contato.data?.data;
  const { activeOrg } = useAuth();
  const vendas = Boolean(activeOrg && ROLE_RANK[activeOrg.role] >= ROLE_RANK.agent);
  const abas = ABAS.filter((a) => a.id !== "vendas" || vendas);
  const [aba, setAba] = useState<AbaDaFichaSimples>(
    abas.some((a) => a.id === abaInicial) ? abaInicial : "atendimento",
  );

  return (
    <CascaDaFicha
      nome={contact ? nomeDe(contact) : "Cliente"}
      descricao="Tudo do cliente: horários, anotações, vendas e dados."
      navegacao={navegacao && { ...navegacao, aoIr: (passo) => navegacao.aoIr(passo, aba) }}
      aoFechar={aoFechar}
    >
      {contato.isError ? (
        <div className="m-4 mt-16 rounded-2xl border bg-card p-4 text-sm text-error-fg">
          Não foi possível abrir a ficha. Feche e tente de novo.
        </div>
      ) : !contact ? (
        <div className="grid gap-3 p-4 pt-16" aria-busy="true" aria-label="Carregando">
          <div className="h-24 animate-pulse rounded-2xl bg-secondary" />
          <div className="h-12 animate-pulse rounded-2xl bg-secondary" />
          <div className="h-64 animate-pulse rounded-2xl bg-secondary" />
        </div>
      ) : (
        <Corpo
          contact={contact}
          abas={abas}
          aba={aba}
          aoMudarAba={setAba}
          comNavegacao={Boolean(navegacao)}
          sugestoesDeTags={sugestoesDeTags}
        />
      )}
    </CascaDaFicha>
  );
}

const nomeDe = (c: Contact) =>
  c.name ?? c.display_name ?? (c.phone_number ? telefoneNaTela(c.phone_number) : "Sem nome");

function Corpo({
  contact,
  abas,
  aba,
  aoMudarAba,
  comNavegacao,
  sugestoesDeTags,
}: {
  contact: Contact;
  abas: typeof ABAS;
  aba: AbaDaFichaSimples;
  aoMudarAba: (aba: AbaDaFichaSimples) => void;
  comNavegacao: boolean;
  sugestoesDeTags: readonly string[];
}) {
  const queryClient = useQueryClient();
  const { user, activeOrg } = useAuth();
  const contactId = contact.id;
  const posto = activeOrg ? ROLE_RANK[activeOrg.role] : 0;
  const plataforma = user.is_platform_admin && !user.support;
  const soLeitura = contact.is_anonymized || user.support?.access_mode === "support_readonly";
  const podeEditar = !soLeitura && posto >= ROLE_RANK.agent;
  const podeGerir = !soLeitura && (plataforma || posto >= ROLE_RANK.manager);
  const ehAdmin = !soLeitura && (plataforma || posto >= ROLE_RANK.admin);

  const atualizar = useUpdateContact(contactId);
  const resumo = useClienteSimples(contactId);
  const [vendendo, setVendendo] = useState(false);
  /** A anotação foi pedida pelo botão do alto: o campo de escrever aparece aberto. */
  const [pedidoDeNota, setPedidoDeNota] = useState(false);
  // Aba já visitada fica montada (escondida): o que foi digitado não se perde ao trocar.
  const [visitadas, setVisitadas] = useState<ReadonlySet<AbaDaFichaSimples>>(new Set([aba]));
  const anotacoes = useRef<HTMLDivElement>(null);
  const irPara = (nova: AbaDaFichaSimples) => {
    setVisitadas((v) => new Set([...v, nova]));
    aoMudarAba(nova);
  };
  useEffect(() => {
    if (pedidoDeNota) anotacoes.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [pedidoDeNota]);

  const nome = nomeDe(contact);
  const telefone = contact.phone_number;
  const cliente = resumo.data?.clientes[0];
  const hoje = resumo.data?.hoje;

  async function gravar(corpo: Record<string, unknown>): Promise<boolean> {
    try {
      await atualizar.mutateAsync(corpo);
      await queryClient.invalidateQueries({ queryKey: ["clientes"] });
      return true;
    } catch {
      return false; // o hook já avisou
    }
  }

  const painel = (id: AbaDaFichaSimples, conteudo: () => ReactNode) =>
    visitadas.has(id) || aba === id ? (
      <div
        role="tabpanel"
        aria-label={ABAS.find((a) => a.id === id)!.rotulo}
        hidden={aba !== id}
        data-testid={`ficha-${id}`}
        className={cn("min-w-0 grid-cols-[minmax(0,1fr)] gap-4 p-4 sm:p-6", aba === id && "grid")}
      >
        {conteudo()}
      </div>
    ) : null;

  return (
    <div
      className="relative min-h-0 flex-1 overflow-x-hidden overflow-y-auto"
      data-testid="ficha-simples"
    >
      {/* O nome fica sempre à vista; o X do pop-up e as setas moram no canto desta faixa. */}
      <div
        className={cn(
          "sticky top-0 z-30 flex h-14 items-center gap-2 bg-background pr-12 pl-4 sm:pl-6",
          comNavegacao && "pr-38 sm:pr-56",
        )}
      >
        <CampoInline
          valor={nome}
          placeholder="Adicionar nome"
          rotulo="Nome"
          podeEditar={podeEditar}
          classeDoTexto="text-lg font-bold text-foreground"
          className="max-w-full min-w-0"
          aoSalvar={(novo) => (novo ? gravar({ name: novo }) : false)}
        />
        {contact.is_blocked ? <Etiqueta cor="red">Bloqueado</Etiqueta> : null}
        {contact.is_anonymized ? <Etiqueta cor="red">Dados apagados</Etiqueta> : null}
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-3 px-4 pb-4 sm:px-6">
        <div className="grid gap-3 rounded-2xl border bg-card p-3 sm:grid-cols-2 sm:p-4">
          <div className="grid min-w-0 content-start gap-1">
            <CampoInline
              valor={telefone ? telefoneNaTela(telefone) : ""}
              placeholder="Adicionar telefone"
              rotulo="Telefone"
              type="tel"
              inputMode="tel"
              podeEditar={podeEditar}
              className="max-w-full"
              aoSalvar={(novo) => {
                const fone = telefoneE164(novo);
                return fone ? gravar({ phone_number: fone }) : false;
              }}
            />
            <CampoInline
              valor={contact.email ?? ""}
              placeholder="Adicionar e-mail"
              rotulo="E-mail"
              type="email"
              inputMode="email"
              podeEditar={podeEditar}
              classeDoTexto="break-all"
              className="max-w-full"
              aoSalvar={(novo) => (novo ? gravar({ email: novo }) : false)}
            />
          </div>
          <dl className="grid min-w-0 grid-cols-2 content-start gap-3 text-sm">
            <Linha rotulo="Última visita">
              {!cliente || !hoje
                ? "—"
                : cliente.ultima_visita
                  ? `${haQuantoTempo(cliente.ultima_visita, hoje)} (${dataBr(cliente.ultima_visita)})`
                  : "Ainda não veio"}
            </Linha>
            <Linha rotulo="Próximo horário">
              {cliente?.proximo_horario
                ? quando(cliente.proximo_horario, activeOrg?.timezone)
                : "Nenhum marcado"}
            </Linha>
            {podeEditar && cliente ? (
              <>
                <Linha rotulo="Já gastou">{reais(cliente.pago_cents)}</Linha>
                <Linha rotulo="Falta pagar">
                  {cliente.em_aberto_cents > 0 ? reais(cliente.em_aberto_cents) : "Nada"}
                </Linha>
              </>
            ) : null}
          </dl>
        </div>

        <div
          className="grid grid-cols-3 gap-2 sm:flex sm:flex-wrap"
          role="group"
          aria-label="Ações"
        >
          {telefone ? (
            <BotaoWhatsApp
              telefone={telefone}
              dados={{ nome, produto: "", campanha: "", responsavel: "" }}
              className="mx-0 h-14 sm:h-11 [&>a]:h-full [&>a]:flex-1 [&>a]:justify-center [&>a]:rounded-l-xl [&>a]:bg-card [&>a]:text-sm [&>a]:max-sm:flex-col [&>a]:max-sm:gap-0.5 [&>a]:max-sm:px-1 [&>button]:h-full [&>button]:rounded-r-xl [&>button]:bg-card"
            />
          ) : null}
          {contact.conversa ? (
            <Link href={`/app/inbox?id=${contact.conversa.id}`} className={BOTAO}>
              <ChatCircle size={18} aria-hidden />
              <span>Inbox{contact.conversa.unread > 0 ? ` (${contact.conversa.unread})` : ""}</span>
            </Link>
          ) : telefone && podeEditar ? (
            <span className="grid [&_button]:mt-0 [&_button]:h-14 [&_button]:w-full [&_button]:justify-center [&_button]:rounded-xl [&_button]:border [&_button]:bg-card [&_button]:px-2 [&_button]:text-sm [&_button]:font-medium sm:[&_button]:h-11 sm:[&_button]:px-3">
              <AbrirConversaDoLead contactId={contactId} phone={telefone} variante="botao" />
            </span>
          ) : null}
          {podeEditar ? (
            <>
              <button
                type="button"
                className={BOTAO}
                onClick={() => abrirNovoCompromisso({ contactId })}
              >
                <CalendarBlank size={18} aria-hidden />
                Agendar
              </button>
              <button
                type="button"
                className={BOTAO}
                disabled={!hoje}
                onClick={() => setVendendo(true)}
              >
                <CurrencyDollar size={18} aria-hidden />
                Venda
              </button>
              <button
                type="button"
                className={BOTAO}
                onClick={() => {
                  irPara("atendimento");
                  setPedidoDeNota(true);
                }}
              >
                <NotePencil size={18} aria-hidden />
                Anotação
              </button>
              <MenuDaFichaUnica
                contact={contact}
                nome={nome}
                podeEditar={podeEditar}
                podeGerir={podeGerir}
                ehAdmin={ehAdmin}
                simples
                classeDoBotao={BOTAO}
              />
            </>
          ) : null}
        </div>
      </div>

      <div
        role="tablist"
        aria-label="Partes da ficha"
        className="sticky top-14 z-20 flex border-b bg-background px-2 sm:px-6"
      >
        {abas.map((a) => (
          <button
            key={a.id}
            type="button"
            role="tab"
            aria-selected={aba === a.id}
            onClick={() => irPara(a.id)}
            className={cn(
              "-mb-px h-12 min-w-0 flex-1 border-b-2 px-1 text-sm font-medium sm:flex-none sm:px-4",
              aba === a.id
                ? "border-primary font-bold text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {a.rotulo}
          </button>
        ))}
      </div>

      {painel("atendimento", () => (
        <EstiloDosBlocos.Provider value="cartao">
          <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-2">
            <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
              <BlocoDaFicha titulo="Horários">
                <CompromissosDoLead contactId={contactId} semBotao />
              </BlocoDaFicha>
              <BlocoDaFicha titulo="Tags">
                <CelulaDeEtiquetas
                  tags={contact.tags}
                  sugestoes={sugestoesDeTags}
                  podeEditar={podeEditar}
                  rotulo="Tags do cliente"
                  semTagsDoFunil
                  vazio={podeEditar ? "Adicionar tag" : "Nenhuma tag"}
                  className="min-h-11 rounded-xl border"
                  aoMudar={(tags) => void gravar({ tags })}
                />
              </BlocoDaFicha>
            </div>
            <div ref={anotacoes} className="min-w-0">
              <BlocoDaFicha titulo="Anotações">
                <AnotacoesDoLead
                  contactId={contactId}
                  podeEditar={podeEditar}
                  semBloco
                  semNova={!pedidoDeNota}
                  aoAdicionar={() => setPedidoDeNota(false)}
                />
              </BlocoDaFicha>
            </div>
          </div>
        </EstiloDosBlocos.Provider>
      ))}

      {painel("vendas", () => (
        <VendasDoClienteSimples contactId={contactId} nome={nome} podeEditar={podeEditar} />
      ))}

      {painel("dados", () => (
        <>
          <EstiloDosBlocos.Provider value="cartao">
            <CadastroDoLead
              contact={contact}
              origem={origemDoContato(contact.source_metadata, contact.source)}
              podeEditar={podeEditar}
              camposDefinidos={[]}
              clientesLigado={activeOrg?.cliente_pela_agenda === true}
              podeGerirCategorias={podeGerir}
              blocos={["cadastro"]}
            />
          </EstiloDosBlocos.Provider>
          <BlocoRecolhivel titulo="Outras informações">
            <div className="grid gap-3">
              <CamposPersonalizadosDoLead
                contact={contact}
                camposDefinidos={[]}
                podeEditar={podeEditar}
              />
            </div>
          </BlocoRecolhivel>
        </>
      ))}

      {vendendo && hoje ? (
        <RegistrarVenda
          cliente={{ id: contactId, nome }}
          hoje={hoje}
          aoFechar={() => setVendendo(false)}
        />
      ) : null}
    </div>
  );
}

const quando = (iso: string, fuso?: string | null) =>
  new Date(iso).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: fuso ?? undefined,
  });

function Linha({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-muted-foreground">{rotulo}</dt>
      <dd className="font-semibold [overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}
