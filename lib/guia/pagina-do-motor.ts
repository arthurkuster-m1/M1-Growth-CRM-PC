/**
 * A PÁGINA DO MOTOR NA ESTRATÉGIA — quando a agência liga um motor de aquisição no Guia, nasce uma
 * subpágina de "Geração de demanda" (Estratégia › Estratégia de marketing) com o rascunho do plano
 * do motor: meta, verba, janela de medição e as ações dele. Funções PURAS; a gravação está em
 * `pagina-do-motor-guardado.ts`. Nunca publica: a agência revisa e publica, e então o passo
 * "Estratégia de marketing" (P50) passa a contar como feito.
 */
import { formatCentsBRL } from "@/lib/money";
import { chaveDeSubpagina } from "@/lib/marketing/modulos";
import { ACOES, MOTORES, type MotorId } from "./trilha";
import type { Bloco } from "@/lib/marketing/blocos";

/** O id da subpágina (4 a 12 letras e números): o próprio id do motor, salvo os que passam de 12. */
const ID_CURTO: Partial<Record<MotorId, string>> = { influenciadores: "influencers" };
export const idDaPaginaDoMotor = (motor: MotorId): string => ID_CURTO[motor] ?? motor;

export const chaveDaPaginaDoMotor = (motor: MotorId): string =>
  chaveDeSubpagina("estrategia-de-marketing", "estrategia", idDaPaginaDoMotor(motor));

export const tituloDaPaginaDoMotor = (motor: MotorId): string =>
  `Estratégia: ${MOTORES.find((m) => m.id === motor)?.nome ?? motor}`;

export interface DadosDoMotor {
  meta: string;
  verbaTesteCents: number | null;
  janelaDias: number;
}

export function blocosDoMotor(motor: MotorId, d: DadosDoMotor): Bloco[] {
  const nome = MOTORES.find((m) => m.id === motor)?.nome ?? motor;
  const acoes = ACOES.filter((x) => x.motor === motor).map((x) =>
    `Fase ${x.fase} · ${x.titulo}`.slice(0, 200),
  );
  const blocos: Bloco[] = [
    {
      id: "m0",
      tipo: "destaque",
      tom: "atencao",
      texto:
        "Rascunho criado pelo Guia ao ligar este motor. Revise e publique para o cliente ver. Ao publicar, o passo “Estratégia de marketing” conta como feito.",
    },
    { id: "m1", tipo: "titulo", nivel: 2, texto: `${nome}: o plano` },
    { id: "m2", tipo: "titulo", nivel: 3, texto: "Meta do teste" },
    { id: "m3", tipo: "texto", texto: d.meta },
    { id: "m4", tipo: "titulo", nivel: 3, texto: "Verba e prazo de medição" },
    {
      id: "m5",
      tipo: "lista",
      estilo: "marcadores",
      itens: [
        d.verbaTesteCents === null
          ? "Verba de teste: a definir"
          : `Verba de teste: ${formatCentsBRL(d.verbaTesteCents)}`,
        `Janela de medição: ${d.janelaDias} dias`,
      ],
    },
    { id: "m6", tipo: "titulo", nivel: 3, texto: "Como vamos medir" },
    {
      id: "m7",
      tipo: "lista",
      estilo: "marcadores",
      itens: ["Leads gerados", "Custo por lead (CPL)", "Vendas e custo por venda (CAC)"],
    },
  ];
  if (acoes.length > 0) {
    blocos.push(
      { id: "m8", tipo: "titulo", nivel: 3, texto: "Ações deste motor" },
      { id: "m9", tipo: "lista", estilo: "marcadores", itens: acoes.slice(0, 40) },
    );
  }
  return blocos;
}
