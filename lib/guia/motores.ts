/**
 * A RECOMENDAÇÃO DE MOTORES — função PURA: das respostas da Fase 0 (nicho, ticket, verba, como o lead
 * chega, quem aceita aparecer, quantos compradores dá para listar, se a oferta já vende) sai a lista
 * dos motores de aquisição em ordem, com o MOTIVO de cada ponto. É uma sugestão para começar a
 * conversa, nunca uma regra: a agência liga os motores que quiser (docs/PLANO-TRILHA-FASE-0-E-1-M1.md).
 *
 * Os pesos são um ponto de partida a calibrar com casos reais. Duas regras valem mais que a soma:
 * oferta que ainda não vende tira o tráfego pago da frente, e sem verba o pago nem entra.
 */
import { MOTORES, type MotorId } from "./trilha";
import {
  contextoDasRespostas,
  respondida,
  ticketDoCarroChefe,
  type RespostasDaFase0,
} from "./onboarding";

export interface PontuacaoDoMotor {
  motor: MotorId;
  pontos: number;
  /** Por que o motor subiu ou desceu, na ordem em que as regras bateram. */
  motivos: string[];
}

export interface RecomendacaoDeMotores {
  /** Só os motores com pontuação positiva, do melhor para o pior. */
  ranking: PontuacaoDoMotor[];
  /** O motor para começar. `null` quando as respostas ainda não dizem nada. */
  principal: MotorId | null;
  /** Para a Fase 3, quando o principal estiver estável (só se também pontuou). */
  segundo: MotorId | null;
  avisos: string[];
  /** Respostas que entraram na conta; poucas = recomendação fraca. */
  respostasUsadas: number;
}

type Regra = Partial<Record<MotorId, number>>;

const lista = (r: RespostasDaFase0, id: string): string[] => {
  const v = r[id]?.valor;
  return respondida(r[id]) && Array.isArray(v) ? (v as string[]) : [];
};
const texto = (r: RespostasDaFase0, id: string): string | null => {
  const v = r[id]?.valor;
  return respondida(r[id]) && typeof v === "string" ? v : null;
};
const centavos = (r: RespostasDaFase0, id: string): number | null => {
  const v = r[id]?.valor;
  return respondida(r[id]) && typeof v === "number" ? v : null;
};

