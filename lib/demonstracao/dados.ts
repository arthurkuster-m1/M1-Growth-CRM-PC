import { chaveDoDia } from "@/lib/inicio/datas";

/**
 * A BARBEARIA DE DEMONSTRAÇÃO: tudo inventado, sempre em volta de "hoje". Puro; quem grava é
 * `montar.ts`. Os telefones usam a faixa 90000-0xxx, que não é de ninguém.
 */
export const SLUG_DA_DEMONSTRACAO = "barbearia-modelo";
export const NOME_DA_DEMONSTRACAO = "Barbearia Modelo (demonstração)";
export const FUSO_DA_DEMONSTRACAO = "America/Sao_Paulo";

/** São Paulo não tem horário de verão desde 2019. */
const DESLOCAMENTO = "-03:00";
const DIA = 86_400_000;

export const SERVICOS = [
  { slug: "corte", nome: "Corte de cabelo", minutos: 40, preco: 5000 },
  { slug: "barba", nome: "Barba", minutos: 30, preco: 3500 },
  { slug: "corte-e-barba", nome: "Corte e barba", minutos: 60, preco: 8000 },
  { slug: "sobrancelha", nome: "Sobrancelha", minutos: 20, preco: 2000 },
  { slug: "hidratacao", nome: "Hidratação", minutos: 45, preco: 6000 },
] as const;
export const PROFISSIONAIS = ["Léo Martins", "Davi Rocha"] as const;

/** nome · serviço de costume · dias atrás das visitas · há quantos dias entrou na lista */
const CLIENTES: ReadonlyArray<readonly [string, number, readonly number[], number]> = [
  ["Rafael Moura", 2, [78, 50, 22], 120],
  ["Bruno Teles", 0, [66, 38, 10], 110],
  ["Otávio Lemos", 1, [60, 32, 18, 4], 100],
  ["Caio Fontes", 0, [55, 27], 90],
  ["Henrique Prado", 2, [80, 52, 24], 130],
  ["Igor Sales", 0, [47, 19], 80],
  ["Vicente Rangel", 3, [35, 14], 70],
  ["Murilo Assis", 0, [62, 34, 6], 95],
  ["Tomás Vidal", 4, [29], 60],
  ["Danilo Freire", 2, [58, 30, 2], 105],
  // Sem voltar há mais de 30 dias.
  ["Samuel Couto", 0, [96, 68], 140],
  ["Gustavo Lira", 1, [73, 45], 125],
  ["Renan Porto", 2, [88, 54], 135],
  ["Fábio Nunes", 0, [41], 75],
  // Contatos novos, ainda sem visita.
  ["Lucas Amaral", 0, [], 0],
  ["Marina Duarte", 3, [], 1],
  ["Pedro Sampaio", 2, [], 2],
  ["Júlia Reis", 4, [], 4],
  ["André Bastos", 0, [], 5],
];

/** dias à frente · hora · profissional · cliente · serviço */
const MARCADOS: ReadonlyArray<readonly [number, string, number, number, number]> = [
  [0, "09:00", 0, 0, 2],
  [0, "10:30", 1, 3, 0],
  [0, "11:30", 0, 5, 0],
  [0, "14:00", 1, 6, 3],
  [0, "15:00", 0, 7, 0],
  [0, "16:30", 1, 14, 0],
  [0, "18:00", 0, 8, 4],
  [0, "19:00", 1, 2, 1],
  [1, "09:30", 0, 1, 0],
  [1, "11:00", 1, 4, 2],
  [1, "15:30", 0, 15, 3],
  [1, "17:00", 1, 9, 2],
  [2, "10:00", 0, 16, 2],
  [2, "14:30", 1, 18, 0],
  [4, "16:00", 0, 17, 4],
];

export interface AtendimentoDeExemplo {
  cliente: number;
  servico: number;
  profissional: number;
  inicio: Date;
  fim: Date;
  situacao: "pending" | "confirmed" | "completed" | "no_show";
}
export interface MensagemDeExemplo {
  daEquipe: boolean;
  texto: string;
  em: Date;
}

const horaEm = (dia: string, hora: string) => new Date(`${dia}T${hora}:00${DESLOCAMENTO}`);

export function dadosDaDemonstracao(agora: Date) {
  const diaEm = (dias: number) =>
    chaveDoDia(new Date(agora.getTime() + dias * DIA), FUSO_DA_DEMONSTRACAO);

  const clientes = CLIENTES.map(([nome, , , haDias], i) => ({
    nome,
    telefone: `+55119000001${String(i + 1).padStart(2, "0")}`,
    entrouEm: new Date(agora.getTime() - haDias * DIA - 60_000),
  }));

  // Visitas passadas: de hora em hora no dia, alternando o profissional.
  const noDia = new Map<string, number>();
  const visitas = CLIENTES.flatMap(([, servico, dias], cliente) =>
    dias.map((d): AtendimentoDeExemplo => {
      const dia = diaEm(-d);
      const n = noDia.get(dia) ?? 0;
      noDia.set(dia, n + 1);
      const inicio = horaEm(dia, `${String(10 + n).padStart(2, "0")}:00`);
      return {
        cliente,
        servico,
        profissional: cliente % PROFISSIONAIS.length,
        inicio,
        fim: new Date(inicio.getTime() + SERVICOS[servico]!.minutos * 60_000),
        // Uma falta de exemplo, para a situação aparecer.
        situacao: cliente === 5 && d === 19 ? "no_show" : "completed",
      };
    }),
  );
  const marcados = MARCADOS.map(
    ([dias, hora, profissional, cliente, servico], i): AtendimentoDeExemplo => {
      const inicio = horaEm(diaEm(dias), hora);
      const fim = new Date(inicio.getTime() + SERVICOS[servico]!.minutos * 60_000);
      const passou = fim.getTime() < agora.getTime();
      return {
        cliente,
        servico,
        profissional,
        inicio,
        fim,
        situacao: passou && i % 3 !== 2 ? "completed" : i % 2 === 0 ? "confirmed" : "pending",
      };
    },
  );

  const ha = (minutos: number) => new Date(agora.getTime() - minutos * 60_000);
  const conversas: Array<{ cliente: number; mensagens: MensagemDeExemplo[] }> = [
    {
      cliente: 15,
      mensagens: [
        { daEquipe: false, texto: "Oi! Vocês fazem sobrancelha?", em: ha(180) },
        { daEquipe: true, texto: "Oi, Marina! Fazemos sim, leva 20 minutos.", em: ha(174) },
        { daEquipe: false, texto: "Ótimo, quero amanhã à tarde.", em: ha(170) },
        { daEquipe: true, texto: "Marcado para amanhã às 15h30. Até lá!", em: ha(165) },
      ],
    },
    {
      cliente: 16,
      mensagens: [{ daEquipe: false, texto: "Boa tarde, quanto fica corte e barba?", em: ha(42) }],
    },
    {
      cliente: 17,
      mensagens: [{ daEquipe: false, texto: "Preciso mudar meu horário, dá?", em: ha(12) }],
    },
  ];

  return {
    clientes,
    atendimentos: [...visitas, ...marcados],
    /** Quem já falou com a empresa, sem ter comprado ainda. */
    oportunidades: [
      { cliente: 14, etapa: "novo", servico: 0 },
      { cliente: 17, etapa: "novo", servico: 4 },
      { cliente: 18, etapa: "novo", servico: 0 },
      { cliente: 15, etapa: "em_andamento", servico: 3 },
      { cliente: 16, etapa: "em_andamento", servico: 2 },
    ],
    conversas,
  };
}
