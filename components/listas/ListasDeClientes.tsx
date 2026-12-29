"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";

import { ListaArrumada } from "@/components/arrumacao/ListaArrumada";
import { OrganizarDialog } from "@/components/arrumacao/OrganizarDialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useEscritaDeListas,
  useLista,
  useListas,
  usePreviaDoFiltro,
  type ListaNaTela,
} from "@/hooks/automacoes/useListas";
import { useContactList } from "@/hooks/contacts/useContactList";
import { apiClient } from "@/lib/api/client";
import { rotuloDoContato } from "@/lib/contacts/rotulo-do-contato";
import { useT } from "@/hooks/i18n/useT";
import {
  FILTRO_VAZIO,
  filtroEmFrase,
  paraRegras,
  filtroEstaVazio,
  type Filtro,
} from "@/lib/listas/filtro";
import { novaRegra } from "@/lib/listas/regras";
import { FolderSimple, Plus, Trash } from "@/lib/ui/icons";

import { CamposDoFiltro } from "./CamposDoFiltro";
import { TabelaDaLista } from "./TabelaDaLista";

const filtro = (parte: Partial<Filtro>): Filtro => ({ ...FILTRO_VAZIO, ...parte });

/** Começos prontos para a lista automática. */
function cadastradoSemCompra(dias: number): Filtro {
  return filtro({
    regras: {
      juncao: "todas",
      itens: [
        { ...novaRegra("cadastro"), op: "ha_mais", dias },
        { ...novaRegra("compras_qtd"), op: "igual", numero: 0 },
      ],
    },
  });
}

const PRONTAS: ReadonlyArray<{ nome: string; filtro: Filtro }> = [
  { nome: "Já compraram", filtro: filtro({ compra: "ja_comprou" }) },
  { nome: "Ainda não compraram", filtro: filtro({ compra: "nunca_comprou" }) },
  { nome: "Compraram nos últimos 30 dias", filtro: filtro({ comprou_ate_dias: 30 }) },
  { nome: "Com parcela atrasada", filtro: filtro({ parcela_atrasada_ha_dias: 1 }) },
  { nome: "Sumidos há 5 meses", filtro: filtro({ sumido_ha_dias: 150 }) },
  { nome: "Cadastrados há 7 dias sem comprar", filtro: cadastradoSemCompra(7) },
  { nome: "Cadastrados há 30 dias sem comprar", filtro: cadastradoSemCompra(30) },
];

const pessoas = (n: number) => `${n} ${n === 1 ? "cliente" : "clientes"}`;

/** As listas da empresa: manuais (você escolhe) e automáticas (por filtro). */
export function ListasDeClientes() {
  const { data, isLoading, isError, refetch } = useListas();
  const [editando, setEditando] = useState<ListaNaTela | "manual" | "filtro" | null>(null);
  const [organizando, setOrganizando] = useState<ListaNaTela | null>(null);

  return (
    <div>
      <div className="flex flex-wrap gap-2 border-b border-border p-4">
        <Button type="button" className="h-11" onClick={() => setEditando("filtro")}>
          <Plus size={18} aria-hidden className="mr-1.5" />
          Lista automática
        </Button>
        <Button
          type="button"
          variant="outline"
          className="h-11"
          onClick={() => setEditando("manual")}
        >
          <Plus size={18} aria-hidden className="mr-1.5" />
          Lista manual
        </Button>
      </div>

      {isLoading ? (
        <div className="space-y-3 p-4" aria-label="Carregando listas">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </div>
      ) : isError ? (
        <div role="alert" className="flex flex-wrap items-center gap-3 p-4 text-sm">
          Não foi possível carregar as listas.
          <Button type="button" variant="outline" className="h-11" onClick={() => void refetch()}>
            Tentar de novo
          </Button>
        </div>
      ) : !data?.length ? (
        <p className="p-4 text-sm text-muted-foreground">
          Nenhuma lista ainda. A automática se atualiza sozinha pelos filtros; na manual você
          escolhe as pessoas.
        </p>
      ) : (
        <ListaArrumada tipo="lista" itens={data} nomeDoItem={(l) => l.nome}>
          {(l, alca) => (
            <div className="flex items-center gap-1 px-2">
              {alca}
              <button
                type="button"
                onClick={() => setEditando(l)}
                className="flex min-h-11 min-w-0 flex-1 items-center gap-3 px-2 py-1 text-left hover:bg-secondary/60"
              >
                <span className="flex min-w-0 flex-1 flex-col sm:flex-row sm:items-baseline sm:gap-3">
                  <span className="truncate font-semibold sm:max-w-[45%] sm:shrink-0">
                    {l.nome}
                  </span>
                  <span className="min-w-0 truncate text-sm text-muted-foreground">
                    {l.tipo === "manual" ? "Manual" : filtroEmFrase(l.filtro)}
                  </span>
                </span>
                <span className="shrink-0 text-sm font-medium">{pessoas(l.total)}</span>
              </button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-11 w-11 shrink-0"
                aria-label={`Mover ${l.nome} para uma pasta`}
                onClick={() => setOrganizando(l)}
              >
                <FolderSimple size={18} aria-hidden />
              </Button>
            </div>
          )}
        </ListaArrumada>
      )}
      <p className="border-t border-border p-4 text-sm text-muted-foreground">
        Para disparar para uma lista: «Nova automação» e escolha «Clientes de uma lista».
      </p>

      {organizando && (
        <OrganizarDialog tipo="lista" item={organizando} onFechar={() => setOrganizando(null)} />
      )}
      {editando !== null && (
        <EditorDeLista
          key={typeof editando === "string" ? editando : editando.id}
          alvo={editando}
          onFechar={() => setEditando(null)}
        />
      )}
    </div>
  );
}

