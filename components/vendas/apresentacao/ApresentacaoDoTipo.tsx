"use client";

import { useRef, useState } from "react";
import { toast } from "sonner";

import { SeletorEmPopup } from "@/components/ui/SeletorEmPopup";
import {
  enviarSlides,
  useApresentacao,
  useSalvarApresentacao,
} from "@/hooks/vendas/useApresentacao";
import { enderecoDoArquivo } from "@/lib/anotacoes/midia/arquivos";
import { Presentation, Trash, UploadSimple } from "@/lib/ui/icons";
import { marcarEtapa, trocarSlides } from "@/lib/vendas/apresentacao";
import type { EtapaDoRoteiro } from "@/lib/vendas/roteiro";

import { Aviso, Janela, SECUNDARIO } from "../treino/pecas";

const CONTINUA = "";

/** Os slides de um tipo de reunião: subir o PDF e dizer em qual slide cada etapa do roteiro começa. */
export function ApresentacaoDoTipo({
  tipo,
  nome,
  etapas,
}: {
  tipo: string;
  /** O nome do tipo, onde a tela não diz de quem é. */
  nome?: string;
  etapas: readonly EtapaDoRoteiro[];
}) {
  const consulta = useApresentacao(tipo);
  const salvar = useSalvarApresentacao(tipo);
  const campo = useRef<HTMLInputElement>(null);
  const [andamento, setAndamento] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [tirando, setTirando] = useState(false);
  const atual = consulta.data ?? null;
  const titulos = [...new Set(etapas.map((e) => e.titulo).filter(Boolean))];

  const enviar = async (escolhidos: File[]) => {
    if (escolhidos.length === 0) return;
    setErro(null);
    setAndamento("Abrindo o arquivo…");
    try {
      const nomes = await enviarSlides(tipo, escolhidos, (feitos, total) =>
        setAndamento(`Preparando os slides: ${feitos} de ${total}`),
      );
      const nome = escolhidos.length === 1 ? escolhidos[0]!.name.replace(/\.[^.]+$/, "") : "";
      await salvar.mutateAsync(trocarSlides(atual, nome, nomes));
      toast.success(nomes.length === 1 ? "1 slide pronto." : `${nomes.length} slides prontos.`);
    } catch (e) {
      setErro(e instanceof Error && e.message ? e.message : "Não consegui enviar os slides.");
    } finally {
      setAndamento(null);
    }
  };

  return (
    <section aria-label="Apresentação" className="grid min-w-0 gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="grid min-w-0 flex-1 gap-0.5">
          <h2 className="flex items-center gap-2 text-xl font-bold">
            <Presentation size={22} aria-hidden className="shrink-0" />
            Apresentação{nome ? `: ${nome}` : ""}
          </h2>
          <p className="text-base break-words text-muted-foreground">
            {atual
              ? `${atual.nome}, ${atual.slides.length === 1 ? "1 slide" : `${atual.slides.length} slides`}`
              : "No Canva, use Compartilhar › Baixar › PDF padrão e envie aqui. Vídeos e animações ficam parados."}
          </p>
        </div>
        <input
          ref={campo}
          type="file"
          multiple
          accept="application/pdf,.pdf,image/png,image/jpeg,image/webp"
          className="hidden"
          aria-label="Arquivo da apresentação"
          onChange={(e) => {
            const escolhidos = [...(e.target.files ?? [])];
            // Escolher o mesmo arquivo de novo também vale.
            e.target.value = "";
            void enviar(escolhidos);
          }}
        />
        <button
          type="button"
          className={SECUNDARIO}
          disabled={andamento !== null || !consulta.isSuccess}
          onClick={() => campo.current?.click()}
        >
          <UploadSimple size={20} aria-hidden />
          {atual ? "Trocar slides" : "Enviar PDF"}
        </button>
        {atual ? (
          <button
            type="button"
            className={SECUNDARIO}
            disabled={andamento !== null}
            onClick={() => setTirando(true)}
          >
            <Trash size={18} aria-hidden />
            Tirar
          </button>
        ) : null}
      </div>

      {andamento ? (
        <p role="status" className="rounded-xl bg-secondary px-4 py-3 text-base">
          {andamento}. Não feche esta página.
        </p>
      ) : null}
      {erro ? <Aviso>{erro}</Aviso> : null}
      {consulta.isError ? (
        <div className="grid gap-2">
          <Aviso>Não foi possível abrir a apresentação.</Aviso>
          <button type="button" className={SECUNDARIO} onClick={() => void consulta.refetch()}>
            Tentar de novo
          </button>
        </div>
      ) : null}

      {atual ? (
        <>
          <p className="text-base">
            Escolha em qual slide cada etapa começa. Na reunião, ao passar a etapa, o slide passa
            junto.
          </p>
          <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {atual.slides.map((s, i) => (
              <li key={s.arquivo} className="grid content-start gap-2 rounded-xl border p-2">
                {/* eslint-disable-next-line @next/next/no-img-element -- imagem privada, servida por rota nossa */}
                <img
                  src={enderecoDoArquivo(s.arquivo) ?? undefined}
                  alt={`Slide ${i + 1}`}
                  loading="lazy"
                  className="aspect-video w-full rounded-lg bg-secondary object-contain"
                />
                <div className="grid gap-1">
                  <span className="px-1 text-sm font-medium">Slide {i + 1}</span>
                  <SeletorEmPopup
                    rotulo={`Etapa que começa no slide ${i + 1}`}
                    valor={s.etapa ?? CONTINUA}
                    placeholder="Nenhuma etapa começa aqui"
                    rotuloVazio="Nenhuma etapa começa aqui"
                    desabilitado={andamento !== null}
                    opcoes={[
                      ...titulos.map((t) => ({ id: t, rotulo: t })),
                      // O roteiro mudou de nome: a ligação não funciona mais, e a pessoa precisa ver.
                      ...(s.etapa && !titulos.includes(s.etapa)
                        ? [{ id: s.etapa, rotulo: `${s.etapa} (saiu do roteiro)` }]
                        : []),
                    ]}
                    aoEscolher={(v) =>
                      salvar.mutate({ ...atual, slides: marcarEtapa(atual.slides, i, v || null) })
                    }
                  />
                </div>
              </li>
            ))}
          </ol>
        </>
      ) : null}

      {tirando ? (
        <Janela
          titulo="Tirar a apresentação?"
          descricao="Os slides são apagados daqui. O arquivo do Canva continua com você."
          aoFechar={() => setTirando(false)}
          rodape={
            <>
              <button
                type="button"
                className={SECUNDARIO}
                onClick={() => {
                  salvar.mutate(null);
                  setTirando(false);
                }}
              >
                Tirar a apresentação
              </button>
              <button type="button" className={SECUNDARIO} onClick={() => setTirando(false)}>
                Manter
              </button>
            </>
          }
        >
          <p className="text-base">As próximas reuniões abrem só com o roteiro.</p>
        </Janela>
      ) : null}
    </section>
  );
}
