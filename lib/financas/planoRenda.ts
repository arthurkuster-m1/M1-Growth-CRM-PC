/** Planejamento de Renda — função pura. "manter" = renda que já existe; "adicionar" = cliente novo a fechar. */
export type LinhaPlano = {
  id: string;
  nome: string;
  valor_cents: number;
  status: "manter" | "adicionar";
  ordem: number;
};
export type ResultadoPlano = {
  total: number;
  garantido: number;
  adicionar: number;
  falta: number;
  ticket: number;
  clientes: number | null;
  sobraComClientes: number;
};

export function calcularPlano(linhas: LinhaPlano[], meta: number): ResultadoPlano {
  const soma = (s: LinhaPlano["status"]) =>
    linhas.filter((l) => l.status === s).reduce((a, l) => a + l.valor_cents, 0);
  const garantido = soma("manter"),
    adicionar = soma("adicionar");
  const novas = linhas.filter((l) => l.status === "adicionar" && l.valor_cents > 0);
  const ticket = novas.length ? Math.round(adicionar / novas.length) : 0;
  const falta = Math.max(meta - garantido, 0);
  const clientes = falta === 0 ? 0 : ticket > 0 ? Math.ceil(falta / ticket) : null;
  return {
    total: garantido + adicionar,
    garantido,
    adicionar,
    falta,
    ticket,
    clientes,
    sobraComClientes: garantido + (clientes ?? 0) * ticket - meta,
  };
}
