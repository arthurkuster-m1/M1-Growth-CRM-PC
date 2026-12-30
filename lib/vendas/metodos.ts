/**
 * OS MÉTODOS DE VENDA (Vendas › Métodos): SPIN, CLOSER, Sandler e Challenger em lições curtas, cada uma com explicação, fala, erro
 * comum, a etapa do roteiro onde entra e um exercício. Texto escrito para o app. A agência edita qualquer lição
 * pelo aplicativo, e a edição vale para todas as empresas (`metodos-guardados.ts`). O `id` vai para o banco: não se
 * troca. Funções PURAS.
 */
import { z } from "zod";

import { normalizar } from "./banco";
import { CHALLENGER, SANDLER } from "./metodos-sandler-e-challenger";
import type { EtapaDoRoteiro } from "./roteiro";
import { embaralhar, sorteador, type Opcao } from "./treino";

const texto = (max: number) => z.string().trim().min(1).max(max);
const alternativa = z.object({ texto: texto(300), porque: texto(300) }).strict();

export const textoDaLicaoSchema = z
  .object({
    nome: texto(80),
    ideia: texto(160),
    explicacao: texto(1200),
    fale: texto(500),
    evite: texto(400),
    cena: texto(400),
    certa: alternativa,
    erradas: z.array(alternativa).length(2),
  })
  .strict();
export type TextoDaLicao = z.infer<typeof textoDaLicaoSchema>;

export interface Licao extends TextoDaLicao {
  id: string;
  /** A letra do método, ou o número do passo quando o nome não é uma sigla. */
  letra: string;
  /** Em que etapa do roteiro ela entra. */
  etapa: string;
}
export interface Metodo {
  id: string;
  nome: string;
  autor: string;
  resumo: string;
  quando: string;
  licoes: readonly Licao[];
}