export function recomendarMotores(respostas: RespostasDaFase0): RecomendacaoDeMotores {
  const pontos = new Map<MotorId, number>(MOTORES.map((m) => [m.id, 0]));
  const motivos = new Map<MotorId, string[]>(MOTORES.map((m) => [m.id, []]));
  const avisos: string[] = [];
  let usadas = 0;

  const aplicar = (regra: Regra, motivo: string) => {
    for (const [motor, delta] of Object.entries(regra) as Array<[MotorId, number]>) {
      pontos.set(motor, (pontos.get(motor) ?? 0) + delta);
      motivos.get(motor)?.push(`${delta > 0 ? "+" : ""}${delta} ${motivo}`);
    }
  };

  // ticket médio do carro-chefe (G6)
  const ticket = ticketDoCarroChefe(respostas);
  if (ticket !== null) {
    usadas++;
    if (ticket <= 30_000)
      aplicar({ pago: 2, organico: 2, fria: -2, quente: -1 }, "ticket baixo: precisa de volume");
    else if (ticket <= 300_000)
      aplicar({ pago: 2, busca: 1, quente: 1, organico: 1 }, "ticket médio");
    else if (ticket <= 2_000_000)
      aplicar({ fria: 2, quente: 2, pago: 1, organico: 1 }, "ticket alto: vale abordar um a um");
    else aplicar({ fria: 3, quente: 3, pago: -1 }, "ticket muito alto: venda de relacionamento");
  }

  // verba mensal disponível (K9)
  const verba = centavos(respostas, "K9");
  if (verba !== null) {
    usadas++;
    if (verba === 0) {
      aplicar({ pago: -3, fria: 2, quente: 2, organico: 2, busca: 1 }, "sem verba para mídia");
      avisos.push("Sem verba de mídia: o tráfego pago fica de fora até haver orçamento.");
    } else if (verba <= 300_000) aplicar({ pago: 1, busca: 1 }, "verba pequena");
    else if (verba <= 1_500_000) aplicar({ pago: 3, busca: 1 }, "verba que sustenta mídia");
    else aplicar({ pago: 3, busca: 2 }, "verba grande");
  }

  // a oferta já vende? (G0: vendas dos últimos 3 meses contra o ticket)
  const g0 = [respostas.G0a, respostas.G0b, respostas.G0c];
  const ehIdeia = respostas.C6?.valor === "ideia";
  if (ehIdeia || (g0.every((x) => respondida(x)) && ticket !== null)) {
    usadas++;
    if (contextoDasRespostas(respostas).tipo === "completa") {
      aplicar({ pago: -4, quente: 3, fria: 1 }, "a oferta ainda não vende com regularidade");
      avisos.push(
        "A oferta ainda não vende com regularidade: valide-a em conversas antes de ligar mídia paga.",
      );
    }
  }

  // alguém aceita aparecer e produzir conteúdo toda semana? (D10)
  const d10 = respostas.D10;
  if (respondida(d10)) {
    usadas++;
    if (d10?.valor === true)
      aplicar({ organico: 3, video: 2, blog: 1 }, "tem quem produza conteúdo toda semana");
    else aplicar({ organico: -2, video: -2, blog: -1 }, "ninguém quer aparecer ou produzir");
  }

  // quantos compradores dá para listar pelo nome (D11)
  const d11 = texto(respostas, "D11");
  if (d11) {
    usadas++;
    if (d11 === "poucos")
      aplicar({ fria: 3, quente: 2, eventos: 1 }, "mercado pequeno e identificável");
    else if (d11 === "milhares") aplicar({ fria: 1, pago: 1 }, "milhares de compradores");
    else aplicar({ pago: 2, organico: 1, busca: 1 }, "mercado grande e disperso");
  }

  // como o lead chega hoje (D2) e se o cliente volta ou indica (D7)
  const d2 = lista(respostas, "D2");
  if (d2.length > 0) {
    usadas++;
    if (d2.includes("indicacao")) aplicar({ quente: 2 }, "já chega lead por indicação");
    if (d2.includes("formulario")) aplicar({ pago: 1 }, "já chega lead por formulário");
    if (d2.includes("ligacao") || d2.includes("presencial"))
      aplicar({ busca: 1 }, "o lead chega por ligação ou visita");
  }
  const d7 = lista(respostas, "D7");
  if (d7.length > 0) {
    usadas++;
    if (d7.includes("indicacao")) aplicar({ quente: 1 }, "o cliente indica");
    if (d7.includes("recompra") || d7.includes("recorrencia"))
      aplicar({ reativacao: 2 }, "o cliente volta a comprar");
  }

  // região de atuação (C5)
  const c5 = texto(respostas, "C5");
  if (c5 === "local") {
    usadas++;
    aplicar({ busca: 3, pago: 1, comunidade: 1 }, "atende uma região");
  } else if (c5 === "online" || c5 === "nacional") {
    usadas++;
    aplicar({ pago: 1, organico: 1, afiliados: 1 }, "atende o Brasil todo ou online");
  }

  // nicho (C2)
  const nicho = texto(respostas, "C2");
  if (nicho) {
    usadas++;
    if (nicho === "clinica" || nicho === "advocacia")
      aplicar({ busca: 3, pago: 1, quente: 1 }, "serviço procurado no Google e por indicação");
    else if (nicho === "imobiliaria") aplicar({ pago: 2, busca: 1 }, "imóvel: procura ativa");
    else if (nicho === "loja")
      aplicar({ pago: 2, marketplaces: 1, email: 1 }, "loja: tráfego, marketplace e e-mail");
    else if (nicho === "infoproduto")
      aplicar({ organico: 2, pago: 1, afiliados: 2, email: 1, eventos: 1 }, "infoproduto");
    else if (nicho === "servico") aplicar({ fria: 1, quente: 1, parcerias: 1 }, "serviço B2B");
  }

  const ranking = MOTORES.map((m): PontuacaoDoMotor => ({
    motor: m.id,
    pontos: pontos.get(m.id) ?? 0,
    motivos: motivos.get(m.id) ?? [],
  }))
    .filter((p) => p.pontos > 0)
    .sort((a, b) => b.pontos - a.pontos);

  return {
    ranking,
    principal: ranking[0]?.motor ?? null,
    segundo: ranking[1]?.motor ?? null,
    avisos,
    respostasUsadas: usadas,
  };
}
