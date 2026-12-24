"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

import {
  useAlterarMotor,
  type MotorLigadoDto,
  type PedidoDeMotor,
  type RespostaDaTrilha,
} from "@/hooks/guia/useTrilhaDoGuia";
import { SelectDoApp } from "@/components/ui/SelectDoApp";
import { apiClient } from "@/lib/api/client";
import { recomendarMotores } from "@/lib/guia/motores";
import { chaveDaPaginaDoMotor } from "@/lib/guia/pagina-do-motor";
import { MOTORES } from "@/lib/guia/trilha";
import { desfazerUltimo, registrarDesfazer } from "@/lib/motor/desfazer";
import { formatCentsBRL, parseReaisToCents } from "@/lib/money";
import { cn } from "@/lib/utils";

interface Membro {
  user_id: string;
  full_name: string | null;
}

const CAMPO =
  "w-full rounded-xl border bg-background min-h-12 px-4 py-3 text-base sm:text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring";

const nomeDoMotor = (id: string) => MOTORES.find((m) => m.id === id)?.nome ?? id;

function pedidoDe(m: MotorLigadoDto): PedidoDeMotor {
  return {
    motorId: m.motorId,
    ligado: true,
    responsavelId: m.responsavelId ?? "",
    meta: m.meta,
    verbaTesteCents: m.verbaTesteCents,
    janelaDias: m.janelaDias,
  };
}

