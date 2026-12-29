"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import type { CustomFieldDef } from "@/components/contacts/CustomFieldsEditor";
import { rotuloDaChave } from "@/components/contacts/ficha/CadastroDoLead";
import { CampoInline } from "@/components/contacts/ficha/CampoInline";
import {
  useDadosDosNegocios,
  useQualificacaoDoContato,
} from "@/components/contacts/ficha/dados-da-ficha";
import { showApiError } from "@/components/feedback/ApiErrorToast";
import { useUpdateContact } from "@/hooks/contacts/useUpdateContact";
import { useT } from "@/hooks/i18n/useT";
import { apiClient } from "@/lib/api/client";
import { PREFIXO_DA_CHAVE } from "@/lib/leads/links-de-contato";
import type { Contact } from "@/lib/types/contacts";
import { Plus } from "@/lib/ui/icons";

const textoDoValor = (v: unknown): string =>
  Array.isArray(v) ? v.join(", ") : typeof v === "boolean" ? (v ? "Sim" : "Não") : String(v ?? "");

/** Os CAMPOS PERSONALIZADOS da pessoa (os dela e os dos funis dela), editáveis no lugar. */
export function CamposPersonalizadosDoLead({
  contact,
  camposDefinidos,
  podeEditar,
}: {
  contact: Contact;
  camposDefinidos: CustomFieldDef[];
  podeEditar: boolean;
}) {
  const t = useT();
  const queryClient = useQueryClient();
  const atualizar = useUpdateContact(contact.id);
  const qual = useQualificacaoDoContato(contact.id);
  const negocios = useDadosDosNegocios((qual.data?.funis ?? []).map((f) => f.lead_id));
  const [novoCampo, setNovoCampo] = useState<{ nome: string; valor: string } | null>(null);

  const rotulos =
    contact.custom_fields && typeof contact.custom_fields._rotulos === "object"
      ? (contact.custom_fields._rotulos as Record<string, string>)
      : {};
  // Os campos do contato e os dos funis dele, juntos (o mesmo que o Cadastro mostra).
  const juntos = new Map<string, unknown>();
  for (const [k, v] of Object.entries(contact.custom_fields ?? {})) {
    if (k.startsWith(PREFIXO_DA_CHAVE) || k.startsWith("_")) continue;
    if (v === null || v === "" || typeof v === "object") continue;
    juntos.set(k, v);
  }
  for (const n of negocios.dados) {
    for (const [k, v] of Object.entries(n.custom_fields ?? {})) {
      if (v === null || v === "" || (typeof v === "object" && !Array.isArray(v))) continue;
      if (!juntos.has(k)) juntos.set(k, v);
    }
  }
  const campos = [...juntos.entries()];
  const rotuloDo = (k: string) =>
    rotulos[k] ??
    camposDefinidos.find((d) => d.key === k)?.label ??
    negocios.dados.flatMap((n) => n.negocio.field_defs).find((d) => d.key === k)?.label ??
    rotuloDaChave(k);

  async function gravarContato(corpo: Record<string, unknown>): Promise<boolean> {
    try {
      await atualizar.mutateAsync(corpo);
      return true;
    } catch {
      return false; // o hook já avisou
    }
  }
  const chaveDoNome = (nome: string): string => {
    const base = nome
      .normalize("NFD")
      .replace(/\p{Diacritic}/gu, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 36);
    return /^[a-z]/.test(base) ? base : `campo_${base}`;
  };
  /** Grava um campo personalizado (novo ou existente) e o repete nos funis que já o têm. */
  async function gravarCampo(chave: string, valor: string, rotulo?: string): Promise<boolean> {
    const atuais: Record<string, unknown> = { ...(contact.custom_fields ?? {}) };
    const nomes: Record<string, string> = { ...rotulos };
    atuais[chave] = valor;
    if (rotulo) nomes[chave] = rotulo;
    if (Object.keys(nomes).length > 0) atuais._rotulos = nomes;
    const ok = await gravarContato({ custom_fields: atuais });
    if (!ok) return false;
    try {
      for (const n of negocios.dados) {
        if (chave in (n.custom_fields ?? {})) {
          await apiClient.patch(`/api/v1/leads/${n.lead_id}`, {
            custom_fields: { [chave]: valor },
          });
        }
      }
      await queryClient.invalidateQueries({ queryKey: ["ficha-do-lead"] });
    } catch (e) {
      showApiError(e);
      return false;
    }
    return true;
  }
  async function criarCampo() {
    if (!novoCampo) return;
    const nome = novoCampo.nome.trim();
    if (!nome) return;
    const chave = chaveDoNome(nome);
    if (juntos.has(chave)) {
      showApiError(new Error(t("Já existe um campo com esse nome.")));
      return;
    }
    if (await gravarCampo(chave, novoCampo.valor.trim(), nome)) setNovoCampo(null);
  }

  const botao =
    "inline-flex h-9 items-center gap-1.5 rounded-xl border bg-card px-3 text-sm font-medium hover:bg-secondary";

  return (
    <>
      {campos.length > 0 || podeEditar ? (
        <div className="flex flex-wrap items-center gap-1.5">
          {campos.map(([k, v]) => (
            <span
              key={k}
              className="inline-flex max-w-full items-center gap-1 rounded-full bg-secondary px-2.5 py-1 text-xs"
            >
              <span className="shrink-0 text-muted-foreground">{rotuloDo(k)}:</span>
              <CampoInline
                valor={textoDoValor(v)}
                placeholder={rotuloDo(k)}
                rotulo={rotuloDo(k)}
                podeEditar={podeEditar}
                className="h-7 max-w-48 py-0 text-xs"
                aoSalvar={(novo) => gravarCampo(k, novo)}
              />
            </span>
          ))}
          {podeEditar && !novoCampo ? (
            <button
              type="button"
              aria-label={t("Adicionar campo")}
              title={t("Adicionar campo")}
              onClick={() => setNovoCampo({ nome: "", valor: "" })}
              className="inline-flex size-6 items-center justify-center rounded-full border border-dashed text-muted-foreground hover:bg-secondary hover:text-foreground"
            >
              <Plus size={12} weight="bold" aria-hidden />
            </button>
          ) : null}
        </div>
      ) : null}

      {novoCampo ? (
        <form
          className="flex flex-wrap items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void criarCampo();
          }}
        >
          <input
            autoFocus
            value={novoCampo.nome}
            maxLength={40}
            placeholder={t("Nome do campo")}
            onChange={(e) => setNovoCampo({ ...novoCampo, nome: e.target.value })}
            className="h-9 w-40 rounded-xl border bg-card px-3 text-sm outline-hidden focus:border-primary/60"
          />
          <input
            value={novoCampo.valor}
            maxLength={200}
            placeholder={t("Valor")}
            onChange={(e) => setNovoCampo({ ...novoCampo, valor: e.target.value })}
            className="h-9 w-44 rounded-xl border bg-card px-3 text-sm outline-hidden focus:border-primary/60"
          />
          <button type="submit" className={botao} disabled={!novoCampo.nome.trim()}>
            {t("Salvar")}
          </button>
          <button
            type="button"
            className="text-sm text-muted-foreground hover:underline"
            onClick={() => setNovoCampo(null)}
          >
            {t("Cancelar")}
          </button>
        </form>
      ) : null}
    </>
  );
}