export const METODOS: readonly Metodo[] = [
  {
    id: "spin",
    nome: "SPIN",
    autor: "Neil Rackham",
    resumo: "Quatro tipos de pergunta, nesta ordem, para a pessoa enxergar o tamanho do problema.",
    quando: "Use quando a pessoa ainda não sente que tem um problema, ou quando a venda é maior.",
    licoes: [
      {
        id: "vendas-spin-situacao",
        letra: "S",
        etapa: "Diagnóstico",
        nome: "Situação",
        ideia: "Entenda como as coisas funcionam hoje.",
        explicacao:
          "São perguntas sobre fatos: como é feito, por quem, há quanto tempo. Elas dão o contexto para as próximas.\n\nFaça poucas. Para a pessoa, contar o básico é cansativo, e boa parte você descobre antes, olhando o site ou o perfil dela.",
        fale: "Vi que vocês atendem de segunda a sábado. Hoje, quem responde as mensagens que chegam?",
        evite: "Fazer dez perguntas seguidas, como um formulário.",
        cena: "Você vai conversar com a dona de uma loja. Já viu o perfil dela e sabe o que ela vende. Como começar?",
        certa: {
          texto: "Vi que vocês entregam na cidade toda. Como vocês organizam os pedidos hoje?",
          porque:
            "Mostra que você se preparou e pergunta só o que não dava para descobrir sozinho.",
        },
        erradas: [
          {
            texto: "Me conta: o que vocês vendem, onde fica a loja e há quanto tempo ela existe?",
            porque:
              "Tudo isso estava no perfil. Ela gasta energia e sente que você não se preparou.",
          },
          {
            texto: "Você não acha que está perdendo muita venda por falta de organização?",
            porque: "Já acusa um problema sem saber como funciona. Ela se defende.",
          },
        ],
      },
      {
        id: "vendas-spin-problema",
        letra: "P",
        etapa: "Diagnóstico",
        nome: "Problema",
        ideia: "Descubra o que incomoda.",
        explicacao:
          "Agora você procura a dificuldade: o que dá trabalho, o que falha, o que a pessoa gostaria que fosse diferente.\n\nDeixe que ela diga com as palavras dela. Um problema que a pessoa contou vale mais do que dez que você apontou. Anote a frase: ela volta mais tarde, no resumo.",
        fale: "Nessa rotina, qual parte mais te dá dor de cabeça?",
        evite: "Oferecer a solução assim que ouvir o primeiro problema.",
        cena: "A pessoa disse: “às vezes a gente demora para responder”. O que você faz?",
        certa: {
          texto: "Entendi. E quando demora, o que costuma acontecer com quem estava esperando?",
          porque: "Você aprofunda o que ela contou e deixa que ela mesma veja a consequência.",
        },
        erradas: [
          {
            texto: "Perfeito, é exatamente isso que o nosso serviço resolve. Deixa eu te mostrar.",
            porque: "Cedo demais. Ela ainda não sente que o problema é grande a ponto de pagar.",
          },
          {
            texto: "Isso é normal, toda empresa demora um pouco para responder.",
            porque: "Você diminuiu o problema que ela acabou de reconhecer.",
          },
        ],
      },
      {
        id: "vendas-spin-implicacao",
        letra: "I",
        etapa: "Impacto",
        nome: "Implicação",
        ideia: "Mostre quanto custa deixar como está.",
        explicacao:
          "É a parte que mais muda a venda. Você ajuda a pessoa a ligar o problema às consequências: dinheiro, tempo, equipe, cliente que não volta.\n\nPergunte, não assuste. Se der, chegue a um número junto com ela. O preço só parece alto quando ninguém sabe quanto o problema custa.",
        fale: "Se dois clientes por semana desistem de esperar, quanto isso dá no fim do mês?",
        evite: "Inventar um cenário terrível para pressionar.",
        cena: "A pessoa contou que perde uns três orçamentos por semana porque responde tarde. Qual a melhor pergunta?",
        certa: {
          texto: "Em média, quanto vale cada orçamento desses? Vamos ver quanto isso soma por mês.",
          porque: "Transforma o incômodo em um número que ela mesma calculou.",
        },
        erradas: [
          {
            texto: "Nossa, desse jeito a empresa pode até fechar. Você já tinha pensado nisso?",
            porque: "Assusta sem base. Ela percebe a pressão e perde a confiança.",
          },
          {
            texto: "Certo. E quantas pessoas trabalham com você na equipe hoje?",
            porque: "Volta para a situação e deixa passar o problema mais importante.",
          },
        ],
      },
      {
        id: "vendas-spin-necessidade",
        letra: "N",
        etapa: "Solução",
        nome: "Necessidade de solução",
        ideia: "Deixe a pessoa dizer o valor de resolver.",
        explicacao:
          "Aqui a conversa vira. Em vez de você listar vantagens, pergunte o que mudaria se o problema acabasse. Quem responde está vendendo para si.\n\nSó depois disso apresente a sua solução, ligando cada parte ao que a pessoa disse que queria.",
        fale: "Se toda mensagem fosse respondida em cinco minutos, o que mudaria para vocês?",
        evite: "Responder no lugar dela: “você ia vender muito mais, né?”.",
        cena: "A pessoa já viu quanto perde por mês. O que perguntar antes de apresentar a proposta?",
        certa: {
          texto: "Se isso estivesse resolvido, qual seria a primeira coisa que você ia notar?",
          porque: "Ela descreve o ganho com as próprias palavras, e você apresenta em cima disso.",
        },
        erradas: [
          {
            texto: "Então vamos fechar? Já que você viu quanto está perdendo todo mês.",
            porque: "Pula a solução. Ela sabe do problema, mas não sabe como você resolve.",
          },
          {
            texto: "Nosso serviço tem doze recursos. Vou passar por cada um com você.",
            porque: "Volta a falar de você. Ela se perde no que não tem a ver com o problema dela.",
          },
        ],
      },
    ],
  },
  {
    id: "closer",
    nome: "CLOSER",
    autor: "Alex Hormozi",
    resumo: "Seis passos que levam a conversa do primeiro “por que você veio?” até depois do sim.",
    quando: "Use quando a pessoa já procurou você e a conversa pode terminar em decisão.",
    licoes: [
      {
        id: "vendas-closer-motivo",
        letra: "C",
        etapa: "Motivo",
        nome: "Esclareça o motivo",
        ideia: "Pergunte por que a pessoa está ali.",
        explicacao:
          "Vem de “clarify”. Ninguém marca uma conversa à toa: alguma coisa aconteceu. Descubra o quê.\n\nQuando a pessoa explica por que veio, ela lembra que quer mudar algo, e a conversa passa a ser sobre ela. Se a resposta vier vaga, pergunte de novo com carinho: “e por que agora?”.",
        fale: "O que fez você me chamar justamente agora?",
        evite: "Começar contando a história da sua empresa.",
        cena: "A pessoa entrou na chamada e disse: “queria saber mais sobre o serviço de vocês”. O que responder?",
        certa: {
          texto:
            "Claro! Para eu te contar o que interessa: o que aconteceu que te fez procurar isso?",
          porque: "Aceita o pedido e, com uma pergunta, descobre o motivo real.",
        },
        erradas: [
          {
            texto: "Claro! Nós começamos em 2015 e hoje temos três planos. O primeiro deles é…",
            porque: "Você apresenta sem saber o que importa para ela.",
          },
          {
            texto: "Claro! Mas antes, qual é o seu orçamento para isso?",
            porque: "Falar de dinheiro antes do motivo faz a conversa virar só preço.",
          },
        ],
      },
      {
        id: "vendas-closer-problema",
        letra: "L",
        etapa: "Resumo",
        nome: "Dê nome ao problema",
        ideia: "Repita o que ouviu e confirme.",
        explicacao:
          "Vem de “label”. Junte o que a pessoa contou em uma frase: onde ela está, onde quer chegar e o que atrapalha. Depois pergunte se é isso.\n\nQuando ela diz “é exatamente isso”, vocês dois concordam sobre o problema. Sem esse sim, qualquer proposta parece chute.",
        fale: "Então hoje você tem movimento, quer encher a semana, e o que trava é o horário vago de terça e quarta. É isso?",
        evite: "Colocar no resumo um problema que ela não falou.",
        cena: "Depois de dez minutos, você entendeu bem o caso. Qual é o próximo passo?",
        certa: {
          texto:
            "Deixa eu ver se entendi: você quer [objetivo], e o que atrapalha é [problema]. É isso?",
          porque: "Ela confirma ou corrige, e vocês seguem falando da mesma coisa.",
        },
        erradas: [
          {
            texto: "Já entendi tudo. Vou te mandar uma proposta ainda hoje, tá bom?",
            porque: "Sem confirmar, você pode estar resolvendo o problema errado.",
          },
          {
            texto: "Seu problema é falta de marketing. Quase todo mundo que chega aqui tem isso.",
            porque: "É um rótulo seu, com as suas palavras. Ela não se reconhece.",
          },
        ],
      },
      {
        id: "vendas-closer-passado",
        letra: "O",
        etapa: "Diagnóstico",
        nome: "Olhe o que já tentou",
        ideia: "Entenda as tentativas e por que não bastaram.",
        explicacao:
          "Vem de “overview”: passar pela dor do passado. Pergunte o que a pessoa já fez para resolver, quanto tempo levou e o que faltou.\n\nIsso mostra duas coisas: o que ela não quer repetir, e o que a sua proposta precisa ter de diferente. Ouça sem criticar as escolhas dela.",
        fale: "O que você já tentou? E o que faltou para dar certo?",
        evite: "Falar mal de quem atendeu a pessoa antes.",
        cena: "A pessoa diz: “já contratei uma agência e não deu em nada”. Qual a melhor resposta?",
        certa: {
          texto: "Puxa. O que você esperava deles, e em que momento percebeu que não ia funcionar?",
          porque: "Acolhe e descobre o que faltou, sem julgar ninguém.",
        },
        erradas: [
          {
            texto: "Imagino. Tem muita agência ruim por aí, mas com a gente é diferente.",
            porque: "“É diferente” sem prova é o que ela já ouviu da outra vez.",
          },
          {
            texto: "Entendo. E você fez tudo o que eles pediram, no prazo certo?",
            porque: "Parece que a culpa é dela. A pessoa para de contar.",
          },
        ],
      },
      {
        id: "vendas-closer-destino",
        letra: "S",
        etapa: "Solução",
        nome: "Venda o destino",
        ideia: "Fale de onde ela vai chegar, com poucos passos.",
        explicacao:
          "Vem de “sell the vacation”: quem vende viagem fala da praia, e não do avião. Mostre como fica a vida da pessoa depois e resuma o caminho em até três passos.\n\nLigue cada passo ao que ela contou. Detalhe técnico só se ela perguntar. E prometa apenas o que você consegue cumprir.",
        fale: "Em três passos: arrumamos sua página, trazemos os pedidos certos e deixamos a resposta pronta. Você abre a semana já sabendo quem vai atender.",
        evite: "Explicar cada ferramenta e cada tarefa do serviço.",
        cena: "A pessoa quer a agenda cheia sem ficar presa ao celular. Como apresentar?",
        certa: {
          texto:
            "Você chega na segunda com a agenda montada, sem responder mensagem no jantar. São três passos.",
          porque: "Fala do que ela quer viver e mostra que o caminho é simples.",
        },
        erradas: [
          {
            texto: "Vamos configurar o pixel, a API, as campanhas e as automações de follow-up.",
            porque: "É o avião. Ela não sabe o que isso muda no dia dela.",
          },
          {
            texto: "Garanto que em um mês você dobra o faturamento sem fazer nada.",
            porque: "Promessa que você não controla. Quebra a confiança agora ou depois.",
          },
        ],
      },
      {
        id: "vendas-closer-duvidas",
        letra: "E",
        etapa: "Objeção",
        nome: "Esclareça as dúvidas",
        ideia: "Trate a objeção como uma pergunta.",
        explicacao:
          "Vem de “explain away concerns”. Quase toda objeção é uma dúvida que a pessoa não soube perguntar. Ouça até o fim, reconheça e pergunte antes de responder.\n\nResolva uma por vez e confirme se ficou claro. Se depois disso a resposta for não, respeite. É em Vendas › Objeções que você treina essa parte.",
        fale: "Faz sentido pensar nisso. O que mais pesa: o valor, o momento ou se serve para você?",
        evite: "Responder com desconto antes de entender a dúvida.",
        cena: "Você falou o preço e a pessoa disse: “vou pensar”. O que fazer?",
        certa: {
          texto:
            "Claro. Para eu te ajudar a pensar: ficou alguma dúvida sobre o resultado ou sobre o valor?",
          porque: "Respeita o tempo dela e traz a dúvida verdadeira para a conversa.",
        },
        erradas: [
          {
            texto: "Se fechar agora, consigo quinze por cento de desconto. O que acha?",
            porque: "Você nem sabe se o problema era preço, e já baixou o valor do seu trabalho.",
          },
          {
            texto: "Tranquilo! Qualquer coisa é só me chamar.",
            porque: "A dúvida vai embora com ela, e não ficou nenhum próximo passo.",
          },
        ],
      },
      {
        id: "vendas-closer-reforco",
        letra: "R",
        etapa: "Fechamento",
        nome: "Reforce a decisão",
        ideia: "Cuide da pessoa logo depois do sim.",
        explicacao:
          "Vem de “reinforce”. Depois de pagar, é comum bater a dúvida: “será que fiz certo?”. As primeiras horas decidem se ela segue animada ou se arrepende.\n\nDiga por que foi uma boa decisão para o caso dela, combine o próximo passo com data e entregue logo algo pequeno. Quem começa bem fica mais e indica.",
        fale: "Que bom ter você com a gente. Hoje mesmo você recebe a lista do que preparar, e na quinta às 10h fazemos o primeiro encontro.",
        evite: "Sumir depois do pagamento.",
        cena: "A pessoa acabou de pagar, na sexta à tarde. Qual a melhor mensagem?",
        certa: {
          texto:
            "Recebido! Segunda às 9h começamos pela sua página. Hoje já te mando o que separar até lá.",
          porque: "Confirma, dá data e mostra movimento antes do fim de semana.",
        },
        erradas: [
          {
            texto: "Pagamento confirmado. Em breve nossa equipe entra em contato.",
            porque: "“Em breve” deixa a pessoa sozinha com a dúvida o fim de semana todo.",
          },
          {
            texto: "Recebido! Aproveitando, temos também um plano maior. Quer conhecer?",
            porque: "Ela ainda não viu valor no que comprou, e você já quer vender mais.",
          },
        ],
      },
    ],
  },
  SANDLER,
  CHALLENGER,
];

