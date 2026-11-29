"use client";

/**
 * O formulário da marca por organização.
 *
 * ── Por que a prévia remonta a PILHA INTEIRA, e não só a cor digitada ────────
 *
 * A tela da instalação (`/admin/marca`) resolve só a camada dela, porque lá não
 * há nada acima nem abaixo que dispute. Aqui há: a organização fica no topo, a
 * instalação no meio e o arquivo de instalação embaixo, com precedência POR
 * CAMPO — quem define só a cor mantém o nome do revendedor. Uma prévia que
 * ignorasse as camadas de baixo acertaria o caso comum e erraria exatamente o
 * caso de borda, que é o que esta tela existe para mostrar.
 *
 * A mesma ordem de camadas é a que `app/app/layout.tsx` usa no render, por
 * `lib/branding/organizacao.ts`. Ela é montada aqui a partir do MESMO array
 * (`abaixo`), usado duas vezes: uma para saber o que aparece sem a organização
 * (o placeholder) e outra com a camada dela no topo. Dois arrays divergiriam.
 */

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { updateMarcaDaOrganizacao } from "@/app/actions/settings/updateMarcaDaOrganizacao";
import { CampoDeLogo } from "@/components/branding/CampoDeLogo";
import { FotoDaEmpresa } from "@/components/empresa/FotoDaEmpresa";
import { Camera } from "@/lib/ui/icons";
import { PALETA_DE_CLIENTES } from "@/lib/agencia/cor-do-cliente";
import { TiraDeTons, type ItemDaLegenda } from "@/components/branding/TiraDeTons";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cssDaMarca, ESCOPO_DA_ORGANIZACAO } from "@/lib/branding/css";
import {
  avisosDaMarca,
  type Aviso,
  type DistanciaAteSuaCor,
  type Tom,
} from "@/lib/branding/linguagem";
import { ehHexValido, K, normalizarHex } from "@/lib/branding/rampa";
import { REGUA_DO_PRODUTO } from "@/lib/branding/regua-do-produto";
import {
  camadaDaInstalacao,
  camadaDaOrganizacao,
  camadaDoAmbiente,
  resolverMarca,
  type LinhaDaInstalacao,
} from "@/lib/branding/resolve";
import { marcaDaOrganizacaoSchema } from "@/lib/schemas/settings";
import { useT } from "@/hooks/i18n/useT";

interface Props {
  /**
   * O que está gravado em `settings.branding` desta organização.
   *
   * `logo_path` entra aqui porque a PRÉVIA precisa saber se o logo é desta
   * camada ou herdado — e as duas frases que a tela escreve são diferentes. Ele
   * NÃO entra no `Salvar`: o arquivo tem rota própria e escritor próprio no
   * banco (`fn_definir_logo_da_organizacao`), justamente porque a função da
   * marca substitui o objeto `branding` inteiro.
   */
  readonly gravada: {
    readonly app_name: string | null;
    readonly accent_hex: string | null;
    readonly logo_path: string | null;
  };
  /** A linha da marca da INSTALAÇÃO — a camada logo abaixo desta. */
  readonly instalacao: LinhaDaInstalacao;
  /** O arquivo de instalação do servidor — o fundo da pilha. */
  readonly ambiente: {
    readonly APP_NAME?: string;
    readonly APP_LOGO_URL?: string;
    readonly APP_ACCENT_HEX?: string;
  };
  /**
   * Só para o cabeçalho "perfil da empresa" (tela Configurações › Sua empresa): a URL da logo própria
   * da empresa (a foto de perfil dela) e os dados que ficam embaixo do nome. Sem eles o cabeçalho
   * não aparece — a tela `/app/settings/marca` segue como antes.
   */
  readonly perfil?: {
    readonly logoUrl: string | null;
    readonly razaoSocial: string | null;
    readonly cnpj: string | null;
  };
}

