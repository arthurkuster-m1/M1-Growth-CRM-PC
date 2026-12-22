"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import type { ControleDoEditor } from "@/components/anotacoes/EditorDeNotas";
import { EditorDeTexto } from "@/components/anotacoes/EditorDeTexto";
import { CartaoDoModelo } from "@/components/conteudo/CartaoDoModelo";
import { ENVIO_DAS_IMAGENS_DA_PECA, lugarDaPeca } from "@/components/conteudo/ConteudoDaPeca";
import {
  BOTAO,
  BOTAO_PRINCIPAL,
  CAMPO,
  CARTAO,
  CartaoCarregando,
  CartaoDeErro,
} from "@/components/conteudo/Pecas";
import { useConfirmar } from "@/components/marketing/campanhas/useConfirmar";
import { useAcoesDosModelos, useModelosDeRoteiro } from "@/hooks/conteudo/useModelosDeRoteiro";
import { useAcoesDasPecas } from "@/hooks/conteudo/usePecas";
import { emBranco, type Documento } from "@/lib/anotacoes/documento";
import {
  etapaEmBranco,
  modeloEmBranco,
  MODELOS_PRONTOS,
  type ModeloDeRoteiro,
} from "@/lib/conteudo/modelos-de-roteiro";
import { ArrowRight, Copy, PencilSimple, Plus, Trash } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

/** O que está sendo montado. `antes` = o modelo em edição; sem ele, é um modelo novo. */
interface Rascunho {
  antes: ModeloDeRoteiro | null;
  nome: string;
  descricao: string;
  blocos: Documento;
}
/** Trocar de aba no meio da montagem não perde o que foi escrito. */
let guardado: Rascunho | null = null;

/** Os MODELOS DE ROTEIRO: os prontos, para usar e adaptar, e os que a agência monta. */
export function Modelos() {
  const { modelos, orgId, carregando, erro, tentarDeNovo } = useModelosDeRoteiro();
  const { apagar } = useAcoesDosModelos();
  const { criar: criarPeca } = useAcoesDasPecas();
  const { confirmar, dialogo } = useConfirmar();
  const router = useRouter();
  const [montando, setMontando] = useState<Rascunho | null>(guardado);
  const [ocupado, setOcupado] = useState(false);

  if (carregando) return <CartaoCarregando />;
  if (montando && orgId) {
    return (
      <Montar
        inicial={montando}
        orgId={orgId}
        aoFechar={() => {
          guardado = null;
          setMontando(null);
        }}
      />
    );
  }

  const adaptar = (m: ModeloDeRoteiro) =>
    setMontando({
      antes: null,
      nome: `${m.nome} (meu)`.slice(0, 120),
      descricao: m.descricao ?? "",
      blocos: m.blocos,
    });
  async function usar(m: ModeloDeRoteiro) {
    setOcupado(true);
    const nova = await criarPeca({ titulo: "Nova peça", status: "rascunho", blocos: m.blocos });
    setOcupado(false);
    if (nova) router.push(`/app/conteudo/conteudos/${nova.id}?de=playbook`);
  }
  const aoApagar = async (m: ModeloDeRoteiro) => {
    if (
      await confirmar(`Apagar o modelo "${m.nome}"? As peças feitas com ele não mudam.`, "Apagar")
    )
      await apagar(m);
  };
  const lista = (itens: readonly ModeloDeRoteiro[]) => (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
      {itens.map((m) => {
        const meu = m.empresa === null && !MODELOS_PRONTOS.includes(m);
        return (
          <CartaoDoModelo key={m.id} modelo={m}>
            <button
              type="button"
              disabled={ocupado}
              onClick={() => void usar(m)}
              className={BOTAO_PRINCIPAL}
            >
              Criar peça
              <ArrowRight size={16} aria-hidden />
            </button>
            {meu ? (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setMontando({
                      antes: m,
                      nome: m.nome,
                      descricao: m.descricao ?? "",
                      blocos: m.blocos,
                    })
                  }
                  className={BOTAO}
                >
                  <PencilSimple size={16} aria-hidden />
                  Editar
                </button>
                <button
                  type="button"
                  aria-label={`Apagar ${m.nome}`}
                  onClick={() => void aoApagar(m)}
                  className={cn(BOTAO, "w-11 px-0 text-error-fg")}
                >
                  <Trash size={16} aria-hidden />
                </button>
              </>
            ) : orgId ? (
              <button type="button" onClick={() => adaptar(m)} className={BOTAO}>
                <Copy size={16} aria-hidden />
                Copiar e adaptar
              </button>
            ) : null}
          </CartaoDoModelo>
        );
      })}
    </div>
  );

  return (
    <>
      <section className={cn(CARTAO, "grid grid-cols-1 gap-4")}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="grid gap-1">
            <h2 className="text-base font-semibold">Meus modelos</h2>
            <p className="text-sm text-muted-foreground">
              As suas estruturas de roteiro. Elas aparecem no topo do roteiro de cada peça.
            </p>
          </div>
          {orgId ? (
            <button
              type="button"
              onClick={() =>
                setMontando({ antes: null, nome: "", descricao: "", blocos: modeloEmBranco() })
              }
              className={BOTAO_PRINCIPAL}
            >
              <Plus size={18} aria-hidden />
              Montar modelo
            </button>
          ) : null}
        </div>
        {erro ? (
          <CartaoDeErro erro={erro} aoTentar={tentarDeNovo} />
        ) : modelos.length > 0 ? (
          lista(modelos)
        ) : (
          <p className="rounded-xl bg-secondary/50 p-4 text-sm text-muted-foreground">
            Nenhum modelo seu ainda. Monte um do zero ou copie e adapte um dos prontos.
          </p>
        )}
      </section>
      <section className={cn(CARTAO, "grid grid-cols-1 gap-4")}>
        <div className="grid gap-1">
          <h2 className="text-base font-semibold">Modelos prontos</h2>
          <p className="text-sm text-muted-foreground">
            Cinco estruturas conhecidas. Cada etapa traz a orientação e uma linha para escrever.
          </p>
        </div>
        {lista(MODELOS_PRONTOS)}
      </section>
      {dialogo}
    </>
  );
}

