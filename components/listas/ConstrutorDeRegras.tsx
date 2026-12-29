"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useOpcoesDasListas } from "@/hooks/automacoes/useListas";
import {
  CAMPOS,
  OPERADORES,
  campoDe,
  ehSubgrupo,
  novaRegra,
  type ChaveDoCampo,
  type Grupo,
  type Regra,
  type Subgrupo,
} from "@/lib/listas/regras";
import { Plus, Trash } from "@/lib/ui/icons";

export const GRUPO_VAZIO: Grupo = { juncao: "todas", itens: [] };

/** As regras de uma lista: adicionar pela busca, juntar em grupos e escolher «todas» ou «qualquer uma». */
export function ConstrutorDeRegras({
  grupo,
  onChange,
}: {
  grupo: Grupo;
  onChange: (g: Grupo) => void;
}) {
  const trocar = (i: number, novo: Regra | Subgrupo | null) =>
    onChange({
      ...grupo,
      itens: grupo.itens.flatMap((x, j) => (j !== i ? [x] : novo ? [novo] : [])),
    });

  return (
    <div className="space-y-2">
      {grupo.itens.length > 1 && (
        <Juncao valor={grupo.juncao} onChange={(juncao) => onChange({ ...grupo, juncao })} />
      )}
      {grupo.itens.map((item, i) =>
        ehSubgrupo(item) ? (
          <div key={i} className="space-y-2 rounded-xl border border-dashed border-border p-2">
            <div className="flex flex-wrap items-center gap-2">
              <Juncao valor={item.juncao} onChange={(juncao) => trocar(i, { ...item, juncao })} />
              <Button
                type="button"
                variant="ghost"
                className="ml-auto h-11"
                onClick={() => trocar(i, null)}
              >
                Tirar grupo
              </Button>
            </div>
            {item.itens.map((r, j) => (
              <LinhaDaRegra
                key={j}
                regra={r}
                onChange={(n) =>
                  trocar(i, {
                    ...item,
                    itens: item.itens.flatMap((x, k) => (k !== j ? [x] : n ? [n] : [])),
                  })
                }
              />
            ))}
            <Adicionar
              rotulo="Adicionar regra no grupo"
              onEscolher={(c) => trocar(i, { ...item, itens: [...item.itens, novaRegra(c)] })}
            />
          </div>
        ) : (
          <LinhaDaRegra key={i} regra={item} onChange={(n) => trocar(i, n)} />
        ),
      )}
      <div className="flex flex-wrap gap-2">
        <Adicionar
          rotulo="Adicionar regra"
          onEscolher={(c) => onChange({ ...grupo, itens: [...grupo.itens, novaRegra(c)] })}
        />
        <Button
          type="button"
          variant="ghost"
          className="h-11"
          onClick={() =>
            onChange({ ...grupo, itens: [...grupo.itens, { juncao: "qualquer", itens: [] }] })
          }
        >
          <Plus size={16} aria-hidden className="mr-1.5" />
          Grupo (este ou aquele)
        </Button>
      </div>
    </div>
  );
}

function Juncao({
  valor,
  onChange,
}: {
  valor: Grupo["juncao"];
  onChange: (v: Grupo["juncao"]) => void;
}) {
  return (
    <Select value={valor} onValueChange={(v) => onChange(v as Grupo["juncao"])}>
      <SelectTrigger className="h-11 w-full text-base sm:w-72" aria-label="Como juntar as regras">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="todas">Cumpre TODAS as regras</SelectItem>
        <SelectItem value="qualquer">Cumpre QUALQUER uma</SelectItem>
      </SelectContent>
    </Select>
  );
}

const semAcento = (t: string) =>
  t
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