/** Mensagem por código de recusa da server action. */
const ERRO_EM_PORTUGUES: Record<string, string> = {
  validation_failed: "Algum campo não está no formato esperado.",
  unauthenticated: "Sua sessão expirou. Entre de novo para salvar.",
  forbidden_tenant: "Não consegui identificar sua empresa. Recarregue a página.",
  forbidden_role: "Só quem administra esta empresa pode mudar a marca.",
  // A sessão está com um fator cadastrado mas não confirmado AGORA. Sem esta
  // linha o toast mostraria o código cru — a action passou a cobrar o segundo
  // fator, e o gate de MFA das telas não alcança Server Action.
  mfa_required: "Confirme o código do seu aplicativo de duas etapas e tente de novo.",
  // NUNCA "salvo com uma ressalva": este código existe justamente porque a
  // gravação não casou nenhuma linha, e a tela dizer "salvo" quando nada foi
  // gravado é a forma exata do defeito que a função SQL veio fechar.
  nao_gravou: "A alteração não chegou ao banco — nada foi mudado. Tente de novo.",
};

const CLASSE_DO_TOM: Record<Tom, string> = {
  informativo: "text-text-muted",
  atencao: "text-warning-fg",
  problema: "text-error-fg",
};

/** Cinza médio para o seletor visual quando o campo ainda não tem cor válida. */
const COR_NEUTRA_DO_SELETOR = "#808080";

/**
 * De onde veio o campo, na língua de quem administra UMA empresa.
 *
 * Três estados e não dois: para este leitor, "quem instalou o sistema escolheu"
 * e "ninguém escolheu, é o padrão" levam a ações diferentes — no primeiro caso
 * ele pede ao fornecedor, no segundo ele mesmo resolve aqui. A distinção interna
 * entre a tabela da instalação e o arquivo do servidor, essa sim, não muda nada
 * para ele e some.
 */
function origemEmPortugues(
  origem: string,
  t: (texto: string) => string = (texto) => texto,
): string {
  if (origem === "organizacao") return t("você definiu aqui");
  if (origem === "padrao") return t("é o padrão do sistema");
  return t("veio de quem instalou o sistema");
}

function LinhaDeOrigem({ campo, valor }: { campo: string; valor: string }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-border py-2 last:border-b-0">
      <span className="text-sm text-text">{campo}</span>
      <span className="text-sm text-text-muted">{valor}</span>
    </div>
  );
}

