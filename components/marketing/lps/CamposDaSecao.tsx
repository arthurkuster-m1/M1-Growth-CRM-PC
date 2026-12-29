"use client";

import { BOTAO, CAMPO } from "@/components/conteudo/Pecas";
import { SelectDoApp } from "@/components/ui/SelectDoApp";
import {
  DISPOSICOES,
  LIMITE_DE_OPCOES,
  MODOS_DO_TEXTO,
  TIPOS_DE_PASSO,
  TIPOS_DE_RESPOSTA,
  TIPOS_DE_SECAO,
  type Disposicao,
  type ModoDoTexto,
  type SecaoDaPagina,
  type TipoDeResposta,
  type TipoDeSecao,
} from "@/lib/marketing/landing-pages-central";
import {
  ROTULO_DA_DISPOSICAO,
  ROTULO_DA_RESPOSTA,
  ROTULO_DA_SECAO,
  ROTULO_DO_MODO,
  temOpcoes,
} from "@/lib/marketing/landing-pages-modelos";
import { Plus, Trash } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

const COM_BOTAO: TipoDeSecao[] = [
  "capa",
  "topo",
  "oferta",
  "formulario",
  "contato",
  "agenda",
  "final",
];

/** O nome dos campos muda com o tipo: quem escreve uma pergunta não pensa em "título" e "textos". */
const ROTULOS: Partial<Record<TipoDeSecao, { titulo: string; texto: string; dica: string }>> = {
  capa: {
    titulo: "Título da capa",
    texto: "Tópicos (um por linha)",
    dica: "O que a pessoa ganha, em 3 ou 4 linhas curtas.",
  },
  pergunta: {
    titulo: "Pergunta",
    texto: "Linha de apoio (opcional)",
    dica: "Uma explicação pequena embaixo da pergunta.",
  },
  mensagem: {
    titulo: "Mensagem",
    texto: "Continuação (opcional)",
    dica: "Os próximos balões, um por linha.",
  },
  contato: { titulo: "Título", texto: "Textos", dica: "O que pedir e o que dizer." },
  agenda: { titulo: "Título", texto: "Textos", dica: "Nome da reunião e quanto dura." },
  final: { titulo: "Título", texto: "Textos", dica: "O que acontece agora." },
};
const PADRAO = {
  titulo: "Título",
  texto: "Textos",
  dica: "O que está escrito: subtítulo, itens, botão…",
};

/** Os campos de uma seção aberta, conforme o tipo dela. */
export function CamposDaSecao({
  secao: s,
  podeEditar,
  aoMudar,
}: {
  secao: SecaoDaPagina;
  podeEditar: boolean;
  aoMudar: (patch: Partial<SecaoDaPagina>) => void;
}) {
  const passo = TIPOS_DE_PASSO.includes(s.tipo);
  const perguntou = s.tipo === "pergunta" || s.tipo === "mensagem";
  const rotulos = ROTULOS[s.tipo] ?? PADRAO;
  const linha = (campo: "titulo" | "botao", rotulo: string, max: number) => (
    <label className="grid gap-1.5 text-sm font-medium">
      {rotulo}
      <input
        value={s[campo] ?? ""}
        maxLength={max}
        disabled={!podeEditar}
        onChange={(e) => aoMudar({ [campo]: e.target.value })}
        className={cn(CAMPO, "font-normal")}
      />
    </label>
  );
  const area = (
    campo: "texto" | "visual" | "para_quem",
    rotulo: string,
    max: number,
    linhas: number,
    dica: string,
  ) => (
    <label className="grid gap-1.5 text-sm font-medium">
      {rotulo}
      <textarea
        value={s[campo] ?? ""}
        rows={linhas}
        maxLength={max}
        disabled={!podeEditar}
        placeholder={dica}
        onChange={(e) => aoMudar({ [campo]: e.target.value })}
        className={cn(CAMPO, "py-2.5 leading-relaxed font-normal")}
      />
    </label>
  );

  return (
    <div className="grid grid-cols-1 gap-4 border-t p-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Escolha
          rotulo="Tipo de seção"
          valor={s.tipo}
          opcoes={TIPOS_DE_SECAO.map((x) => [x, ROTULO_DA_SECAO[x]])}
          podeEditar={podeEditar}
          aoMudar={(v) => aoMudar({ tipo: v as TipoDeSecao })}
        />
        <Escolha
          rotulo="O que escrevi aqui é"
          valor={s.modo ?? ""}
          opcoes={[
            ["", "Não definido"],
            ...MODOS_DO_TEXTO.map((x): [string, string] => [x, ROTULO_DO_MODO[x]]),
          ]}
          podeEditar={podeEditar}
          aoMudar={(v) => aoMudar({ modo: (v || undefined) as ModoDoTexto | undefined })}
        />
        {passo ? null : (
          <Escolha
            rotulo="Disposição"
            valor={s.disposicao}
            opcoes={DISPOSICOES.map((x) => [x, ROTULO_DA_DISPOSICAO[x]])}
            podeEditar={podeEditar}
            aoMudar={(v) => aoMudar({ disposicao: v as Disposicao })}
          />
        )}
      </div>
      {linha("titulo", rotulos.titulo, 300)}
      {area("texto", rotulos.texto, 10_000, perguntou ? 2 : 4, rotulos.dica)}
      {s.tipo === "capa"
        ? area("para_quem", "Para quem é", 600, 2, "A linha em itálico: quem é o público.")
        : null}
      {perguntou ? (
        <Escolha
          rotulo={s.tipo === "mensagem" ? "O que a pessoa responde" : "Tipo de resposta"}
          valor={s.resposta ?? ""}
          opcoes={[
            ["", s.tipo === "mensagem" ? "Nada, a conversa segue" : "A IA escolhe"],
            ...TIPOS_DE_RESPOSTA.map((x): [string, string] => [x, ROTULO_DA_RESPOSTA[x]]),
          ]}
          podeEditar={podeEditar}
          aoMudar={(v) => aoMudar({ resposta: (v || undefined) as TipoDeResposta | undefined })}
        />
      ) : null}
      {temOpcoes(s) ? <Opcoes secao={s} podeEditar={podeEditar} aoMudar={aoMudar} /> : null}
      {COM_BOTAO.includes(s.tipo) ? linha("botao", "Texto do botão", 200) : null}
      {area(
        "visual",
        passo ? "Observações (opcional)" : "Visual",
        4_000,
        passo ? 2 : 3,
        "Imagens, cores, movimento, links de referência…",
      )}
    </div>
  );
}