export const LICOES: readonly Licao[] = METODOS.flatMap((m) => m.licoes);
export const licaoPorId = (id: string): Licao | undefined => LICOES.find((l) => l.id === id);

export type LicoesEditadas = Readonly<Record<string, TextoDaLicao>>;

/** O texto guardado (JSON) → a lição; `null` = não vale, e a original segue. */
export function lerTextoDaLicao(bruto: string): TextoDaLicao | null {
  try {
    return textoDaLicaoSchema.parse(JSON.parse(bruto));
  } catch {
    return null;
  }
}

/** Os métodos com as lições que a agência editou por cima. */
export const metodosEmVigor = (editadas: LicoesEditadas): Metodo[] =>
  METODOS.map((m) => ({ ...m, licoes: m.licoes.map((l) => ({ ...l, ...editadas[l.id] })) }));

export const textoDe = (l: TextoDaLicao): TextoDaLicao => ({
  nome: l.nome,
  ideia: l.ideia,
  explicacao: l.explicacao,
  fale: l.fale,
  evite: l.evite,
  cena: l.cena,
  certa: l.certa,
  erradas: l.erradas,
});

/** Onde a resposta do exercício fica em `vendas_treinos`. */
const PREFIXO = "licao:";
export const itemDaLicao = (id: string): string => PREFIXO + id;
export const licaoDoItem = (item: string): string => item.slice(PREFIXO.length);

/** As três opções do exercício, sempre na mesma ordem para a mesma lição. */
export function opcoesDaLicao(l: Pick<Licao, "id" | "certa" | "erradas">): Opcao[] {
  const semente = [...l.id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);
  return embaralhar(
    [{ ...l.certa, certa: true }, ...l.erradas.map((e) => ({ ...e, certa: false }))],
    sorteador(semente),
  );
}

/** As falas da empresa na etapa em que a lição entra; vazio = o roteiro não tem uma etapa com esse nome. */
export function falasDaEtapa(etapas: readonly EtapaDoRoteiro[], etapa: string): string[] {
  const procurada = normalizar(etapa).slice(0, -2); // "objecao" também acha "objecoes"
  // Um roteiro pode ter "Diagnóstico: situação" e "Diagnóstico: problema".
  return etapas.filter((e) => normalizar(e.titulo).includes(procurada)).flatMap((e) => e.falas);
}
