/**
 * Máscara de telefone para o perfil, enquanto a pessoa digita.
 *
 * Número brasileiro (sem `+`): `(11) 98765-4321` (celular) ou `(11) 3456-7890` (fixo). Quem começa
 * com `+` está escrevendo um número de fora e a gente só limpa o que não é dígito/espaço — não
 * adivinhamos o formato de outros países.
 */
export function formatarTelefone(bruto: string): string {
  const texto = bruto.trimStart();
  if (texto.startsWith("+")) {
    return `+${texto.slice(1).replace(/[^\d\s().-]/g, "")}`.slice(0, 24);
  }
  const d = texto.replace(/\D/g, "").slice(0, 11);
  if (d.length === 0) return "";
  if (d.length <= 2) return `(${d}`;
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}
