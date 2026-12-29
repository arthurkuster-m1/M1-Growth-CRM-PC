import { Button } from "@/components/ui/button";
import { duracaoPorExtenso } from "@/lib/agenda/pagina-publica";
import { formatCentsBRL } from "@/lib/money";
import {
  linkDoMapa,
  linkDoWhatsapp,
  telefoneParaLer,
  type ServicoDoSite,
  type TextosDoSite,
} from "@/lib/site/site";
import { CalendarCheck, MapPin, WhatsappLogo } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

const CARTAO = "grid min-w-0 gap-4 rounded-3xl border border-border bg-card p-5 sm:p-6";

/** O SITE da empresa, em uma página. O mesmo desenho serve à página pública e à prévia do editor. */
export function SiteDaEmpresa({
  nome,
  logoUrl,
  textos,
  servicos,
  agendar,
  politicaDePrivacidade,
  previa = false,
}: {
  nome: string;
  logoUrl: string | null;
  textos: TextosDoSite;
  servicos: ServicoDoSite[];
  /** A página de agendamento e o que dá para marcar nela; nulo quando ela está fora do ar. */
  agendar: { caminho: string; servicos: string[] } | null;
  politicaDePrivacidade: string | null;
  /** Dentro do editor: títulos um nível abaixo e largura de celular. */
  previa?: boolean;
}) {
  const Titulo = previa ? "h3" : "h1";
  const Secao = previa ? "h4" : "h2";
  // Na prévia, o link abre em outra aba para não tirar a pessoa do editor.
  const fora = { target: "_blank", rel: "noopener noreferrer" };
  const aba = previa ? fora : {};
  const marcaveis = new Set(agendar?.servicos ?? []);
  const { frase, sobre, whatsapp, endereco } = textos;

  return (
    <div className={cn("mx-auto grid w-full max-w-2xl min-w-0 gap-4", previa && "max-w-md")}>
      <header className="grid min-w-0 justify-items-center gap-4 rounded-3xl bg-primary px-5 py-10 text-center text-primary-foreground sm:py-14">
        {logoUrl ? (
          <span className="grid h-24 w-24 place-items-center overflow-hidden rounded-3xl bg-white p-2.5 shadow-lg">
            {/* eslint-disable-next-line @next/next/no-img-element -- logo da marca, endereço vindo do storage */}
            <img src={logoUrl} alt="" className="max-h-full max-w-full object-contain" />
          </span>
        ) : null}
        <div className="grid max-w-full min-w-0 gap-2">
          <Titulo className="text-3xl font-bold tracking-tight break-words sm:text-4xl">
            {nome}
          </Titulo>
          {frase ? <p className="text-base break-words opacity-90 sm:text-lg">{frase}</p> : null}
        </div>
        {marcaveis.size > 0 || whatsapp ? (
          <div className="flex w-full max-w-sm flex-col gap-2">
            {agendar && marcaveis.size > 0 ? (
              <a
                href={agendar.caminho}
                {...aba}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-primary-foreground px-6 text-base font-semibold text-primary transition-opacity hover:opacity-90"
              >
                <CalendarCheck size={20} weight="bold" aria-hidden />
                Agendar horário
              </a>
            ) : null}
            {whatsapp ? (
              <a
                href={linkDoWhatsapp(whatsapp)}
                {...fora}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-current px-6 text-base font-semibold transition-opacity hover:opacity-90"
              >
                <WhatsappLogo size={20} weight="bold" aria-hidden />
                Chamar no WhatsApp
              </a>
            ) : null}
          </div>
        ) : null}
      </header>

      {servicos.length > 0 ? (
        <section className={CARTAO}>
          <Secao className="text-xl font-bold">Serviços</Secao>
          <ul className="grid gap-2">
            {servicos.map((s) => (
              <li
                key={s.id}
                className="flex min-w-0 items-center gap-3 rounded-2xl border border-border px-4 py-3"
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-base font-semibold break-words">{s.nome}</span>
                  <span className="block text-sm text-muted-foreground">
                    {duracaoPorExtenso(s.minutos)}
                    {s.preco_centavos ? ` · ${formatCentsBRL(s.preco_centavos)}` : ""}
                  </span>
                </span>
                {agendar && marcaveis.has(s.id) ? (
                  <Button asChild variant="outline" className="h-11 shrink-0 rounded-full px-4">
                    <a
                      href={`${agendar.caminho}?servico=${s.id}`}
                      aria-label={`Agendar ${s.nome}`}
                      {...aba}
                    >
                      Agendar
                    </a>
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {sobre ? (
        <section className={CARTAO}>
          <Secao className="text-xl font-bold">Sobre</Secao>
          <p className="text-base leading-relaxed break-words whitespace-pre-line">{sobre}</p>
        </section>
      ) : null}

      {whatsapp || endereco ? (
        <section className={CARTAO}>
          <Secao className="text-xl font-bold">Contato</Secao>
          <ul className="grid gap-2 text-base">
            {whatsapp ? (
              <li>
                <a
                  href={linkDoWhatsapp(whatsapp)}
                  {...fora}
                  className="flex min-h-11 items-center gap-3 hover:underline"
                >
                  <WhatsappLogo size={22} aria-hidden className="shrink-0 text-primary" />
                  {telefoneParaLer(whatsapp)}
                </a>
              </li>
            ) : null}
            {endereco ? (
              <li>
                <a
                  href={linkDoMapa(endereco)}
                  {...fora}
                  className="flex min-h-11 items-center gap-3 hover:underline"
                >
                  <MapPin size={22} aria-hidden className="shrink-0 text-primary" />
                  <span className="min-w-0 break-words">{endereco}</span>
                </a>
              </li>
            ) : null}
          </ul>
        </section>
      ) : null}

      {politicaDePrivacidade ? (
        <footer className="rounded-2xl border border-border bg-card p-4 text-center text-sm">
          <a href={politicaDePrivacidade} {...fora} className="underline">
            Política de privacidade
          </a>
        </footer>
      ) : null}
    </div>
  );
}
