import { AgendaCarregando } from "@/components/agenda/estados";

/**
 * O esqueleto tem a FORMA da grade — sete colunas e a faixa de horas — e não
 * três barras genéricas. É o que o resto do produto faz (o do funil desenha 5
 * colunas × 3 cards), e a razão é de percepção: silhueta certa faz a espera
 * parecer continuação; retângulo genérico faz parecer que a página trocou.
 */
export default function AgendaLoading() {
  return (
    <div className="flex h-full flex-col gap-4 p-0 sm:gap-5 sm:px-5 sm:py-5">
      {/* o lugar da capa colorida */}
      <div className="h-52 shrink-0 rounded-3xl border border-border bg-card" />
      <AgendaCarregando />
    </div>
  );
}