function EditorDeLista({
  alvo,
  onFechar,
}: {
  alvo: ListaNaTela | "manual" | "filtro";
  onFechar: () => void;
}) {
  const existente = typeof alvo === "string" ? null : alvo;
  const tipo = typeof alvo === "string" ? alvo : alvo.tipo;
  const [nome, setNome] = useState(existente?.nome ?? "");
  const [regras, setRegras] = useState<Filtro>(() => paraRegras(existente?.filtro ?? FILTRO_VAZIO));
  const [apagando, setApagando] = useState(false);
  const previa = usePreviaDoFiltro(tipo === "filtro" && !filtroEstaVazio(regras) ? regras : null);

  const salvar = useEscritaDeListas(async () => {
    const corpo = { nome: nome.trim(), ...(tipo === "filtro" ? { filtro: regras } : {}) };
    if (existente) await apiClient.patch(`/api/v1/listas/${existente.id}`, corpo);
    else await apiClient.post("/api/v1/listas", { tipo, ...corpo });
  });
  const apagar = useEscritaDeListas(async () => {
    await apiClient.delete(`/api/v1/listas/${existente!.id}`);
  });

  return (
    <Dialog open onOpenChange={(a) => !a && onFechar()}>
      <DialogContent
        className={`max-h-[92dvh] grid-cols-1 overflow-y-auto ${tipo === "filtro" || existente ? "sm:max-w-5xl" : "sm:max-w-lg"}`}
      >
        <DialogHeader>
          <DialogTitle>{existente ? existente.nome : "Nova lista"}</DialogTitle>
          <DialogDescription>
            {tipo === "filtro"
              ? "Adicione as regras; embaixo aparece quem entra. A lista se atualiza sozinha."
              : "Você escolhe quem entra. Também dá para pôr gente pelo CRM, selecionando os clientes."}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2">
          <Label htmlFor="lista-nome">Nome da lista</Label>
          <Input
            id="lista-nome"
            value={nome}
            maxLength={120}
            className="h-11 text-base"
            onChange={(e) => setNome(e.target.value)}
          />
        </div>

        {tipo === "filtro" && (
          <>
            {!existente && (
              <div className="flex flex-wrap gap-1.5">
                {PRONTAS.map((p) => (
                  <button
                    key={p.nome}
                    type="button"
                    className="min-h-11 rounded-full border border-border px-3 text-sm hover:bg-secondary"
                    onClick={() => {
                      setRegras(paraRegras(p.filtro));
                      setNome(p.nome);
                    }}
                  >
                    {p.nome}
                  </button>
                ))}
              </div>
            )}
            <CamposDoFiltro id="lista" filtro={regras} onChange={setRegras} />
            {filtroEstaVazio(regras) || previa.isError || !previa.data ? (
              <p className="rounded-xl bg-info-bg p-3 text-sm text-info-fg">
                {filtroEstaVazio(regras)
                  ? "Adicione ao menos uma regra e preencha o valor dela."
                  : previa.isError
                    ? "Não foi possível montar a prévia agora."
                    : "Montando a prévia…"}
              </p>
            ) : (
              <TabelaDaLista total={previa.data.total} linhas={previa.data.linhas} />
            )}
          </>
        )}

        {tipo === "manual" && existente && <Membros listaId={existente.id} />}

        <div className="flex flex-wrap justify-between gap-2">
          {existente ? (
            <Button
              type="button"
              variant="outline"
              className="h-11"
              disabled={apagar.isPending}
              onClick={() => {
                if (!apagando) return setApagando(true);
                apagar.mutate(undefined, { onSuccess: onFechar });
              }}
            >
              <Trash size={16} aria-hidden className="mr-1.5" />
              {apagando ? "Toque de novo para apagar" : "Apagar lista"}
            </Button>
          ) : (
            <span />
          )}
          <Button
            type="button"
            className="h-11"
            disabled={
              !nome.trim() || salvar.isPending || (tipo === "filtro" && filtroEstaVazio(regras))
            }
            onClick={() =>
              salvar.mutate(undefined, {
                onSuccess: () => {
                  toast.success(
                    existente
                      ? "Lista salva"
                      : tipo === "manual"
                        ? "Lista criada. Abra para pôr clientes."
                        : "Lista criada",
                  );
                  onFechar();
                },
              })
            }
          >
            {salvar.isPending ? "Salvando…" : "Salvar"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Quem está numa lista manual: procurar para pôr, tocar na lixeira para tirar. */
function Membros({ listaId }: { listaId: string }) {
  const t = useT();
  const lista = useLista(listaId);
  const [termo, setTermo] = useState("");
  const [busca, setBusca] = useState("");
  useEffect(() => {
    const id = setTimeout(() => setBusca(termo.trim()), 250);
    return () => clearTimeout(id);
  }, [termo]);
  const contatos = useContactList(busca ? { search: busca } : { limit: 6 });
  const dentro = new Set((lista.data?.clientes ?? []).map((c) => c.id));
  const achados = busca
    ? (contatos.data?.pages.flatMap((p) => p.data) ?? [])
        .filter((c) => !c.is_anonymized && !dentro.has(c.id))
        .slice(0, 6)
    : [];

  const por = useEscritaDeListas(async (id: string) => {
    await apiClient.post(`/api/v1/listas/${listaId}/contatos`, { contact_ids: [id] });
  });
  const tirar = useEscritaDeListas(async (id: string) => {
    await apiClient.delete(`/api/v1/listas/${listaId}/contatos`, { contact_ids: [id] });
  });

  return (
    <div className="space-y-3">
      <div className="space-y-2">
        <Label htmlFor="lista-busca">Adicionar cliente</Label>
        <Input
          id="lista-busca"
          value={termo}
          placeholder="Procure pelo nome ou telefone"
          className="h-11 text-base"
          onChange={(e) => setTermo(e.target.value)}
        />
        {achados.length > 0 && (
          <ul className="divide-y divide-border rounded-xl border border-border">
            {achados.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  className="min-h-11 w-full px-3 text-left text-sm hover:bg-secondary"
                  disabled={por.isPending}
                  onClick={() => por.mutate(c.id, { onSuccess: () => setTermo("") })}
                >
                  {rotuloDoContato(c, t)}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <p className="text-sm font-medium">{pessoas(lista.data?.total ?? 0)} na lista</p>
      {!!lista.data?.clientes.length && (
        <ul className="max-h-40 divide-y divide-border overflow-y-auto rounded-xl border border-border">
          {lista.data.clientes.map((c) => (
            <li key={c.id} className="flex items-center gap-2 pl-3">
              <span className="min-w-0 flex-1 truncate text-sm">{c.nome}</span>
              <Button
                type="button"
                variant="ghost"
                className="h-11 w-11 shrink-0"
                aria-label={`Tirar ${c.nome} da lista`}
                disabled={tirar.isPending}
                onClick={() => tirar.mutate(c.id)}
              >
                <Trash size={16} aria-hidden />
              </Button>
            </li>
          ))}
        </ul>
      )}
      {lista.data && <TabelaDaLista total={lista.data.total} linhas={lista.data.linhas} />}
    </div>
  );
}
