"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { SelectDoApp } from "@/components/ui/SelectDoApp";
import { apiClient } from "@/lib/api/client";
import {
  AREAS_DA_FASE,
  FASES_DA_TRILHA,
  MOTORES,
  NOME_DA_AREA,
  NOME_DA_FASE,
  RECORRENCIAS,
  type AcaoDaTrilha,
  type AreaDaTrilha,
  type FaseDaTrilha,
  type PrazoDaAcao,
} from "@/lib/guia/trilha";
import { ROTULO_DO_RITMO } from "@/lib/guia/trilha-tarefas";
import { cn } from "@/lib/utils";

type AcaoEditavel = AcaoDaTrilha & { editada: boolean };
interface Resposta {
  disponivel: boolean;
  acoes: AcaoEditavel[];
  ocultas: Array<{ id: string; titulo: string; fase: FaseDaTrilha; area: AreaDaTrilha }>;
  passos: Array<{ id: string; titulo: string }>;
  empresas: Array<{ id: string; nome: string }>;
}

const chaveDe = (empresaId: string | null) =>
  ["admin", "guia", "acoes", empresaId ?? "padrao"] as const;
const BASE = "/api/v1/admin/guia/acoes";
const CAMPO =
  "block w-full min-h-12 rounded-xl border bg-background px-4 py-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring";
const BOTAO = "min-h-11 rounded-xl border px-4 py-2 text-base font-medium disabled:opacity-50";
const BOTAO_PRIMARIO =
  "min-h-11 rounded-xl bg-primary px-4 py-2 text-base font-medium text-primary-foreground disabled:opacity-50";

function resumoDoPrazo(p: PrazoDaAcao): string {
  if ("dias" in p)
    return p.dias[0] === p.dias[1] ? `dia ${p.dias[0]}` : `dias ${p.dias[0]} a ${p.dias[1]}`;
  if ("recorrencia" in p) return ROTULO_DO_RITMO[p.recorrencia];
  return "quando houver demanda";
}

interface Subtarefa {
  id?: string;
  texto: string;
  href: string;
  passo?: string;
  soFechamento?: readonly string[];
}

interface Rascunho {
  titulo: string;
  tipo: "ciencia" | "arte";
  quem: "agencia" | "cliente" | "ambos";
  tipoDePrazo: "dias" | "recorrencia" | "sobDemanda";
  de: string;
  ate: string;
  recorrencia: (typeof RECORRENCIAS)[number];
  onde: string;
  href: string;
  dica: string;
  passo: string;
  motor: string;
  pulaNaRapida: boolean;
  subtarefas: Subtarefa[];
}

function rascunhoDe(a?: AcaoEditavel): Rascunho {
  const p = a?.prazo ?? { sobDemanda: true as const };
  return {
    titulo: a?.titulo ?? "",
    tipo: a?.tipo ?? "ciencia",
    quem: a?.quem ?? "ambos",
    tipoDePrazo: "dias" in p ? "dias" : "recorrencia" in p ? "recorrencia" : "sobDemanda",
    de: "dias" in p ? String(p.dias[0]) : "1",
    ate: "dias" in p ? String(p.dias[1]) : "1",
    recorrencia: "recorrencia" in p ? p.recorrencia : "semanal",
    onde: a?.onde ?? "",
    href: a?.href ?? "",
    dica: a?.dica ?? "",
    passo: a?.passo ?? "",
    motor: a?.motor ?? "",
    pulaNaRapida: a?.rapida === "pula",
    subtarefas: (a?.configuracoes ?? []).map((c) => ({
      id: c.id,
      texto: c.texto,
      href: c.href ?? "",
      passo: c.passo,
      soFechamento: c.soFechamento,
    })),
  };
}

function corpoDe(r: Rascunho, alvo: { id?: string; fase: FaseDaTrilha; area: AreaDaTrilha }) {
  const prazo: PrazoDaAcao =
    r.tipoDePrazo === "dias"
      ? { dias: [Number(r.de) || 1, Number(r.ate) || Number(r.de) || 1] }
      : r.tipoDePrazo === "recorrencia"
        ? { recorrencia: r.recorrencia }
        : { sobDemanda: true };
  return {
    ...(alvo.id ? { id: alvo.id } : { fase: alvo.fase, area: alvo.area }),
    titulo: r.titulo.trim(),
    tipo: r.tipo,
    quem: r.quem,
    prazo,
    onde: r.onde.trim(),
    href: r.href.trim(),
    dica: r.dica.trim(),
    passo: r.passo,
    motor: r.motor,
    ...(r.pulaNaRapida ? { rapida: "pula" as const } : {}),
    configuracoes: r.subtarefas
      .filter((s) => s.texto.trim() !== "")
      .map((s) => ({
        ...(s.id ? { id: s.id } : {}),
        texto: s.texto.trim(),
        ...(s.href.trim() ? { href: s.href.trim() } : {}),
        ...(s.passo ? { passo: s.passo } : {}),
        ...(s.soFechamento?.length ? { soFechamento: [...s.soFechamento] } : {}),
      })),
  };
}

