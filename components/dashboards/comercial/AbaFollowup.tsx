"use client";

import {
  GradeDeKpis,
  GradeDeNumeros,
  Kpi,
  Painel,
  TabelaDeDados,
  Variacao,
  inteiro,
} from "@/components/dashboards/base";
import {
  COR_DO_PERDIDO,
  HorasDoDia,
  Legenda,
  LinhasDeBarra,
  SemDados,
  taxa,
} from "@/components/dashboards/comercial/graficos";
import type { DadosDoComercial } from "@/components/dashboards/comercial/tipos";
import { useT } from "@/hooks/i18n/useT";
import { formatarMinutos } from "@/lib/dashboards/atendimento";
import {
  ROTULO_DO_CANAL,
  TENTATIVAS_RECOMENDADAS,
  type FaixaDeTempo,
} from "@/lib/dashboards/comercial";

const parte = (n: number, d: number) => taxa(d > 0 ? (n / d) * 100 : null);
const umaCasa = (v: number | null) =>
  v === null ? "—" : v.toLocaleString("pt-BR", { maximumFractionDigits: 1 });

/** ABORDAGEM E FOLLOW-UP: a velocidade, a insistência, o canal e a hora que fazem o lead responder. */
export function AbaFollowup({ dados }: { dados: DadosDoComercial }) {
  const t = useT();
  const { atual: a, anterior: p, followup: f } = dados;
  const medidos = (l: readonly FaixaDeTempo[]) => l.reduce((s, x) => s + x.leads, 0);
  const abordados = medidos(dados.faixasDeAbordagem);
  const responderam = medidos(dados.faixasDeResposta);
  const comTentativa = dados.porTentativa.some((x) => x.receberam > 0);
  const totalDeTentativas = dados.porCanal.reduce((s, c) => s + c.tentativas, 0);
  // Só a hora com um mínimo de tentativas entra na escolha da melhor.
  const melhorHora = [...dados.porHora]
    .filter((h) => h.tentativas >= 5 && h.responderam > 0)
    .sort((x, y) => y.responderam / y.tentativas - x.responderam / x.tentativas)[0];

  return (
    <>
      <GradeDeKpis className="grid grid-cols-1 gap-3 min-[560px]:grid-cols-2 lg:grid-cols-4">
        <Kpi
          rotulo={t("Tempo até abordar")}
          valor={formatarMinutos(a.tempoAteAbordar)}
          destaque
          variacao={
            <Variacao atual={a.tempoAteAbordar} anterior={p.tempoAteAbordar} menorEMelhor />
          }
          apoio={`${taxa(a.abordadosEm5min)} ${t("em até 5 min")} · ${t("média")} ${formatarMinutos(a.tempoAteAbordarMedio)}`}
        />
        <Kpi
          rotulo={t("Até uma pessoa chamar")}
          valor={formatarMinutos(a.tempoAtePessoa)}
          variacao={<Variacao atual={a.tempoAtePessoa} anterior={p.tempoAtePessoa} menorEMelhor />}
          apoio={t("Sem contar mensagem automática nem IA")}
        />
        <Kpi
          rotulo={t("Tempo até o lead responder")}
          valor={formatarMinutos(a.tempoAteResposta)}
          variacao={
            <Variacao atual={a.tempoAteResposta} anterior={p.tempoAteResposta} menorEMelhor />
          }
          apoio={`${t("Depois do cadastro")} · ${t("média")} ${formatarMinutos(a.tempoAteRespostaMedio)}`}
        />
        <Kpi
          rotulo={t("Tentativas por lead")}
          valor={umaCasa(a.tentativasPorLead)}
          variacao={<Variacao atual={a.tentativasPorLead} anterior={p.tentativasPorLead} />}
          apoio={`${inteiro(a.tentativas)} ${t("no total")} · ${t("recomendado")}: ${TENTATIVAS_RECOMENDADAS}`}
        />
      </GradeDeKpis>

      <Painel titulo={t("Disciplina do follow-up")} nota={t("Situação agora")}>
        <GradeDeNumeros
          itens={[
            { rotulo: t("Sem nenhuma abordagem"), valor: inteiro(a.leads - a.abordados) },
            { rotulo: t("Esperando a nossa resposta"), valor: inteiro(f.esperandoRetorno) },
            { rotulo: t("Próximo passo atrasado"), valor: inteiro(f.vencidos) },
            { rotulo: t("Sem próximo passo"), valor: inteiro(f.semProximoPasso) },
            { rotulo: t("Desistimos cedo"), valor: inteiro(f.desistimosCedo) },
            { rotulo: t("Escreveram primeiro"), valor: inteiro(f.escreveramPrimeiro) },
            { rotulo: t("Chegaram fora do horário"), valor: inteiro(f.foraDoHorario) },
            { rotulo: t("Avançaram sem ação registrada"), valor: inteiro(f.semRegistro) },
          ]}
        />
        <p className="mt-3 text-sm text-muted-foreground">
          {t(
            "Conta como tentativa a ação registrada no lead (ligação, mensagem, e-mail) e o que saiu pelo WhatsApp do CRM. Várias mensagens no mesmo dia são uma tentativa só.",
          )}
        </p>
      </Painel>

      <div className="grid gap-4 xl:grid-cols-2">
        <Painel titulo={t("Velocidade da abordagem × resposta")} nota={t("Primeira abordagem")}>
          {abordados === 0 ? (
            <SemDados>{t("Nenhuma abordagem registrada nos leads deste período.")}</SemDados>
          ) : (
            <div className="grid gap-4">
              <Legenda
                itens={[
                  { rotulo: t("Responderam"), cor: "bg-primary" },
                  { rotulo: t("Não responderam"), cor: "bg-primary/25" },
                ]}
              />
              <LinhasDeBarra
                linhas={dados.faixasDeAbordagem.map((x) => ({
                  id: x.id,
                  rotulo: x.rotulo,
                  valor: `${parte(x.responderam, x.leads)}`,
                  detalhe: `${inteiro(x.responderam)} ${t("de")} ${inteiro(x.leads)} ${t("responderam")} · ${inteiro(x.agendaram)} ${t("agendaram")} · ${inteiro(x.vendas)} ${t("compraram")}`,
                  segmentos: [
                    { rotulo: t("Responderam"), valor: x.responderam, cor: "bg-primary" },
                    {
                      rotulo: t("Não responderam"),
                      valor: x.leads - x.responderam,
                      cor: "bg-primary/25",
                    },
                  ],
                }))}
              />
            </div>
          )}
        </Painel>

        <Painel titulo={t("Em qual tentativa o lead responde")} nota={t("E onde a equipe para")}>
          {!comTentativa ? (
            <SemDados>{t("Nenhuma tentativa registrada nos leads deste período.")}</SemDados>
          ) : (
            <div className="grid gap-4">
              <Legenda
                itens={[
                  { rotulo: t("Responderam nesta"), cor: "bg-primary" },
                  { rotulo: t("Seguiram para a próxima"), cor: "bg-primary/25" },
                  { rotulo: t("Paramos aqui, sem resposta"), cor: COR_DO_PERDIDO },
                ]}
              />
              <LinhasDeBarra
                linhas={dados.porTentativa.map((x) => ({
                  id: String(x.numero),
                  rotulo: `${x.numero}ª ${t("tentativa")}${x.ouMais ? ` ${t("ou mais")}` : ""}`,
                  valor: parte(x.responderam, x.receberam),
                  detalhe: `${inteiro(x.receberam)} ${t("receberam")} · ${inteiro(x.responderam)} ${t("responderam")} · ${inteiro(x.pararam)} ${t("ficaram por aqui")}`,
                  segmentos: [
                    { rotulo: t("Responderam nesta"), valor: x.responderam, cor: "bg-primary" },
                    {
                      rotulo: t("Seguiram para a próxima"),
                      valor: Math.max(0, x.receberam - x.responderam - x.pararam),
                      cor: "bg-primary/25",
                    },
                    {
                      rotulo: t("Paramos aqui, sem resposta"),
                      valor: x.pararam,
                      cor: COR_DO_PERDIDO,
                    },
                  ],
                }))}
              />
            </div>
          )}
        </Painel>

        <Painel titulo={t("Quanto tempo o lead leva para responder")} nota={t("Desde o cadastro")}>
          {responderam === 0 ? (
            <SemDados>{t("Ainda não há resposta com hora registrada neste período.")}</SemDados>
          ) : (
            <LinhasDeBarra
              linhas={dados.faixasDeResposta.map((x) => ({
                id: x.id,
                rotulo: x.rotulo,
                valor: inteiro(x.leads),
                detalhe: `${parte(x.leads, responderam)} ${t("das respostas")}`,
                segmentos: [{ rotulo: x.rotulo, valor: x.leads, cor: "bg-primary" }],
              }))}
            />
          )}
        </Painel>

        <Painel
          titulo={t("Melhor hora para tentar")}
          nota={
            melhorHora
              ? `${t("Mais resposta às")} ${melhorHora.hora}h (${parte(melhorHora.responderam, melhorHora.tentativas)})`
              : t("Hora da empresa")
          }
        >
          {totalDeTentativas === 0 ? (
            <SemDados>{t("Nenhuma tentativa registrada nos leads deste período.")}</SemDados>
          ) : (
            <div className="grid gap-4">
              <Legenda
                itens={[
                  { rotulo: t("Tentativas"), cor: "bg-primary/25" },
                  { rotulo: t("Geraram resposta"), cor: "bg-primary" },
                ]}
              />
              <HorasDoDia
                horas={dados.porHora}
                rotuloDaTentativa={t("Tentativas")}
                rotuloDaResposta={t("Geraram resposta")}
              />
              <TabelaDeDados
                colunas={[
                  { titulo: t("Canal") },
                  { titulo: t("Tentativas") },
                  { titulo: t("Leads") },
                  { titulo: t("Responderam") },
                  { titulo: t("Taxa") },
                ]}
                linhas={dados.porCanal.map((c) => [
                  t(ROTULO_DO_CANAL[c.canal]),
                  inteiro(c.tentativas),
                  inteiro(c.leads),
                  inteiro(c.responderam),
                  parte(c.responderam, c.leads),
                ])}
              />
            </div>
          )}
        </Painel>
      </div>
    </>
  );
}
