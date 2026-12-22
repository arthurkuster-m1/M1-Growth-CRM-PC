/**
 * A tag com que o nó de ação NASCE no editor (`nodeVisuals.crm_action`): o schema não aceita ação sem tag, então
 * o nó precisa de um valor válido para existir no rascunho. Publicá-lo com ela gravaria "Nova tag" nos leads
 * de verdade — a publicação a recusa (`validate-publish`).
 */
export const TAG_DE_EXEMPLO = "Nova tag";