/**
 * Ao editar uma tarefa existente, só vai o que MUDOU: o resto continua seguindo o catálogo (assim uma
 * melhoria futura no código ainda chega nas tarefas que a agência não tocou).
 */
export function soOQueMudou(
  novo: ReturnType<typeof corpoDe>,
  antigo: ReturnType<typeof corpoDe>,
): Record<string, unknown> {
  const saida: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(novo)) {
    if (
      k === "id" ||
      JSON.stringify(v) !== JSON.stringify((antigo as Record<string, unknown>)[k])
    ) {
      saida[k] = v;
    }
  }
  return saida;
}

function Formulario({
  inicial,
  passos,
  salvando,
  erro,
  onSalvar,
  onCancelar,
}: {
  inicial: Rascunho;
  passos: Resposta["passos"];
  salvando: boolean;
  erro: string | null;
  onSalvar: (r: Rascunho) => void;
  onCancelar: () => void;
}) {
  const [r, setR] = useState(inicial);
  const mudar = <K extends keyof Rascunho>(k: K, v: Rascunho[K]) => setR((x) => ({ ...x, [k]: v }));
  const rotulo = "text-base font-medium";
  return (
    <form
      className="grid gap-4 rounded-2xl border bg-card p-4"
      aria-label="Editar tarefa"
      onSubmit={(e) => {
        e.preventDefault();
        onSalvar(r);
      }}
    >
      <label className="grid gap-1.5">
        <span className={rotulo}>Título da tarefa</span>
        <input
          className={CAMPO}
          value={r.titulo}
          maxLength={200}
          onChange={(e) => mudar("titulo", e.target.value)}
        />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="grid gap-1.5">
          <span className={rotulo}>Quem faz</span>
          <SelectDoApp
            className={CAMPO}
            value={r.quem}
            onChange={(e) => mudar("quem", e.target.value as Rascunho["quem"])}
          >
            <option value="agencia">Agência</option>
            <option value="cliente">Cliente</option>
            <option value="ambos">Agência e cliente</option>
          </SelectDoApp>
        </label>
        <label className="grid gap-1.5">
          <span className={rotulo}>Tipo</span>
          <SelectDoApp
            className={CAMPO}
            value={r.tipo}
            onChange={(e) => mudar("tipo", e.target.value as Rascunho["tipo"])}
          >
            <option value="ciencia">Ciência (dá para verificar)</option>
            <option value="arte">Arte (decisão humana)</option>
          </SelectDoApp>
        </label>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <label className="grid gap-1.5">
          <span className={rotulo}>Quando</span>
          <SelectDoApp
            className={CAMPO}
            value={r.tipoDePrazo}
            onChange={(e) => mudar("tipoDePrazo", e.target.value as Rascunho["tipoDePrazo"])}
          >
            <option value="dias">Em dias da fase</option>
            <option value="recorrencia">Repete</option>
            <option value="sobDemanda">Quando houver demanda</option>
          </SelectDoApp>
        </label>
        {r.tipoDePrazo === "dias" ? (
          <>
            <label className="grid gap-1.5">
              <span className={rotulo}>Do dia</span>
              <input
                className={CAMPO}
                inputMode="numeric"
                value={r.de}
                onChange={(e) => mudar("de", e.target.value)}
              />
            </label>
            <label className="grid gap-1.5">
              <span className={rotulo}>Até o dia</span>
              <input
                className={CAMPO}
                inputMode="numeric"
                value={r.ate}
                onChange={(e) => mudar("ate", e.target.value)}
              />
            </label>
          </>
        ) : null}
        {r.tipoDePrazo === "recorrencia" ? (
          <label className="grid gap-1.5 sm:col-span-2">
            <span className={rotulo}>Ritmo</span>
            <SelectDoApp
              className={CAMPO}
              value={r.recorrencia}
              onChange={(e) => mudar("recorrencia", e.target.value as Rascunho["recorrencia"])}
            >
              {RECORRENCIAS.map((x) => (
                <option key={x} value={x}>
                  {ROTULO_DO_RITMO[x]}
                </option>
              ))}
            </SelectDoApp>
          </label>
        ) : null}
      </div>
      <label className="grid gap-1.5">
        <span className={rotulo}>Onde fazer (texto)</span>
        <input
          className={CAMPO}
          value={r.onde}
          maxLength={200}
          placeholder="Ex.: Estratégia › Persona"
          onChange={(e) => mudar("onde", e.target.value)}
        />
      </label>
      <label className="grid gap-1.5">
        <span className={rotulo}>Link do botão “Onde fazer”</span>
        <input
          className={CAMPO}
          value={r.href}
          maxLength={500}
          placeholder="/app/marketing/estrategia ou https://…"
          onChange={(e) => mudar("href", e.target.value)}
        />
        <span className="text-sm text-muted-foreground">
          Endereço do app (começa com /app/) ou um https. Vazio usa o padrão do Guia.
        </span>
      </label>
      <label className="grid gap-1.5">
        <span className={rotulo}>Dica</span>
        <textarea
          className={CAMPO}
          rows={3}
          value={r.dica}
          maxLength={1000}
          onChange={(e) => mudar("dica", e.target.value)}
        />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="grid gap-1.5">
          <span className={rotulo}>O app marca como feita quando…</span>
          <SelectDoApp
            className={CAMPO}
            value={r.passo}
            onChange={(e) => mudar("passo", e.target.value)}
          >
            <option value="">Marcar à mão (o app não lê)</option>
            {passos.map((p) => (
              <option key={p.id} value={p.id}>
                {p.id} · {p.titulo}
              </option>
            ))}
          </SelectDoApp>
        </label>
        <label className="grid gap-1.5">
          <span className={rotulo}>Só vale se o motor estiver ligado</span>
          <SelectDoApp
            className={CAMPO}
            value={r.motor}
            onChange={(e) => mudar("motor", e.target.value)}
          >
            <option value="">Todos os clientes</option>
            {MOTORES.map((m) => (
              <option key={m.id} value={m.id}>
                {m.nome}
              </option>
            ))}
          </SelectDoApp>
        </label>
      </div>
      <label className="flex min-h-11 items-center gap-3 text-base">
        <input
          type="checkbox"
          className="size-5 accent-primary"
          checked={r.pulaNaRapida}
          onChange={(e) => mudar("pulaNaRapida", e.target.checked)}
        />
        Pular na trilha rápida (quem já vende com regularidade)
      </label>

      <fieldset className="grid gap-3 rounded-xl border p-3">
        <legend className="px-1 text-base font-semibold">Subtarefas (o que preencher)</legend>
        {r.subtarefas.map((s, i) => (
          <div key={s.id ?? `nova-${i}`} className="grid gap-2 rounded-xl bg-secondary p-3">
            <input
              aria-label={`Subtarefa ${i + 1}`}
              className={CAMPO}
              value={s.texto}
              maxLength={200}
              placeholder="O que precisa ser preenchido"
              onChange={(e) =>
                mudar(
                  "subtarefas",
                  r.subtarefas.map((x, j) => (j === i ? { ...x, texto: e.target.value } : x)),
                )
              }
            />
            <input
              aria-label={`Link da subtarefa ${i + 1}`}
              className={CAMPO}
              value={s.href}
              maxLength={500}
              placeholder="Link do botão Configurar (/app/… ou https://…)"
              onChange={(e) =>
                mudar(
                  "subtarefas",
                  r.subtarefas.map((x, j) => (j === i ? { ...x, href: e.target.value } : x)),
                )
              }
            />
            <button
              type="button"
              className={BOTAO}
              onClick={() =>
                mudar(
                  "subtarefas",
                  r.subtarefas.filter((_, j) => j !== i),
                )
              }
            >
              Remover subtarefa
            </button>
          </div>
        ))}
        <button
          type="button"
          className={BOTAO}
          onClick={() => mudar("subtarefas", [...r.subtarefas, { texto: "", href: "" }])}
        >
          + Adicionar subtarefa
        </button>
      </fieldset>

      {erro ? (
        <p role="alert" className="rounded-xl bg-destructive/10 px-4 py-3 text-base">
          {erro}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          disabled={salvando || r.titulo.trim() === ""}
          className={BOTAO_PRIMARIO}
        >
          {salvando ? "Salvando…" : "Salvar"}
        </button>
        <button type="button" className={BOTAO} onClick={onCancelar}>
          Cancelar
        </button>
      </div>
    </form>
  );
}

interface Verificacao {
  migrations: Array<{ migration: string; titulo: string; aplicada: boolean; faltando: string[] }>;
}

/** Quais migrations do Guia já estão no banco desta instalação (consulta o banco de verdade). */
function VerificacaoDasMigrations() {
  const v = useQuery({
    queryKey: ["admin", "guia", "verificar"],
    queryFn: async () => (await apiClient.get<{ data: Verificacao }>(`${BASE}/verificar`)).data,
    staleTime: 0,
  });
  const lista = v.data?.migrations ?? [];
  const faltam = lista.filter((m) => !m.aplicada);
  return (
    <section aria-label="Migrations do Guia" className="grid gap-3 rounded-3xl border bg-card p-4">
      <h2 className="text-lg font-semibold">Migrations do Guia no banco</h2>
      {v.isLoading ? (
        <p className="text-base">Verificando…</p>
      ) : v.isError ? (
        <p role="alert" className="text-base">
          Não foi possível verificar agora.
        </p>
      ) : faltam.length === 0 ? (
        <p className="rounded-xl bg-success-bg px-4 py-3 text-base text-success-fg">
          Todas as {lista.length} migrations do Guia (0708 a 0718) estão aplicadas.
        </p>
      ) : (
        <p role="alert" className="rounded-xl bg-warning-bg px-4 py-3 text-base text-warning-fg">
          Faltam {faltam.length} de {lista.length}: {faltam.map((m) => m.migration).join(", ")}.
          Aplique na ordem, da menor para a maior.
        </p>
      )}
      <ul className="grid gap-1.5">
        {lista.map((m) => (
          <li
            key={m.migration}
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-base"
          >
            <span>
              <b>{m.migration}</b> · {m.titulo}
            </span>
            <span className={m.aplicada ? "text-success-fg" : "text-warning-fg"}>
              {m.aplicada ? "✓ aplicada" : `✗ falta: ${m.faltando.join(", ")}`}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function PainelDaConfiguracaoDoGuia() {
  const qc = useQueryClient();
  // `null` = o padrão da agência (todas as empresas); senão, os ajustes só daquela empresa.
  const [empresaId, setEmpresaId] = useState<string | null>(null);
  const CHAVE = chaveDe(empresaId);
  const q = useQuery({
    queryKey: CHAVE,
    queryFn: async () =>
      (await apiClient.get<{ data: Resposta }>(empresaId ? `${BASE}?empresa=${empresaId}` : BASE))
        .data,
  });
  const dela = empresaId ? { empresaId } : {};
  const [fase, setFase] = useState<FaseDaTrilha>(1);
  // `id` = editando essa tarefa; `nova` = criando na área.
  const [editando, setEditando] = useState<{ id?: string; area?: AreaDaTrilha } | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const recarregar = () => qc.invalidateQueries({ queryKey: CHAVE });

  const salvar = useMutation({
    mutationFn: async (corpo: unknown) => apiClient.put(BASE, { ...(corpo as object), ...dela }),
    onSuccess: async () => {
      setEditando(null);
      setErro(null);
      await recarregar();
    },
    onError: (e) => setErro((e as { message?: string }).message ?? "Não foi possível salvar."),
  });
  const excluir = useMutation({
    mutationFn: async (id: string) => apiClient.delete(BASE, { id, ...dela }),
    onSuccess: recarregar,
  });
  const reordenar = useMutation({
    mutationFn: async (p: { fase: FaseDaTrilha; area: AreaDaTrilha; ids: string[] }) =>
      apiClient.patch(BASE, { ...p, ...dela }),
    onMutate: async (p) => {
      // A tela já mostra a nova ordem; se o servidor recusar, volta para a que estava.
      await qc.cancelQueries({ queryKey: CHAVE });
      const antes = qc.getQueryData<Resposta>(CHAVE);
      if (antes) {
        const do_grupo = antes.acoes.filter((x) => x.fase === p.fase && x.area === p.area);
        const reordenadas = p.ids.flatMap((id) => do_grupo.filter((x) => x.id === id));
        let k = 0;
        qc.setQueryData<Resposta>(CHAVE, {
          ...antes,
          acoes: antes.acoes.map((x) =>
            x.fase === p.fase && x.area === p.area ? reordenadas[k++]! : x,
          ),
        });
      }
      return { antes };
    },
    onError: (_e, _p, ctx) => {
      if (ctx?.antes) qc.setQueryData(CHAVE, ctx.antes);
    },
    onSettled: recarregar,
  });
  const restaurar = useMutation({
    mutationFn: async (id: string) => apiClient.post(BASE, { id, ...dela }),
    onSuccess: recarregar,
  });

  const dados = q.data;
  function mover(
    lista: AcaoEditavel[],
    id: string,
    passo: -1 | 1,
    f: FaseDaTrilha,
    a: AreaDaTrilha,
  ) {
    const ids = lista.map((x) => x.id);
    const i = ids.indexOf(id);
    const j = i + passo;
    if (i < 0 || j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j]!, ids[i]!];
    reordenar.mutate({ fase: f, area: a, ids });
  }
  const acoesDaFase = (dados?.acoes ?? []).filter((x) => x.fase === fase);

  return (
    <div className="space-y-6 p-3 sm:p-0">
      <div className="grid gap-4 rounded-3xl border bg-card p-5">
        <h1 className="text-2xl font-semibold tracking-tight">Configuração do Guia</h1>
        <p className="mt-2 text-base text-muted-foreground">
          As tarefas da trilha, editáveis: mude título, prazo, quem faz, link e subtarefas, exclua o
          que não serve e crie tarefas novas em qualquer fase e área.
        </p>
        <label className="grid gap-1.5">
          <span className="text-base font-medium">Editar o Guia de</span>
          <SelectDoApp
            className={CAMPO}
            value={empresaId ?? ""}
            onChange={(e) => {
              setEmpresaId(e.target.value || null);
              setEditando(null);
              setErro(null);
            }}
          >
            <option value="">Todas as empresas (padrão da agência)</option>
            {(q.data?.empresas ?? []).map((o) => (
              <option key={o.id} value={o.id}>
                {o.nome}
              </option>
            ))}
          </SelectDoApp>
        </label>
        <p className="rounded-xl bg-secondary px-4 py-3 text-base">
          {empresaId
            ? "Você está ajustando SÓ esta empresa. O que você não mexer aqui segue o padrão da agência, inclusive as melhorias que você fizer nele depois."
            : "Você está editando o padrão: vale para todas as empresas, exceto onde você ajustou só uma."}
        </p>
      </div>

      <VerificacaoDasMigrations />

      {q.isLoading ? (
        <p className="rounded-2xl border bg-card p-4 text-base">Carregando…</p>
      ) : q.isError || !dados ? (
        <p role="alert" className="rounded-2xl border bg-card p-4 text-base">
          Não foi possível carregar a configuração do Guia.
        </p>
      ) : (
        <>
          {!dados.disponivel ? (
            <p
              role="alert"
              className="rounded-2xl border border-warning/40 bg-warning-bg p-4 text-base text-warning-fg"
            >
              O banco ainda não recebeu a atualização da configuração do Guia (migration{" "}
              {empresaId ? "0718" : "0716"}). Peça para aplicá-la na VPS: sem ela as edições não
              ficam salvas.
            </p>
          ) : null}

          <div role="group" aria-label="Fase" className="flex flex-wrap gap-2">
            {FASES_DA_TRILHA.map((f) => (
              <button
                key={f}
                type="button"
                aria-pressed={fase === f}
                onClick={() => {
                  setFase(f);
                  setEditando(null);
                }}
                className={cn(
                  "min-h-11 rounded-full border px-4 py-2 text-base font-medium",
                  fase === f ? "border-primary bg-accent-soft text-primary" : "bg-card",
                )}
              >
                Fase {f} · {NOME_DA_FASE[f]}
              </button>
            ))}
          </div>

          {AREAS_DA_FASE[fase].map((area) => {
            const lista = acoesDaFase.filter((x) => x.area === area);
            return (
              <section
                key={area}
                aria-label={NOME_DA_AREA[area]}
                className="grid gap-3 rounded-3xl border bg-card p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-lg font-semibold">
                    {NOME_DA_AREA[area]}{" "}
                    <span className="text-base font-normal text-muted-foreground">
                      ({lista.length})
                    </span>
                  </h2>
                  <button
                    type="button"
                    className={BOTAO}
                    onClick={() => {
                      setErro(null);
                      setEditando({ area });
                    }}
                  >
                    + Adicionar tarefa
                  </button>
                </div>

                {editando && !editando.id && editando.area === area ? (
                  <Formulario
                    inicial={rascunhoDe()}
                    passos={dados.passos}
                    salvando={salvar.isPending}
                    erro={erro}
                    onCancelar={() => setEditando(null)}
                    onSalvar={(r) => salvar.mutate(corpoDe(r, { fase, area }))}
                  />
                ) : null}

                <ul className="grid gap-2">
                  {lista.map((x) =>
                    editando?.id === x.id ? (
                      <li key={x.id}>
                        <Formulario
                          inicial={rascunhoDe(x)}
                          passos={dados.passos}
                          salvando={salvar.isPending}
                          erro={erro}
                          onCancelar={() => setEditando(null)}
                          onSalvar={(r) =>
                            salvar.mutate(
                              soOQueMudou(
                                corpoDe(r, { id: x.id, fase, area }),
                                corpoDe(rascunhoDe(x), { id: x.id, fase, area }),
                              ),
                            )
                          }
                        />
                      </li>
                    ) : (
                      <li key={x.id} className="grid gap-2 rounded-2xl border p-3">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <span className="min-w-0 text-base font-medium">{x.titulo}</span>
                          <span className="flex flex-wrap gap-1.5 text-sm">
                            {x.propria ? (
                              <span className="rounded-full bg-info-bg px-2.5 py-1 text-info-fg">
                                Nova
                              </span>
                            ) : null}
                            {x.editada ? (
                              <span className="rounded-full bg-secondary px-2.5 py-1">
                                {empresaId ? "Ajustada nesta empresa" : "Editada"}
                              </span>
                            ) : null}
                          </span>
                        </div>
                        <p className="text-sm text-muted-foreground">
                          {resumoDoPrazo(x.prazo)} ·{" "}
                          {x.quem === "agencia"
                            ? "agência"
                            : x.quem === "cliente"
                              ? "cliente"
                              : "agência e cliente"}
                          {x.configuracoes?.length ? ` · ${x.configuracoes.length} subtarefas` : ""}
                          {x.href ? ` · link: ${x.href}` : ""}
                        </p>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            className={BOTAO}
                            aria-label={`Subir: ${x.titulo}`}
                            disabled={reordenar.isPending || lista[0]?.id === x.id}
                            onClick={() => mover(lista, x.id, -1, fase, area)}
                          >
                            ↑ Subir
                          </button>
                          <button
                            type="button"
                            className={BOTAO}
                            aria-label={`Descer: ${x.titulo}`}
                            disabled={reordenar.isPending || lista.at(-1)?.id === x.id}
                            onClick={() => mover(lista, x.id, 1, fase, area)}
                          >
                            ↓ Descer
                          </button>
                          <button
                            type="button"
                            className={BOTAO}
                            onClick={() => {
                              setErro(null);
                              setEditando({ id: x.id });
                            }}
                          >
                            Editar
                          </button>
                          {x.editada && !x.propria ? (
                            <button
                              type="button"
                              className={BOTAO}
                              disabled={restaurar.isPending}
                              onClick={() => restaurar.mutate(x.id)}
                            >
                              Voltar ao padrão
                            </button>
                          ) : null}
                          <button
                            type="button"
                            className={BOTAO}
                            disabled={excluir.isPending}
                            onClick={() => {
                              if (window.confirm(`Excluir “${x.titulo}” do Guia?`))
                                excluir.mutate(x.id);
                            }}
                          >
                            Excluir
                          </button>
                        </div>
                      </li>
                    ),
                  )}
                </ul>
              </section>
            );
          })}

          {dados.ocultas.length > 0 ? (
            <section
              aria-label="Tarefas excluídas"
              className="grid gap-3 rounded-3xl border bg-card p-4"
            >
              <h2 className="text-lg font-semibold">Tarefas excluídas</h2>
              <ul className="grid gap-2">
                {dados.ocultas.map((o) => (
                  <li
                    key={o.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border p-3"
                  >
                    <span className="text-base">
                      {o.titulo}{" "}
                      <span className="text-sm text-muted-foreground">
                        (Fase {o.fase} · {NOME_DA_AREA[o.area]})
                      </span>
                    </span>
                    <button type="button" className={BOTAO} onClick={() => restaurar.mutate(o.id)}>
                      Restaurar
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </>
      )}
    </div>
  );
}
