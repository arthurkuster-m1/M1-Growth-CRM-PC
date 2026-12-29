"use client";

import { useState } from "react";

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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useArrumacao, useArrumar, useNomesDasCampanhas } from "@/hooks/automacoes/useArrumacao";
import { caminhoDaPasta, type TipoArrumavel } from "@/lib/arrumacao/tipos";
import { Trash } from "@/lib/ui/icons";

const NENHUM = "nenhum";

/** Pasta, categoria e campanha de uma automação (ou a pasta de uma lista). */
export function OrganizarDialog({
  tipo,
  item,
  onFechar,
}: {
  tipo: TipoArrumavel;
  item: { id: string; nome: string };
  onFechar: () => void;
}) {
  const automacao = tipo === "automacao";
  const arrumacao = useArrumacao(tipo);
  const campanhas = useNomesDasCampanhas(automacao);
  const arrumar = useArrumar();
  const [nova, setNova] = useState("");
  const a = arrumacao.data;
  const atual = a?.itens.find((i) => i.item_id === item.id);
  const gravar = (campo: "pasta_id" | "categoria_id" | "campanha_id", v: string) =>
    arrumar.mutate({
      acao: "organizar",
      tipo,
      item_id: item.id,
      [campo]: v === NENHUM ? null : v,
    });

  return (
    <Dialog open onOpenChange={(aberto) => !aberto && onFechar()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Organizar</DialogTitle>
          <DialogDescription>{item.nome}</DialogDescription>
        </DialogHeader>
        {arrumacao.isError ? (
          <p role="alert" className="text-sm">
            Não foi possível abrir. Falta aplicar a atualização do banco?
          </p>
        ) : (
          <div className="space-y-4">
            <Escolha
              id="organizar-pasta"
              rotulo="Pasta"
              valor={atual?.pasta_id ?? NENHUM}
              vazio="Fora de pastas"
              opcoes={(a?.pastas ?? []).map((p) => [
                p.id,
                caminhoDaPasta(a!.pastas, p.id)
                  .map((x) => x.nome)
                  .join(" / "),
              ])}
              onChange={(v) => gravar("pasta_id", v)}
            />
            {automacao && (
              <>
                <Escolha
                  id="organizar-categoria"
                  rotulo="Categoria"
                  valor={atual?.categoria_id ?? NENHUM}
                  vazio="Sem categoria"
                  opcoes={(a?.categorias ?? []).map((c) => [c.id, c.nome])}
                  onChange={(v) => gravar("categoria_id", v)}
                />
                <div className="flex gap-2">
                  <Input
                    aria-label="Nova categoria"
                    placeholder="Nova categoria"
                    maxLength={40}
                    className="h-11 min-w-0 flex-1 text-base"
                    value={nova}
                    onChange={(e) => setNova(e.target.value)}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    className="h-11"
                    disabled={!nova.trim() || arrumar.isPending}
                    onClick={() =>
                      arrumar.mutate(
                        { acao: "criar_categoria", nome: nova.trim() },
                        {
                          onSuccess: ({ id }) => {
                            setNova("");
                            if (id) gravar("categoria_id", id);
                          },
                        },
                      )
                    }
                  >
                    Criar
                  </Button>
                  {atual?.categoria_id && (
                    <Button
                      type="button"
                      variant="ghost"
                      className="h-11 w-11"
                      aria-label="Excluir a categoria escolhida"
                      onClick={() =>
                        arrumar.mutate({ acao: "excluir_categoria", id: atual.categoria_id! })
                      }
                    >
                      <Trash size={16} aria-hidden />
                    </Button>
                  )}
                </div>
                <Escolha
                  id="organizar-campanha"
                  rotulo="Campanha ligada"
                  valor={atual?.campanha_id ?? NENHUM}
                  vazio="Nenhuma"
                  opcoes={(campanhas.data ?? []).map((c) => [c.id, c.name])}
                  onChange={(v) => gravar("campanha_id", v)}
                />
              </>
            )}
          </div>
        )}
        <Button type="button" className="h-11" onClick={onFechar}>
          Pronto
        </Button>
      </DialogContent>
    </Dialog>
  );
}

function Escolha({
  id,
  rotulo,
  valor,
  vazio,
  opcoes,
  onChange,
}: {
  id: string;
  rotulo: string;
  valor: string;
  vazio: string;
  opcoes: ReadonlyArray<readonly [string, string] | string[]>;
  onChange: (v: string) => void;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{rotulo}</Label>
      <Select value={valor} onValueChange={onChange}>
        <SelectTrigger id={id} className="h-11 w-full text-base">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={NENHUM}>{vazio}</SelectItem>
          {opcoes.map(([v, t]) => (
            <SelectItem key={v} value={v!}>
              {t}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