function Escolha({
  rotulo,
  valor,
  opcoes,
  podeEditar,
  aoMudar,
}: {
  rotulo: string;
  valor: string;
  opcoes: [string, string][];
  podeEditar: boolean;
  aoMudar: (valor: string) => void;
}) {
  return (
    <div className="grid content-start gap-1.5">
      <span className="text-sm font-medium">{rotulo}</span>
      <SelectDoApp
        aria-label={rotulo}
        className={CAMPO}
        disabled={!podeEditar}
        value={valor}
        onChange={(e) => aoMudar(e.target.value)}
      >
        {opcoes.map(([id, texto]) => (
          <option key={id} value={id}>
            {texto}
          </option>
        ))}
      </SelectDoApp>
    </div>
  );
}

function Opcoes({
  secao,
  podeEditar,
  aoMudar,
}: {
  secao: SecaoDaPagina;
  podeEditar: boolean;
  aoMudar: (patch: Partial<SecaoDaPagina>) => void;
}) {
  const opcoes = secao.opcoes ?? [];
  const trocar = (i: number, patch: Partial<(typeof opcoes)[number]>) =>
    aoMudar({ opcoes: opcoes.map((o, n) => (n === i ? { ...o, ...patch } : o)) });
  return (
    <fieldset className="grid min-w-0 grid-cols-1 gap-2">
      <legend className="mb-1.5 text-sm font-medium">Opções de resposta</legend>
      {opcoes.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Sem opções aqui, a IA escreve. Marque &quot;Fora do perfil&quot; em quem não deve seguir.
        </p>
      ) : null}
      {opcoes.map((o, i) => (
        <div key={i} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1">
          <input
            value={o.texto}
            maxLength={300}
            disabled={!podeEditar}
            aria-label={`Opção ${i + 1}`}
            onChange={(e) => trocar(i, { texto: e.target.value })}
            className={CAMPO}
          />
          <div className="flex items-center gap-1 max-sm:contents">
            <label className="flex min-h-11 items-center gap-2 px-2 text-sm max-sm:order-1 max-sm:col-span-2">
              <input
                type="checkbox"
                checked={o.fora ?? false}
                disabled={!podeEditar}
                onChange={(e) => trocar(i, { fora: e.target.checked || undefined })}
                className="size-5 shrink-0 accent-primary"
              />
              Fora do perfil
            </label>
            {podeEditar ? (
              <button
                type="button"
                aria-label={`Apagar a opção ${i + 1}`}
                onClick={() => aoMudar({ opcoes: opcoes.filter((_, n) => n !== i) })}
                className="grid size-11 shrink-0 place-items-center rounded-xl text-muted-foreground hover:bg-secondary hover:text-error-fg"
              >
                <Trash size={16} aria-hidden />
              </button>
            ) : null}
          </div>
        </div>
      ))}
      {podeEditar && opcoes.length < LIMITE_DE_OPCOES ? (
        <button
          type="button"
          onClick={() => aoMudar({ opcoes: [...opcoes, { texto: "" }] })}
          className={cn(BOTAO, "justify-self-start")}
        >
          <Plus size={16} aria-hidden />
          Adicionar opção
        </button>
      ) : null}
    </fieldset>
  );
}