function Formulario({
  motorId,
  atual,
  membros,
  ocupado,
  onSalvar,
  onCancelar,
}: {
  motorId: string;
  atual?: MotorLigadoDto;
  membros: Membro[];
  ocupado: boolean;
  onSalvar: (p: Extract<PedidoDeMotor, { ligado: true }>) => void;
  onCancelar: () => void;
}) {
  const [responsavel, setResponsavel] = useState(atual?.responsavelId ?? "");
  const [meta, setMeta] = useState(atual?.meta ?? "");
  const [verba, setVerba] = useState(
    atual?.verbaTesteCents != null
      ? (atual.verbaTesteCents / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2 })
      : "",
  );
  const [janela, setJanela] = useState(String(atual?.janelaDias ?? 30));
  const verbaCents = verba.trim() === "" ? null : parseReaisToCents(verba);
  const janelaDias = Number(janela);
  const valido =
    responsavel !== "" &&
    meta.trim() !== "" &&
    verbaCents !== undefined &&
    (verba.trim() === "" || verbaCents !== null) &&
    Number.isInteger(janelaDias) &&
    janelaDias >= 7 &&
    janelaDias <= 180;
  const id = `motor-${motorId}`;

  return (
    <div className="grid gap-3 border-t p-3">
      <div className="grid gap-1.5">
        <label htmlFor={`${id}-resp`} className="text-base font-medium sm:text-sm">
          Responsável
        </label>
        <SelectDoApp
          id={`${id}-resp`}
          className={CAMPO}
          value={responsavel}
          onChange={(e) => setResponsavel(e.target.value)}
        >
          <option value="">Escolha quem cuida deste motor</option>
          {membros.map((m) => (
            <option key={m.user_id} value={m.user_id}>
              {m.full_name?.trim() || "Sem nome"}
            </option>
          ))}
        </SelectDoApp>
      </div>
      <div className="grid gap-1.5">
        <label htmlFor={`${id}-meta`} className="text-base font-medium sm:text-sm">
          Meta
        </label>
        <input
          id={`${id}-meta`}
          className={CAMPO}
          maxLength={300}
          placeholder="Ex.: 20 leads qualificados em 30 dias"
          value={meta}
          onChange={(e) => setMeta(e.target.value)}
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="grid gap-1.5">
          <label htmlFor={`${id}-verba`} className="text-base font-medium sm:text-sm">
            Verba de teste (opcional)
          </label>
          <input
            id={`${id}-verba`}
            className={CAMPO}
            inputMode="decimal"
            placeholder="R$ 0,00"
            value={verba}
            onChange={(e) => setVerba(e.target.value)}
          />
          <span className="text-sm text-muted-foreground sm:text-xs">
            O teto que o motor pode gastar antes de provar o custo por cliente.
          </span>
        </div>
        <div className="grid gap-1.5">
          <label htmlFor={`${id}-janela`} className="text-base font-medium sm:text-sm">
            Janela de medição (dias)
          </label>
          <input
            id={`${id}-janela`}
            className={CAMPO}
            inputMode="numeric"
            value={janela}
            onChange={(e) => setJanela(e.target.value)}
          />
          <span className="text-sm text-muted-foreground sm:text-xs">
            Quanto tempo roda antes de ser julgado. Padrão: 30.
          </span>
        </div>
      </div>
      {!valido ? (
        <p className="text-sm text-muted-foreground sm:text-xs">
          Para ligar, escolha o responsável e escreva a meta.
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={!valido || ocupado}
          onClick={() =>
            onSalvar({
              motorId,
              ligado: true,
              responsavelId: responsavel,
              meta: meta.trim(),
              verbaTesteCents: verbaCents ?? null,
              janelaDias,
            })
          }
          className="rounded-xl bg-primary px-4 py-2 text-base font-medium text-primary-foreground shadow-sm disabled:opacity-50 sm:text-sm"
        >
          {atual ? "Salvar" : "Ligar motor"}
        </button>
        <button
          type="button"
          onClick={onCancelar}
          className="rounded-xl border px-4 py-2 text-base font-medium sm:text-sm"
        >
          Cancelar
        </button>
      </div>
    </div>
  );
}

/**
 * Os MOTORES DE AQUISIÇÃO da empresa (docs/PLANO-TRILHA-FASE-0-E-1-M1.md): a recomendação pelas
 * respostas da Fase 0 e a lista de todos os motores para ligar. Pode ligar quantos quiser; cada um
 * pede responsável e meta. Ligar vários de uma vez só gera um aviso, nunca bloqueia.
 */
export function MotoresDoGuia({ trilha }: { trilha: RespostaDaTrilha }) {
  const alterar = useAlterarMotor();
  const [editando, setEditando] = useState<string | null>(null);
  const membros = useQuery({
    queryKey: ["guia", "membros"],
    queryFn: async () => (await apiClient.get<{ data: Membro[] }>("/api/v1/team/assignable")).data,
    staleTime: 60_000,
  });
  const rec = recomendarMotores(trilha.respostas);
  const ligados = new Map(trilha.motores.map((m) => [m.motorId, m]));
  const nomeDe = (id: string | null) =>
    membros.data?.find((m) => m.user_id === id)?.full_name?.trim() || "alguém da equipe";

  async function gravar(pedido: PedidoDeMotor, anterior: MotorLigadoDto | undefined) {
    try {
      await alterar.mutateAsync(pedido);
      registrarDesfazer({
        rotulo: nomeDoMotor(pedido.motorId),
        desfazer: () =>
          alterar.mutateAsync(
            anterior && anterior.responsavelId
              ? pedidoDe(anterior)
              : { motorId: pedido.motorId, ligado: false },
          ),
      });
      setEditando(null);
      toast.success(
        pedido.ligado
          ? `${nomeDoMotor(pedido.motorId)} ligado.`
          : `${nomeDoMotor(pedido.motorId)} desligado.`,
        { action: { label: "Desfazer", onClick: () => void desfazerUltimo() } },
      );
    } catch {
      toast.error("Não foi possível alterar o motor.");
    }
  }

  return (
    <section
      aria-label="Motores de aquisição"
      className="grid gap-4 rounded-2xl border bg-card p-4 shadow-sm"
    >
      <div className="grid gap-1">
        <h2 className="text-base font-semibold">Motores de aquisição</h2>
        <p className="text-base text-muted-foreground sm:text-sm">
          Por onde os clientes chegam. Comece por um e dê um tempo para ele provar o custo por
          cliente; pode ligar quantos quiser.
        </p>
      </div>

      {rec.principal ? (
        <div
          className="grid gap-2 rounded-xl bg-accent-soft px-4 py-3 text-base sm:text-sm"
          role="status"
        >
          <p>
            Recomendado para começar: <b>{nomeDoMotor(rec.principal)}</b>
            {rec.segundo ? (
              <>
                {" "}
                e, depois, <b>{nomeDoMotor(rec.segundo)}</b>
              </>
            ) : null}
            .
          </p>
          <ul className="list-disc pl-5 text-sm text-muted-foreground sm:text-xs">
            {(rec.ranking[0]?.motivos ?? [])
              .filter((m) => m.startsWith("+"))
              .slice(0, 3)
              .map((m) => (
                <li key={m}>{m.replace(/^\+\d+\s/, "")}</li>
              ))}
          </ul>
          <p className="text-sm text-muted-foreground sm:text-xs">
            É uma sugestão a partir das respostas da Fase 0 ({rec.respostasUsadas} usadas). A
            decisão é sua.
          </p>
        </div>
      ) : (
        <p className="rounded-xl bg-secondary px-4 py-3 text-sm text-muted-foreground sm:text-xs">
          Responda as perguntas iniciais (ticket, verba, região, conteúdo) para receber uma
          recomendação.
        </p>
      )}
      {rec.avisos.map((a) => (
        <p
          key={a}
          role="note"
          className="rounded-xl bg-warning-bg px-4 py-3 text-base text-warning-fg sm:text-sm"
        >
          {a}
        </p>
      ))}
      {ligados.size > 1 ? (
        <p
          role="note"
          className="rounded-xl bg-secondary px-4 py-3 text-sm text-muted-foreground sm:text-xs"
        >
          {ligados.size} motores ligados ao mesmo tempo. Cada um divide a atenção e a verba: confira
          se há responsável e meta para todos.
        </p>
      ) : null}

      <ul className="grid gap-2">
        {MOTORES.map((m) => {
          const ligado = ligados.get(m.id);
          const aberto = editando === m.id;
          const ponto = rec.ranking.find((r) => r.motor === m.id);
          return (
            <li key={m.id} className="rounded-xl border bg-background">
              <div className="flex flex-wrap items-center justify-between gap-2 p-3">
                <div className="grid gap-0.5">
                  <span className="text-base font-medium sm:text-sm">
                    {m.nome}
                    {rec.principal === m.id ? (
                      <span className="ml-2 rounded-full bg-accent-soft px-2 py-0.5 text-sm font-semibold text-primary sm:text-xs">
                        Recomendado
                      </span>
                    ) : null}
                  </span>
                  <span className="text-sm text-muted-foreground sm:text-xs">
                    {m.classico ? "Motor com módulo próprio" : "Roda no motor genérico"}
                    {ponto && rec.principal !== m.id ? " · combina com as respostas" : ""}
                  </span>
                </div>
                {ligado ? (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setEditando(aberto ? null : m.id)}
                      className="min-h-11 rounded-xl border px-4 py-2 text-base font-medium sm:text-sm"
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      disabled={alterar.isPending}
                      onClick={() => void gravar({ motorId: m.id, ligado: false }, ligado)}
                      className="min-h-11 rounded-xl border px-4 py-2 text-base font-medium sm:text-sm"
                    >
                      Desligar
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setEditando(aberto ? null : m.id)}
                    className={cn(
                      "min-h-11 rounded-xl border px-4 py-2 text-base font-medium sm:text-sm",
                      aberto && "border-primary bg-accent-soft text-primary",
                    )}
                  >
                    Ligar
                  </button>
                )}
              </div>
              {ligado && !aberto ? (
                <dl className="grid gap-1 border-t px-3 py-2 text-sm text-muted-foreground sm:grid-cols-4 sm:text-xs">
                  <div>
                    <dt className="font-medium text-foreground">Responsável</dt>
                    <dd>{nomeDe(ligado.responsavelId)}</dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="font-medium text-foreground">Meta</dt>
                    <dd>{ligado.meta}</dd>
                  </div>
                  <div>
                    <dt className="font-medium text-foreground">Janela e verba</dt>
                    <dd>
                      {ligado.janelaDias} dias
                      {ligado.verbaTesteCents != null
                        ? ` · ${formatCentsBRL(ligado.verbaTesteCents)}`
                        : ""}
                    </dd>
                  </div>
                  <div className="sm:col-span-4">
                    <a
                      href={`/app/marketing/estrategia/estrategia-de-marketing/${chaveDaPaginaDoMotor(m.id)}`}
                      className="inline-flex min-h-11 items-center rounded-lg border px-4 py-2 text-base font-medium text-foreground sm:text-sm"
                    >
                      Abrir a página da estratégia (Geração de demanda)
                    </a>
                  </div>
                </dl>
              ) : null}
              {aberto ? (
                <Formulario
                  motorId={m.id}
                  atual={ligado}
                  membros={membros.data ?? []}
                  ocupado={alterar.isPending}
                  onSalvar={(p) => void gravar(p, ligado)}
                  onCancelar={() => setEditando(null)}
                />
              ) : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
