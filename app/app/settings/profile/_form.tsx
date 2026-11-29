"use client";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { updateProfile } from "@/app/actions/settings/updateProfile";
import { FotoDaPessoa } from "@/components/perfil/FotoDaPessoa";
import { RecortadorDeFoto } from "@/components/perfil/RecortadorDeFoto";
import { useT } from "@/hooks/i18n/useT";
import { formatarTelefone } from "@/lib/perfil/telefone";
import { profileSchema, SEM_PREFERENCIA_DE_IDIOMA, type Locale } from "@/lib/schemas/settings";
import { FUSOS_OFERECIDOS } from "@/lib/tempo/fusos";
import { Camera, Trash } from "@/lib/ui/icons";

// A mesma lista de toda tela de fuso — ver `lib/tempo/fusos.ts`.
const TIMEZONES = FUSOS_OFERECIDOS.map((f) => f.codigo);

interface Props {
  email: string;
  initialFullName: string | null;
  initialAvatarUrl: string | null;
  initialPhone: string | null;
  initialBirthDate: string | null;
  initialLocale: Locale | typeof SEM_PREFERENCIA_DE_IDIOMA;
  initialTimezone: string;
}

/** Mensagem por código de recusa da rota da foto. */
const ERRO_DA_FOTO: Record<string, string> = {
  unauthenticated: "Sua sessão expirou. Entre de novo para trocar a foto.",
  rate_limited: "Muitas trocas de foto seguidas. Tente de novo em alguns minutos.",
  payload_too_large: "A foto ficou grande demais. Tente outra imagem.",
  unsupported_media_type: "Use uma foto em JPG ou PNG.",
};