/** O botão com busca que escolhe sobre o que é a regra. */
function Adicionar({
  rotulo,
  onEscolher,
}: {
  rotulo: string;
  onEscolher: (c: ChaveDoCampo) => void;
}) {
  const [aberto, setAberto] = useState(false);
  const [busca, setBusca] = useState("");
  const termo = semAcento(busca.trim());
  const achados = (Object.keys(CAMPOS) as ChaveDoCampo[]).filter((c) =>
    semAcento(`${campoDe(c).grupo} ${campoDe(c).rotulo}`).includes(termo),
  );
  const grupos = [...new Set(achados.map((c) => campoDe(c).grupo))];
  return (
    <Popover
      modal
      open={aberto}
      onOpenChange={(v) => {
        setAberto(v);
        setBusca("");
      }}
    >
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" className="h-11">
          <Plus size={16} aria-hidden className="mr-1.5" />
          {rotulo}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 p-2">
        <Input
          autoFocus
          aria-label="Buscar regra"
          placeholder="Buscar: compra, anúncio, tag…"
          className="h-11 text-base"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
        />
        <div className="mt-2 max-h-72 overflow-y-auto">
          {grupos.map((g) => (
            <div key={g}>
              <p className="px-2 pt-2 text-sm font-semibold text-muted-foreground">{g}</p>
              {achados
                .filter((c) => campoDe(c).grupo === g)
                .map((c) => (
                  <button
                    key={c}
                    type="button"
                    className="min-h-11 w-full rounded-lg px-2 text-left text-sm hover:bg-secondary"
                    onClick={() => {
                      onEscolher(c);
                      setAberto(false);
                    }}
                  >
                    {campoDe(c).rotulo}
                  </button>
                ))}
            </div>
          ))}
          {achados.length === 0 && (
            <p className="p-2 text-sm text-muted-foreground">Nada com esse nome.</p>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

const numero = (v: string, maximo: number) =>
  v === "" || Number.isNaN(Number(v)) ? null : Math.min(Math.max(Number(v), 0), maximo);

function LinhaDaRegra({ regra, onChange }: { regra: Regra; onChange: (r: Regra | null) => void }) {
  const campo = campoDe(regra.campo);
  const opcoes = useOpcoesDasListas();
  const mudar = (p: Partial<Regra>) => onChange({ ...regra, ...p });
  const pedeDias = ["ha_mais", "ha_menos", "proximos"].includes(regra.op);
  const pedeTexto = ["contem", "nao_contem", "igual"].includes(regra.op) && campo.tipo === "texto";
  const dias = (rotulo: string, placeholder: string) => (
    <Input
      type="number"
      inputMode="numeric"
      min={1}
      aria-label={rotulo}
      placeholder={placeholder}
      className="h-11 w-full text-base sm:w-44"
      value={regra.dias ?? ""}
      onChange={(e) => {
        const n = numero(e.target.value, 3650);
        mudar({ dias: n ? Math.floor(n) : null });
      }}
    />
  );

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border p-2">
      <span className="min-w-0 flex-1 basis-full text-sm font-semibold sm:basis-44">
        {campo.rotulo}
      </span>
      {regra.campo === "campo" && (
        <Select value={regra.chave} onValueChange={(chave) => mudar({ chave })}>
          <SelectTrigger className="h-11 w-full text-base sm:w-48" aria-label="Qual campo">
            <SelectValue placeholder="Qual campo?" />
          </SelectTrigger>
          <SelectContent>
            {(opcoes.data?.campos ?? []).map(([v, t]) => (
              <SelectItem key={v} value={v}>
                {t}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
      <Select value={regra.op} onValueChange={(op) => mudar({ op })}>
        <SelectTrigger className="h-11 w-full text-base sm:w-52" aria-label="Condição">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {OPERADORES[campo.tipo].map(([v, t]) => (
            <SelectItem key={v} value={v}>
              {t}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {campo.tipo === "numero" && (
        <Input
          type="number"
          inputMode="decimal"
          min={0}
          aria-label={campo.dinheiro ? "Valor em reais" : "Quantidade"}
          placeholder={campo.dinheiro ? "R$" : "Quantidade"}
          className="h-11 w-full text-base sm:w-32"
          value={regra.numero ?? ""}
          onChange={(e) => mudar({ numero: numero(e.target.value, 1_000_000_000) })}
        />
      )}
      {campo.periodo && dias("Só nos últimos dias (opcional)", "Nos últimos… dias")}
      {pedeDias && dias("Dias", "Dias")}
      {pedeTexto && (
        <Input
          aria-label="Texto"
          placeholder="Escreva…"
          maxLength={200}
          className="h-11 w-full text-base sm:w-56"
          value={regra.texto}
          onChange={(e) => mudar({ texto: e.target.value })}
        />
      )}
      {campo.tipo === "lista" && (
        <Varios
          opcoes={opcoes.data?.[campo.opcoes!] ?? []}
          carregando={opcoes.isLoading}
          escolhidos={regra.valores}
          onChange={(valores) => mudar({ valores })}
        />
      )}
      <Button
        type="button"
        variant="ghost"
        className="ml-auto h-11 w-11 shrink-0"
        aria-label={`Tirar a regra ${campo.rotulo}`}
        onClick={() => onChange(null)}
      >
        <Trash size={16} aria-hidden />
      </Button>
    </div>
  );
}

function Varios({
  opcoes,
  carregando,
  escolhidos,
  onChange,
}: {
  opcoes: Array<[string, string]>;
  carregando: boolean;
  escolhidos: string[];
  onChange: (v: string[]) => void;
}) {
  const [busca, setBusca] = useState("");
  const termo = semAcento(busca.trim());
  const nome = new Map(opcoes);
  const resumo = escolhidos.length
    ? escolhidos.length > 2
      ? `${escolhidos.length} escolhidos`
      : escolhidos.map((v) => nome.get(v) ?? v).join(", ")
    : "Escolher…";
  return (
    <Popover modal onOpenChange={() => setBusca("")}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" className="h-11 w-full justify-start sm:w-64">
          <span className="truncate">{resumo}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 p-2">
        <Input
          aria-label="Buscar opção"
          placeholder="Buscar…"
          className="h-11 text-base"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
        />
        <div className="mt-2 max-h-64 overflow-y-auto">
          {opcoes
            .filter(([, t]) => semAcento(t).includes(termo))
            .map(([v, t]) => (
              <label
                key={v}
                className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-2 text-sm hover:bg-secondary"
              >
                <input
                  type="checkbox"
                  className="h-5 w-5"
                  checked={escolhidos.includes(v)}
                  onChange={(e) =>
                    onChange(
                      e.target.checked ? [...escolhidos, v] : escolhidos.filter((x) => x !== v),
                    )
                  }
                />
                <span className="min-w-0 break-words">{t}</span>
              </label>
            ))}
          {opcoes.length === 0 && (
            <p className="p-2 text-sm text-muted-foreground">
              {carregando ? "Carregando…" : "Nada cadastrado ainda."}
            </p>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
