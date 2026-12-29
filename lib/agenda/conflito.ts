/**
 * O banco recusou porque o horário já tem dono.
 *
 * `23P01` vem do gatilho `trg_agenda_sem_sobreposicao` (migration 0746, só no Essencial): o compromisso cruza outro do
 * mesmo profissional. `23505` é o índice da 0182: o mesmo início exato. Para quem marca é a mesma
 * notícia, e não um erro do sistema.
 */
export function ehConflitoDeHorario(erro: { code?: string | null } | null | undefined): boolean {
  return erro?.code === "23P01" || erro?.code === "23505";
}

export const MENSAGEM_DE_HORARIO_OCUPADO =
  "Este horário acabou de ser ocupado na agenda de quem atende. Escolha outro horário.";