export function ProfileForm({
  email,
  initialFullName,
  initialAvatarUrl,
  initialPhone,
  initialBirthDate,
  initialLocale,
  initialTimezone,
}: Props) {
  const t = useT();
  const router = useRouter();
  const [fullName, setFullName] = useState(initialFullName ?? "");
  const [phone, setPhone] = useState(initialPhone ?? "");
  const [birthDate, setBirthDate] = useState(initialBirthDate ?? "");
  const [locale] = useState<Locale | typeof SEM_PREFERENCIA_DE_IDIOMA>(initialLocale);
  const [timezone, setTimezone] = useState(initialTimezone);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(initialAvatarUrl);
  const [escolhida, setEscolhida] = useState<File | null>(null);
  const [enviandoFoto, setEnviandoFoto] = useState(false);
  const entrada = useRef<HTMLInputElement>(null);
  const [isPending, startTransition] = useTransition();
  const hoje = new Date().toISOString().slice(0, 10);

  async function mensagemDaFalha(resposta: Response, padrao: string): Promise<string> {
    const corpo = (await resposta.json().catch(() => null)) as {
      error?: { code?: string; message?: string };
    } | null;
    return t(ERRO_DA_FOTO[corpo?.error?.code ?? ""] ?? corpo?.error?.message ?? padrao);
  }

  async function enviarFoto(recorte: File) {
    setEnviandoFoto(true);
    try {
      const corpo = new FormData();
      corpo.set("file", recorte);
      const resposta = await fetch("/api/v1/perfil/foto", { method: "POST", body: corpo });
      if (!resposta.ok) {
        toast.error(await mensagemDaFalha(resposta, "Não consegui salvar a foto agora."));
        return;
      }
      const json = (await resposta.json().catch(() => null)) as {
        data?: { avatar_url?: string | null };
      } | null;
      setAvatarUrl(json?.data?.avatar_url ?? null);
      setEscolhida(null);
      toast.success(t("Foto atualizada."));
      // O menu do topo lê a foto do servidor: o refresh a troca lá também.
      router.refresh();
    } finally {
      setEnviandoFoto(false);
    }
  }

  async function removerFoto() {
    setEnviandoFoto(true);
    try {
      const resposta = await fetch("/api/v1/perfil/foto", { method: "DELETE" });
      if (!resposta.ok) {
        toast.error(await mensagemDaFalha(resposta, "Não consegui remover a foto agora."));
        return;
      }
      setAvatarUrl(null);
      toast.success(t("Foto removida."));
      router.refresh();
    } finally {
      setEnviandoFoto(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = profileSchema.safeParse({
      full_name: fullName.trim() || null,
      phone: phone.trim(),
      birth_date: birthDate,
      locale,
      timezone,
    });
    if (!parsed.success) {
      const campos = parsed.error.flatten().fieldErrors;
      if (campos.phone) toast.error(t("Confira o telefone: use pelo menos o DDD e o número."));
      else if (campos.birth_date) toast.error(t("Confira a data de aniversário."));
      else toast.error(t("Dados inválidos."));
      return;
    }
    startTransition(async () => {
      const r = await updateProfile(parsed.data);
      if (r.ok) {
        toast.success(t("Perfil atualizado."));
        router.refresh();
      } else toast.error(`${t("Erro")}: ${r.error}`);
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <Card className="flex flex-col items-center gap-6 p-6 sm:flex-row sm:p-8">
        <div className="group relative shrink-0">
          <FotoDaPessoa
            tamanho="xl"
            nome={fullName.trim() || null}
            email={email}
            fotoUrl={avatarUrl}
          />
          <button
            type="button"
            aria-label={t("Trocar a foto")}
            disabled={enviandoFoto}
            onClick={() => entrada.current?.click()}
            className="absolute inset-0 flex items-center justify-center rounded-full bg-black/50 text-white opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-hidden"
          >
            <Camera size={26} weight="bold" aria-hidden />
          </button>
          <input
            ref={entrada}
            type="file"
            id="foto-de-perfil"
            // Qualquer imagem que o navegador abra: ele reduz e converte para JPEG antes de enviar.
            accept="image/*"
            className="sr-only"
            tabIndex={-1}
            onChange={(e) => {
              const arquivo = e.target.files?.[0];
              if (arquivo) setEscolhida(arquivo);
              // Sem isto, escolher o MESMO arquivo de novo não dispara `change`.
              e.target.value = "";
            }}
          />
        </div>
        <div className="min-w-0 flex-1 text-center sm:text-left">
          <h2 className="truncate text-2xl font-semibold tracking-tight text-text">
            {fullName.trim() || email}
          </h2>
          <p className="mt-1 truncate text-sm text-text-muted">{email}</p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2 sm:justify-start">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={enviandoFoto}
              onClick={() => entrada.current?.click()}
            >
              <Camera size={16} className="mr-2" aria-hidden />
              {avatarUrl ? t("Trocar foto") : t("Enviar foto")}
            </Button>
            {avatarUrl ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={enviandoFoto}
                onClick={() => void removerFoto()}
                className="text-text-muted"
              >
                <Trash size={16} className="mr-2" aria-hidden />
                {t("Remover foto")}
              </Button>
            ) : null}
          </div>
          <p className="mt-2 text-xs text-text-muted">
            {t("Você poderá enquadrar a foto antes de salvar.")}
          </p>
        </div>
      </Card>

      <Card className="space-y-5 p-6">
        <h2 className="text-base font-semibold tracking-tight">{t("Dados pessoais")}</h2>
        <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="full_name">{t("Nome completo")}</Label>
            <Input
              id="full_name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              maxLength={120}
              autoComplete="name"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="phone">{t("Telefone")}</Label>
            <Input
              id="phone"
              type="tel"
              inputMode="tel"
              placeholder="(11) 98765-4321"
              value={phone}
              onChange={(e) => setPhone(formatarTelefone(e.target.value))}
              autoComplete="tel"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="email">{t("Email")}</Label>
            <Input id="email" value={email} disabled />
            <p className="text-xs text-muted-foreground">{t("Trocar email — em breve.")}</p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="birth_date">{t("Data de aniversário")}</Label>
            <Input
              id="birth_date"
              type="date"
              min="1900-01-01"
              max={hoje}
              value={birthDate}
              onChange={(e) => setBirthDate(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="timezone">{t("Fuso horário")}</Label>
            <Select value={timezone} onValueChange={setTimezone}>
              <SelectTrigger id="timezone">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TIMEZONES.map((tz) => (
                  <SelectItem key={tz} value={tz}>
                    {tz}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              {t("Define o horário que você vê em agenda, tarefas e mensagens.")}
            </p>
          </div>
        </div>
      </Card>

      <div className="flex sm:justify-end">
        <Button type="submit" disabled={isPending} className="w-full sm:w-auto">
          {isPending ? t("Salvando…") : t("Salvar")}
        </Button>
      </div>

      <RecortadorDeFoto
        arquivo={escolhida}
        aoCancelar={() => setEscolhida(null)}
        aoConfirmar={(recorte) => void enviarFoto(recorte)}
        enviando={enviandoFoto}
      />
    </form>
  );
}