function Montar({
  inicial,
  orgId,
  aoFechar,
}: {
  inicial: Rascunho;
  orgId: string;
  aoFechar: () => void;
}) {
  const { criar, editar } = useAcoesDosModelos();
  const { confirmar, dialogo } = useConfirmar();
  const [r, setR] = useState(inicial);
  const [mudou, setMudou] = useState(guardado !== null);
  const [salvando, setSalvando] = useState(false);
  const [lugar] = useState(() => lugarDaPeca(orgId));
  const controle = useRef<ControleDoEditor | null>(null);
  const mudar = (parte: Partial<Rascunho>) => {
    setR((x) => ({ ...x, ...parte }));
    setMudou(true);
  };

  useEffect(() => {
    guardado = mudou ? r : null;
  }, [r, mudou]);
  useEffect(() => {
    if (!mudou) return;
    const aoSair = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", aoSair);
    return () => window.removeEventListener("beforeunload", aoSair);
  }, [mudou]);

  const pronto = r.nome.trim() !== "" && !emBranco(r.blocos);
  async function salvar() {
    setSalvando(true);
    const entrada = { nome: r.nome, descricao: r.descricao, blocos: r.blocos };
    const deu = r.antes ? await editar(r.antes, entrada) : await criar(entrada);
    setSalvando(false);
    if (!deu) return;
    toast.success("Modelo salvo.");
    aoFechar();
  }
  async function cancelar() {
    if (!mudou || (await confirmar("Sair sem salvar o modelo?", "Sair sem salvar"))) aoFechar();
  }

  return (
    <section className={cn(CARTAO, "grid grid-cols-1 gap-4")}>
      <h2 className="text-base font-semibold">{r.antes ? "Editar modelo" : "Montar modelo"}</h2>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className="grid content-start gap-1.5 text-sm font-medium">
          Nome
          <input
            value={r.nome}
            maxLength={120}
            placeholder="Exemplo: Reel de bastidores"
            onChange={(e) => mudar({ nome: e.target.value })}
            className={cn(CAMPO, "font-normal")}
          />
        </label>
        <label className="grid content-start gap-1.5 text-sm font-medium">
          Para que serve (opcional)
          <input
            value={r.descricao}
            maxLength={500}
            onChange={(e) => mudar({ descricao: e.target.value })}
            className={cn(CAMPO, "font-normal")}
          />
        </label>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="min-w-0 flex-1 basis-60 text-sm text-muted-foreground">
          Uma Anotação para cada etapa, com o que fazer nela, e uma linha embaixo para a fala.
          Arraste pela alça para mudar a ordem.
        </p>
        <button
          type="button"
          onClick={() => controle.current?.inserir(etapaEmBranco("Nova etapa"), "fim")}
          className={BOTAO}
        >
          <Plus size={18} aria-hidden />
          Adicionar etapa
        </button>
      </div>
      <div className="min-w-0 rounded-xl border py-3 pr-3">
        <EditorDeTexto
          inicial={inicial.blocos}
          editavel
          comAnotacao
          lugar={lugar}
          envioDasImagens={ENVIO_DAS_IMAGENS_DA_PECA}
          aoControle={(c) => {
            controle.current = c;
          }}
          aoMudar={(blocos) => mudar({ blocos })}
        />
      </div>
      <div className="grid grid-cols-2 gap-2 sm:flex sm:justify-end">
        <button type="button" onClick={() => void cancelar()} className={BOTAO}>
          Cancelar
        </button>
        <button
          type="button"
          disabled={!pronto || salvando}
          onClick={() => void salvar()}
          className={BOTAO_PRINCIPAL}
        >
          Salvar modelo
        </button>
      </div>
      {dialogo}
    </section>
  );
}