export function FormularioDaMarcaDaOrganizacao({ gravada, instalacao, ambiente, perfil }: Props) {
  const t = useT();
  const router = useRouter();
  const [nome, setNome] = useState(gravada.app_name ?? "");
  const [hex, setHex] = useState(gravada.accent_hex ?? "");
  const [erroTecnico, setErroTecnico] = useState<string | null>(null);
  // A logo própria da empresa, ao vivo: o cabeçalho acompanha o envio sem esperar a tela recarregar.
  const [logoAoVivo, setLogoAoVivo] = useState<string | null>(perfil?.logoUrl ?? null);
  const [isPending, startTransition] = useTransition();

  const nomeLimpo = nome.trim();
  const hexLimpo = hex.trim();
  const hexValido = hexLimpo.length === 0 || ehHexValido(hexLimpo);

  // As duas camadas de baixo, montadas uma vez. `abaixo` sozinho responde "o que
  // aparece se eu não definir nada"; com a camada da organização na frente,
  // responde "o que vai aparecer se eu salvar isto".
  const abaixo = useMemo(
    () => [camadaDaInstalacao(instalacao), camadaDoAmbiente(ambiente)],
    [instalacao, ambiente],
  );

  /** O que a empresa mostraria com os campos vazios — vira placeholder, nunca texto fixo. */
  const semAOrganizacao = useMemo(() => resolverMarca(abaixo, REGUA_DO_PRODUTO), [abaixo]);

  const resolvida = useMemo(
    () =>
      resolverMarca(
        [
          camadaDaOrganizacao({
            app_name: nomeLimpo.length > 0 ? nomeLimpo : null,
            accent_hex: hexLimpo.length > 0 ? hexLimpo : null,
            // GRAVADO, não digitado: o logo não é campo deste formulário — ele
            // já está no banco quando esta tela renderiza. Entra na prévia para
            // que o bloco "de onde vem cada coisa" possa responder sobre ele.
            logo_path: gravada.logo_path,
          }),
          ...abaixo,
        ],
        REGUA_DO_PRODUTO,
      ),
    [nomeLimpo, hexLimpo, gravada.logo_path, abaixo],
  );

  // A MESMA serialização, com o MESMO escopo, que o layout de `/app` roda no
  // servidor — inclusive o seletor. É o que permite a tela dizer "esta cor não
  // seria aplicada" ANTES de salvar, em vez de a pessoa descobrir pela tela
  // continuar igual depois.
  const serializacao = useMemo(
    () => cssDaMarca(resolvida.cor, ESCOPO_DA_ORGANIZACAO),
    [resolvida.cor],
  );

  const derivada = resolvida.cor?.derivada ?? null;

  /**
   * Em que degrau da escada cada papel pousou. O clamp não é zelo: com
   * deslocamento grande o índice aritmético sai do array, e o motor prende nas
   * pontas (`stop()`). A tira tem de marcar o degrau que de fato pinta.
   */
  const degraus = useMemo(() => {
    if (!derivada) return null;
    const preso = (indice: number) => Math.max(0, Math.min(10, indice));
    return {
      suaCor: derivada.origemDaRampa === "semente" ? K : null,
      claro: preso(REGUA_DO_PRODUTO.claro.indices.accent + derivada.claro.deslocamento),
      escuro: preso(REGUA_DO_PRODUTO.escuro.indices.accent + derivada.escuro.deslocamento),
    };
  }, [derivada]);

  // A distância é medida a partir da COR DA PESSOA, que é a referência de quem
  // lê. Ver `DistanciaAteSuaCor` em `lib/branding/linguagem.ts`.
  const distancia = useMemo<DistanciaAteSuaCor>(() => {
    if (!degraus || degraus.suaCor === null) return { claro: null, escuro: null };
    const suaCor = degraus.suaCor;
    return { claro: degraus.claro - suaCor, escuro: degraus.escuro - suaCor };
  }, [degraus]);

  const avisos = useMemo<Aviso[]>(
    () => avisosDaMarca([...resolvida.motivos, ...serializacao.motivos], distancia),
    [resolvida.motivos, serializacao.motivos, distancia],
  );

  const legenda = useMemo<ItemDaLegenda[]>(() => {
    if (!derivada || !degraus) return [];
    return [
      {
        rotulo: t("Sua cor"),
        hex: derivada.marca,
        indice: degraus.suaCor,
        nota: degraus.suaCor === null ? t("fora da escala — fica só no logo") : undefined,
      },
      { rotulo: t("Botões no modo claro"), hex: derivada.claro.accent, indice: degraus.claro },
      { rotulo: t("Botões no modo escuro"), hex: derivada.escuro.accent, indice: degraus.escuro },
    ];
  }, [derivada, degraus, t]);

  function handleSubmit(evento: React.FormEvent) {
    evento.preventDefault();
    setErroTecnico(null);

    // Os dois campos vazios = "volte ao que vem do sistema". A action traduz esse
    // par de `null` em apagar a chave inteira, e não em gravar um envelope vazio.
    const lido = marcaDaOrganizacaoSchema.safeParse({
      app_name: nomeLimpo.length > 0 ? nomeLimpo : null,
      accent_hex: hexLimpo.length > 0 ? hexLimpo : null,
    });
    if (!lido.success) {
      toast.error(t("Confira os campos: algum valor não está no formato esperado."));
      return;
    }

    startTransition(async () => {
      const resultado = await updateMarcaDaOrganizacao(lido.data);
      if (resultado.ok) {
        toast.success(t("Marca salva."));
        // O bloco de cor e o nome no menu são emitidos pelo LAYOUT de `/app`, e a
        // action já revalidou `/app` como layout. O refresh é o que traz esse
        // render novo para esta aba — sem ele a pessoa salvaria, veria "ok" e
        // continuaria navegando com a cor velha até recarregar na mão.
        router.refresh();
        return;
      }
      toast.error(t(ERRO_EM_PORTUGUES[resultado.error] ?? "Não consegui salvar a marca agora."));
      // Recusa que esta tela não sabe nomear não pode virar só um toast genérico:
      // o texto cru é o que torna o problema diagnosticável para quem tem acesso
      // ao servidor. Falhar fechado na ação, aberto na informação.
      if (!ERRO_EM_PORTUGUES[resultado.error]) setErroTecnico(resultado.error);
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {perfil ? (
        <Card className="flex flex-col items-center gap-6 p-6 sm:flex-row sm:p-8">
          <div className="group relative shrink-0">
            <FotoDaEmpresa
              tamanho="xl"
              nome={resolvida.name}
              logoUrl={logoAoVivo}
              cor={ehHexValido(hexLimpo) ? normalizarHex(hexLimpo) : null}
            />
            <button
              type="button"
              aria-label={t("Trocar a logo da empresa")}
              onClick={() => document.getElementById("logo-organizacao")?.click()}
              className="absolute inset-0 flex items-center justify-center rounded-3xl bg-black/50 text-white opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-hidden"
            >
              <Camera size={26} weight="bold" aria-hidden />
            </button>
          </div>
          <div className="min-w-0 flex-1 text-center sm:text-left">
            <h2 className="truncate text-2xl font-semibold tracking-tight text-text">
              {resolvida.name}
            </h2>
            {perfil.razaoSocial || perfil.cnpj ? (
              <p className="mt-1 truncate text-sm text-text-muted">
                {[perfil.razaoSocial, perfil.cnpj ? `CNPJ ${perfil.cnpj}` : null]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            ) : null}
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2 sm:justify-start">
              <span className="inline-flex items-center gap-2 rounded-full border border-border bg-surface-elevated px-3 py-1 text-xs text-text-muted">
                <span
                  aria-hidden
                  className="h-3.5 w-3.5 rounded-full border border-border"
                  style={{
                    backgroundColor: ehHexValido(hexLimpo)
                      ? normalizarHex(hexLimpo)
                      : COR_NEUTRA_DO_SELETOR,
                  }}
                />
                {ehHexValido(hexLimpo) ? normalizarHex(hexLimpo) : t("cor do sistema")}
              </span>
              <span className="rounded-full border border-border bg-surface-elevated px-3 py-1 text-xs text-text-muted">
                {logoAoVivo ? t("Logo da empresa definida") : t("Sem logo — aparecem as iniciais")}
              </span>
            </div>
          </div>
        </Card>
      ) : null}

      <div className="grid items-stretch gap-6 lg:grid-cols-2">
        <Card className="space-y-5 p-6">
          <h2 className="text-base font-semibold tracking-tight text-text">{t("Nome e cor")}</h2>

          <div className="space-y-2">
            <Label htmlFor="org_app_name">{t("Nome da sua empresa")}</Label>
            <Input
              id="org_app_name"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              // O placeholder é o nome EM VIGOR sem esta camada, e não um texto
              // fixo: é assim que o campo vazio responde "e se eu não preencher?".
              placeholder={semAOrganizacao.name}
              maxLength={120}
              autoComplete="off"
            />
            <p className="text-xs text-text-muted">
              {t("Aparece no menu lateral, para quem trabalha aqui. Deixe em branco para usar")}{" "}
              {semAOrganizacao.name}.
            </p>
          </div>

          <div className="space-y-3">
            <Label htmlFor="org_accent_hex">{t("Cor da sua marca")}</Label>
            <div className="flex flex-wrap items-center gap-3">
              {/* Atalho, nunca o controle principal: o seletor do navegador escolhe
                  UM pixel e não mostra o que o sistema faz com ele. Quem ensina é a
                  escala abaixo. */}
              <label
                className="relative h-11 w-11 shrink-0 cursor-pointer overflow-hidden rounded-xl border border-border shadow-xs"
                style={{
                  backgroundColor: ehHexValido(hexLimpo)
                    ? normalizarHex(hexLimpo)
                    : COR_NEUTRA_DO_SELETOR,
                }}
              >
                <span className="sr-only">{t("Escolher a cor visualmente")}</span>
                <input
                  type="color"
                  value={ehHexValido(hexLimpo) ? normalizarHex(hexLimpo) : COR_NEUTRA_DO_SELETOR}
                  onChange={(e) => setHex(e.target.value)}
                  className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                />
              </label>
              <Input
                id="org_accent_hex"
                value={hex}
                onChange={(e) => setHex(e.target.value)}
                placeholder="#7a5cd6"
                spellCheck={false}
                autoComplete="off"
                aria-invalid={!hexValido}
                aria-describedby="ajuda-da-cor-da-organizacao"
                className="w-36 font-mono"
              />
              {hexLimpo.length > 0 && !hexValido ? (
                <span className="text-sm text-error-fg">
                  {t("Use um código de cor como #7a5cd6.")}
                </span>
              ) : null}
            </div>
            {/* Sugestões prontas: um clique e a cor entra no campo. */}
            <div className="flex flex-wrap gap-2" role="group" aria-label={t("Cores sugeridas")}>
              {PALETA_DE_CLIENTES.map((cor) => (
                <button
                  key={cor}
                  type="button"
                  title={cor}
                  aria-label={cor}
                  onClick={() => setHex(cor)}
                  className="h-7 w-7 rounded-full border border-border shadow-xs transition-transform hover:scale-110 focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:outline-hidden"
                  style={{ backgroundColor: cor }}
                />
              ))}
            </div>
            <p id="ajuda-da-cor-da-organizacao" className="text-xs text-text-muted">
              {t("Deixe em branco para voltar à cor que o sistema já usa.")}
            </p>
          </div>

          {derivada ? (
            <div className="space-y-2">
              <p className="text-sm text-text-muted">
                {t(
                  "A partir da sua cor o sistema monta esta escala e escolhe, dentro dela, o tom que vai nos botões:",
                )}
              </p>
              <TiraDeTons tons={derivada.rampa} legenda={legenda} />
              {/* Fato de desenho do produto, não diagnóstico desta cor: o modo
                  escuro parte de um tom mais claro da escala por construção. Sem
                  esta linha, ver dois tons marcados na escala parece incoerência. */}
              <p className="text-xs text-text-muted">
                {t(
                  "No modo escuro o sistema usa naturalmente um tom mais claro da escala, para a cor não se perder no fundo escuro.",
                )}
              </p>
            </div>
          ) : null}
        </Card>

        {/*
          O logo fica ao lado do nome e da cor porque, para quem administra a empresa, é a mesma
          pergunta ("como minha empresa aparece"). O que o separa é o mecanismo — ele sobe na hora,
          sem passar pelo Salvar —, e a própria caixa explica.
        */}
        <Card className="space-y-4 p-6">
          <h2 className="text-base font-semibold tracking-tight text-text">{t("Logo")}</h2>
          <CampoDeLogo
            escopo="organizacao"
            // Literal, nunca memoizado: a identidade deste objeto é o que diz ao
            // campo que houve render NOVO do servidor. Ver os Props de CampoDeLogo.
            logoDaCamada={{
              url: resolvida.origens.logoUrl === "organizacao" ? resolvida.logoUrl : null,
              escuraUrl:
                resolvida.origens.logoDarkUrl === "organizacao" ? resolvida.logoDarkUrl : null,
            }}
            logoHerdado={semAOrganizacao.logoUrl}
            logoEscuroHerdado={semAOrganizacao.logoDarkUrl}
            // Texto-fonte cru, não traduzido aqui: CampoDeLogo já chama t()
            // internamente sobre esta prop (ver componente compartilhado).
            origemDoHerdado="de quem instalou o sistema"
            nomeEmVigor={resolvida.name}
            aoMudarLogo={setLogoAoVivo}
          />
        </Card>
      </div>

      <div className="flex items-center justify-end gap-3">
        {erroTecnico ? (
          <span className="font-mono text-xs text-text-muted">{erroTecnico}</span>
        ) : null}
        <Button type="submit" disabled={isPending || !hexValido}>
          {isPending ? t("Salvando…") : t("Salvar")}
        </Button>
      </div>

      {/* A parte técnica (de onde vem cada campo e o que a marca ainda não muda) fica recolhida: é
          consulta, não rotina. */}
      <details className="group rounded-[22px] border border-border bg-surface">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-6 py-4 text-sm font-medium text-text">
          {t("Como a marca é aplicada (avançado)")}
          <span aria-hidden className="text-text-muted transition-transform group-open:rotate-90">
            ›
          </span>
        </summary>
        <div className="grid gap-6 border-t border-border p-6 lg:grid-cols-2">
          {/*
        O LAÇO DE RETORNO desta feature (invariante 7 do Sistema Vivo).

        Sem este bloco, a pessoa que colasse um amarelo e visse outro tom nos
        botões concluiria que o produto está quebrado — e a única resposta
        disponível seria abrir um chamado. Aqui o sistema conta o que fez com a
        cor dela, e de onde vem cada campo, com os motivos que o próprio motor
        emitiu (nunca uma conclusão que a tela tirou por conta).
      */}
          <div className="space-y-3">
            <div>
              <h2 className="text-base font-semibold tracking-tight text-text">
                {t("De onde vem cada coisa")}
              </h2>
              <p className="text-sm text-text-muted">
                {t("Considerando o que está nos campos acima.")}
              </p>
            </div>

            <div>
              <LinhaDeOrigem
                campo={t("Nome")}
                valor={origemEmPortugues(resolvida.origens.nome, t)}
              />
              <LinhaDeOrigem campo={t("Cor")} valor={origemEmPortugues(resolvida.origens.cor, t)} />
              <LinhaDeOrigem
                campo={t("Logo")}
                valor={origemEmPortugues(resolvida.origens.logoUrl, t)}
              />
            </div>

            {avisos.length > 0 ? (
              <ul className="space-y-1.5">
                {avisos.map((aviso) => (
                  <li key={aviso.texto} className={`text-sm ${CLASSE_DO_TOM[aviso.tom]}`}>
                    {t(aviso.texto)}
                  </li>
                ))}
              </ul>
            ) : null}

            {!serializacao.css && resolvida.cor ? (
              <p className="text-sm text-error-fg">
                {t(
                  "Do jeito que está, esta cor não chegaria à tela: o sistema continuaria com a cor que já usa.",
                )}
              </p>
            ) : null}
          </div>

          {/*
        O bloco honesto. Sem ele, a pessoa troca a cor, encontra o nome antigo em
        algum canto do produto e conclui que não funcionou — e "não funcionou" é
        o que ela vai repetir para o fornecedor dela.
      */}
          <div className="space-y-2">
            <h2 className="text-base font-semibold tracking-tight text-text">
              {t("O que isto ainda não muda")}
            </h2>
            <ul className="list-disc space-y-1 pl-5 text-sm text-text-muted">
              <li>
                {t(
                  "O título da aba do navegador continua com o nome do sistema, e não com o da sua empresa.",
                )}
              </li>
              <li>
                {t(
                  "A tela de entrada é sempre a do sistema: quando alguém digita a senha, ainda não dá para saber de qual empresa ele é.",
                )}
              </li>
              {/*
            Este item dizia "os e-mails, o PDF de LGPD e o autenticador também
            usam o nome do sistema", e a Fase 4 tornou as duas primeiras partes
            falsas: `marcaDaSaida(organizationId)` resolve a organização
            primeiro, e o relatório de LGPD passou a nomear o CONTROLADOR
            (razão social) de propósito — nomear a marca ali inverteria os
            papéis num documento com peso legal.
          */}
              <li>
                {t(
                  "Os e-mails que este sistema envia (convite de time, pedidos de LGPD) já saem com o nome da sua empresa.",
                )}
              </li>
              <li>
                {t(
                  'O relatório de LGPD entregue ao cliente traz a RAZÃO SOCIAL da sua empresa, e não o nome aqui de cima — é ela que responde legalmente pelos dados. Confira o campo "Razão social" em Configurações → Organização.',
                )}
              </li>
              <li>
                {t(
                  "O aplicativo de verificação em duas etapas continua registrando o nome do sistema: o cadastro acontece antes de saber de qual empresa a pessoa é.",
                )}
              </li>
              {/*
            Esta linha dizia "o logo continua sendo o de quem instalou o
            sistema". Deixou de ser verdade no instante em que o campo de logo
            acima passou a existir — e frase honesta que envelheceu é pior que
            frase ausente, porque quem a lê para de procurar o campo.
          */}
              <li>
                {t(
                  "O logo que você subir aqui aparece no menu lateral, para quem trabalha nesta empresa. A tela de entrada continua com o logo de quem instalou o sistema: ali ainda não dá para saber de qual empresa a pessoa é.",
                )}
              </li>
            </ul>
          </div>
        </div>
      </details>
    </form>
  );
}
