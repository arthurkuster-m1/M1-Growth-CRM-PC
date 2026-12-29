/**
 * AS MENSAGENS DA AGENDA NO ESSENCIAL, a parte sem banco: o aviso de horário marcado e o lembrete
 * que pede confirmação.
 *
 * Mora em `organizations.settings.mensagens_da_agenda` e nasce DESLIGADA: mensagem para cliente não
 * se desfaz, então só sai depois que alguém da empresa liga. O lembrete é copiado para os serviços
 * (`calendar_event_types.reminder_*`), que é onde a rotina de lembretes lê.
 */
import { z } from "zod";

import { LEMBRETE_MAX_MINUTOS, LEMBRETE_MIN_MINUTOS } from "@/lib/agenda/lembretes";

const CHAVE = "mensagens_da_agenda";

export const ANTECEDENCIAS = [
  { minutos: 1440, rotulo: "1 dia antes" },
  { minutos: 180, rotulo: "3 horas antes" },
  { minutos: 60, rotulo: "1 hora antes" },
] as const;

export const VARIAVEIS = [
  { chave: "primeiro_nome", rotulo: "Nome do cliente" },
  { chave: "tipo", rotulo: "Serviço" },
  { chave: "quando", rotulo: "Dia e hora" },
  { chave: "empresa", rotulo: "Nome da empresa" },
] as const;

export const TEXTO_DA_CONFIRMACAO =
  "Oi, {{primeiro_nome}}! Seu horário na {{empresa}} está marcado: {{tipo}}, {{quando}}.\n\nPrecisa mudar? É só responder aqui.";
export const TEXTO_DO_LEMBRETE =
  "Oi, {{primeiro_nome}}! Passando para lembrar do seu horário na {{empresa}}: {{tipo}}, {{quando}}.";

/** Vai sempre no fim do lembrete: é o que `resposta-de-confirmacao.ts` sabe ler. */
export const PEDIDO_DE_RESPOSTA =
  "Responda com o número:\n1 - Confirmo\n2 - Quero remarcar\n3 - Quero cancelar";

/** Folga para o pedido de resposta caber no texto do serviço (1000 letras). */
const TEXTO_MAXIMO = 800;
const texto = z.string().trim().min(1, "Escreva a mensagem.").max(TEXTO_MAXIMO);

export const mensagensSchema = z
  .object({
    confirmacao: z.object({ ligada: z.boolean(), texto }).strict(),
    lembrete: z
      .object({
        ligado: z.boolean(),
        antecedencias: z
          .array(z.number().int().min(LEMBRETE_MIN_MINUTOS).max(LEMBRETE_MAX_MINUTOS))
          .min(1, "Escolha quando o lembrete sai.")
          .max(3),
        texto,
      })
      .strict(),
  })
  .strict();
export type MensagensDaAgenda = z.infer<typeof mensagensSchema>;

export const MENSAGENS_PADRAO: MensagensDaAgenda = {
  confirmacao: { ligada: false, texto: TEXTO_DA_CONFIRMACAO },
  lembrete: { ligado: false, antecedencias: [1440], texto: TEXTO_DO_LEMBRETE },
};

const objeto = (v: unknown): Record<string, unknown> =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};

/** `null` = a empresa nunca salvou (ou o que está gravado não se lê): nada sai. */
export function lerMensagens(settings: unknown): MensagensDaAgenda | null {
  const lido = mensagensSchema.safeParse(objeto(settings)[CHAVE]);
  return lido.success ? lido.data : null;
}

export function comMensagens(settings: unknown, m: MensagensDaAgenda): Record<string, unknown> {
  return { ...objeto(settings), [CHAVE]: m };
}

/** O lembrete na língua dos serviços: o mesmo texto em todos os horários escolhidos. */
export function camposDoLembrete({ lembrete }: MensagensDaAgenda) {
  const [principal = 1440, ...extras] = [...new Set(lembrete.antecedencias)].sort((a, b) => b - a);
  const corpo = `${lembrete.texto}\n\n${PEDIDO_DE_RESPOSTA}`;
  return {
    reminder_enabled: lembrete.ligado,
    reminder_minutes_before: principal,
    reminder_extra_offsets_minutes: extras,
    reminder_body: corpo,
    reminder_bodies: Object.fromEntries(extras.map((m) => [String(m), corpo])),
  };
}

/** Cliente sem nome: "Oi, !" vira "Oi!". */
export const semNomeVazio = (mensagem: string) => mensagem.replace(/,[ \t]*(?=[!.?,])/g, "");

/** Troca `{{variável}}` pelo dado. Nome desconhecido fica no texto, para quem digitou ver o erro. */
export function preencherMensagem(molde: string, dados: Record<string, string>): string {
  const mensagem = molde.replace(
    /\{\{\s*([a-zA-Z_]+)\s*\}\}/g,
    (literal, chave: string) => dados[chave.toLowerCase()] ?? literal,
  );
  return dados.primeiro_nome ? mensagem : semNomeVazio(mensagem);
}

/** "terça-feira, 29/12 às 10:30", no fuso da empresa. */
export function quandoPorExtenso(inicio: Date, fuso: string, idioma: string): string {
  const parte = (opcoes: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(idioma, { ...opcoes, timeZone: fuso }).format(inicio);
  const dia = parte({ weekday: "long", day: "2-digit", month: "2-digit" });
  return `${dia} às ${parte({ hour: "2-digit", minute: "2-digit", hourCycle: "h23" })}`;
}
