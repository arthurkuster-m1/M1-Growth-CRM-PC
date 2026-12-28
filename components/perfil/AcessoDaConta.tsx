"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";

import {
  cancelarTrocaDeEmail,
  confirmarTrocaDeEmail,
  pedirTrocaDeEmail,
} from "@/app/actions/auth/trocarEmail";
import { trocarSenha } from "@/app/actions/auth/trocarSenha";
import { PasswordStrength } from "@/components/auth/PasswordStrength";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { trocarEmailSchema, trocarSenhaSchema } from "@/lib/auth/schemas";
import { EnvelopeSimple, Eye, EyeSlash, Lock } from "@/lib/ui/icons";

export type ModoDaTrocaDeEmail = "com_codigo" | "sem_codigo" | "indisponivel";

const RECUSAS: Record<string, string> = {
  dados_invalidos: "Confira os campos e tente de novo.",
  sessao_expirada: "Sua sessão expirou. Entre de novo no aplicativo.",
  segunda_etapa: "Confirme a verificação em duas etapas antes de fazer esta troca.",
  senha_errada:
    "A senha atual não confere. Se você só entra com o Google, saia e use “Esqueci minha senha” para criar uma.",
  bloqueada: "Muitas tentativas seguidas. Espere 5 minutos e tente de novo.",
  indisponivel: "Não consegui conferir sua senha agora. Tente de novo em instantes.",
  mesmo_email: "Este já é o seu e-mail.",
  email_em_uso: "Este e-mail já é de outra conta. Use outro.",
  email_nao_configurado: "O envio de e-mails ainda não está ligado. Fale com o administrador.",
  muitos_pedidos: "Muitas tentativas seguidas. Espere um pouco e tente de novo.",
  envio_falhou: "Não consegui enviar o código para este e-mail. Confira o endereço.",
  codigo_errado: "Código errado. Confira no e-mail e digite de novo.",
  codigo_vencido: "O código venceu. Peça um novo.",
  senha_igual: "A nova senha precisa ser diferente da atual.",
  senha_fraca: "Esta senha é fraca demais. Tente uma mais longa.",
  falhou: "Não consegui fazer a troca agora. Tente de novo.",
};

const recusa = (codigo: string) => RECUSAS[codigo] ?? RECUSAS.falhou!;

/** "Entrada no aplicativo", em Meu perfil: o e-mail e a senha, cada um com a sua troca. */
export function AcessoDaConta({
  email,
  modoDaTroca,
  emailAguardandoCodigo,
}: {
  email: string;
  modoDaTroca: ModoDaTrocaDeEmail;
  /** Há um código enviado e ainda válido: a tela já abre no passo de digitá-lo. */
  emailAguardandoCodigo: string | null;
}) {
  const [aberto, setAberto] = useState<"email" | "senha" | null>(
    emailAguardandoCodigo ? "email" : null,
  );
  // Só fecha o próprio formulário: a resposta de uma troca pode chegar com o outro já aberto.
  const fechar = (qual: "email" | "senha") => setAberto((a) => (a === qual ? null : a));

  return (
    <Card className="p-6">
      <h2 className="text-base font-semibold tracking-tight">Entrada no aplicativo</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        O e-mail e a senha que você usa para entrar.
      </p>

      <div className="mt-4 divide-y divide-border">
        <Linha
          icone={<EnvelopeSimple size={20} aria-hidden />}
          titulo="E-mail"
          valor={email}
          botao="Trocar e-mail"
          aberto={aberto === "email"}
          aoAbrir={() => setAberto("email")}
        >
          <TrocaDeEmail
            modo={modoDaTroca}
            aguardandoCodigo={emailAguardandoCodigo}
            aoFechar={() => fechar("email")}
          />
        </Linha>
        <Linha
          icone={<Lock size={20} aria-hidden />}
          titulo="Senha"
          valor="••••••••"
          botao="Trocar senha"
          aberto={aberto === "senha"}
          aoAbrir={() => setAberto("senha")}
        >
          <TrocaDeSenha email={email} aoFechar={() => fechar("senha")} />
        </Linha>
      </div>
    </Card>
  );
}

function Linha({
  icone,
  titulo,
  valor,
  botao,
  aberto,
  aoAbrir,
  children,
}: {
  icone: ReactNode;
  titulo: string;
  valor: string;
  botao: string;
  aberto: boolean;
  aoAbrir: () => void;
  children: ReactNode;
}) {
  return (
    <section aria-label={titulo} className="py-4 last:pb-0">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
            {icone}
          </span>
          <div className="min-w-0">
            <p className="text-sm font-medium">{titulo}</p>
            <p className="text-sm [overflow-wrap:anywhere] text-muted-foreground">{valor}</p>
          </div>
        </div>
        {aberto ? null : (
          <Button
            type="button"
            variant="outline"
            className="min-h-11 w-full sm:w-auto"
            onClick={aoAbrir}
          >
            {botao}
          </Button>
        )}
      </div>
      {aberto ? <div className="mt-4 max-w-md">{children}</div> : null}
    </section>
  );
}

function TrocaDeEmail({
  modo,
  aguardandoCodigo,
  aoFechar,
}: {
  modo: ModoDaTrocaDeEmail;
  aguardandoCodigo: string | null;
  aoFechar: () => void;
}) {
  const router = useRouter();
  const [enviando, iniciar] = useTransition();
  const [enviadoPara, setEnviadoPara] = useState(aguardandoCodigo);
  const [emailNovo, setEmailNovo] = useState("");
  const [senha, setSenha] = useState("");
  const [codigo, setCodigo] = useState("");
  const [erro, setErro] = useState<string | null>(null);

  function concluir(novo: string) {
    toast.success(`Pronto! Agora você entra com ${novo}.`);
    aoFechar();
    router.refresh();
  }

  function pedir(e: FormEvent) {
    e.preventDefault();
    const lido = trocarEmailSchema.safeParse({ email_novo: emailNovo, senha_atual: senha });
    if (!lido.success) {
      setErro(lido.error.issues[0]?.message ?? recusa("dados_invalidos"));
      return;
    }
    setErro(null);
    iniciar(async () => {
      const r = await pedirTrocaDeEmail(lido.data).catch(() => null);
      if (!r?.ok) return setErro(recusa(r?.error ?? "falhou"));
      setSenha("");
      if (r.etapa === "trocado") return concluir(r.email);
      setCodigo("");
      setEnviadoPara(r.email);
    });
  }

  function confirmar(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    iniciar(async () => {
      const r = await confirmarTrocaDeEmail(codigo).catch(() => null);
      if (r?.ok) return concluir(r.email);
      setErro(recusa(r?.error ?? "falhou"));
      if (r?.error === "codigo_vencido" || r?.error === "email_em_uso") setEnviadoPara(null);
    });
  }

  function desistir(fechar: boolean) {
    setErro(null);
    setEnviadoPara(null);
    if (fechar) aoFechar();
    iniciar(async () => {
      await cancelarTrocaDeEmail().catch(() => undefined);
    });
  }

  if (modo === "indisponivel") {
    return (
      <div className="space-y-4">
        <Aviso>
          Para trocar o e-mail, o aplicativo precisa enviar um código de confirmação, e o envio de
          e-mails ainda não está ligado. Fale com o administrador do aplicativo.
        </Aviso>
        <Button
          type="button"
          variant="outline"
          className="min-h-11 w-full sm:w-auto"
          onClick={aoFechar}
        >
          Fechar
        </Button>
      </div>
    );
  }

  if (enviadoPara) {
    return (
      <form onSubmit={confirmar} className="space-y-4" noValidate>
        <Aviso>
          Enviamos um código de 6 números para{" "}
          <strong className="[overflow-wrap:anywhere]">{enviadoPara}</strong>. Ele vale por 15
          minutos. Se não chegar, olhe a caixa de spam.
        </Aviso>
        <div className="space-y-2">
          <Label htmlFor="codigo_do_email">Código</Label>
          <Input
            id="codigo_do_email"
            inputMode="numeric"
            autoComplete="one-time-code"
            placeholder="000000"
            autoFocus
            value={codigo}
            onChange={(e) => setCodigo(e.target.value.replace(/\D/g, "").slice(0, 6))}
          />
        </div>
        <Erro texto={erro} />
        <Botoes>
          <Button
            type="submit"
            disabled={enviando || codigo.length !== 6}
            className="min-h-11 w-full sm:w-auto"
          >
            {enviando ? "Confirmando…" : "Confirmar e-mail"}
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={enviando}
            className="min-h-11 w-full sm:w-auto"
            onClick={() => desistir(false)}
          >
            Usar outro e-mail ou reenviar
          </Button>
          <Button
            type="button"
            variant="ghost"
            disabled={enviando}
            className="min-h-11 w-full sm:w-auto"
            onClick={() => desistir(true)}
          >
            Cancelar
          </Button>
        </Botoes>
      </form>
    );
  }

  return (
    <form onSubmit={pedir} className="space-y-4" noValidate>
      {modo === "sem_codigo" ? (
        <Aviso>
          O envio de e-mails ainda não está ligado, então a troca vale na hora, sem código. Confira
          bem o endereço: é com ele que você vai entrar.
        </Aviso>
      ) : null}
      <div className="space-y-2">
        <Label htmlFor="email_novo">Novo e-mail</Label>
        <Input
          id="email_novo"
          type="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          autoFocus
          value={emailNovo}
          onChange={(e) => setEmailNovo(e.target.value)}
        />
      </div>
      <CampoDeSenha
        id="senha_do_email"
        rotulo="Senha atual"
        autoComplete="current-password"
        valor={senha}
        aoMudar={setSenha}
      />
      <Erro texto={erro} />
      <Botoes>
        <Button type="submit" disabled={enviando} className="min-h-11 w-full sm:w-auto">
          {enviando ? "Um instante…" : modo === "sem_codigo" ? "Trocar e-mail" : "Enviar código"}
        </Button>
        <Button
          type="button"
          variant="ghost"
          disabled={enviando}
          className="min-h-11 w-full sm:w-auto"
          onClick={aoFechar}
        >
          Cancelar
        </Button>
      </Botoes>
    </form>
  );
}

function TrocaDeSenha({ email, aoFechar }: { email: string; aoFechar: () => void }) {
  const [enviando, iniciar] = useTransition();
  const [atual, setAtual] = useState("");
  const [nova, setNova] = useState("");
  const [confirma, setConfirma] = useState("");
  const [erro, setErro] = useState<string | null>(null);

  function salvar(e: FormEvent) {
    e.preventDefault();
    const lido = trocarSenhaSchema.safeParse({
      senha_atual: atual,
      senha_nova: nova,
      senha_confirma: confirma,
    });
    if (!lido.success) {
      setErro(lido.error.issues[0]?.message ?? recusa("dados_invalidos"));
      return;
    }
    setErro(null);
    iniciar(async () => {
      const r = await trocarSenha(lido.data).catch(() => null);
      if (!r?.ok) return setErro(recusa(r?.error ?? "falhou"));
      toast.success("Senha trocada. Nos outros aparelhos, entre de novo com a senha nova.");
      aoFechar();
    });
  }

  return (
    <form onSubmit={salvar} className="space-y-4" noValidate>
      {/* Para o gerenciador de senhas do aparelho saber de qual conta é a senha nova. */}
      <input type="text" name="username" autoComplete="username" value={email} readOnly hidden />
      <CampoDeSenha
        id="senha_atual"
        rotulo="Senha atual"
        autoComplete="current-password"
        autoFocus
        valor={atual}
        aoMudar={setAtual}
      />
      <div className="space-y-2">
        <CampoDeSenha
          id="senha_nova"
          rotulo="Nova senha"
          autoComplete="new-password"
          valor={nova}
          aoMudar={setNova}
        />
        <PasswordStrength password={nova} />
      </div>
      <CampoDeSenha
        id="senha_confirma"
        rotulo="Repita a nova senha"
        autoComplete="new-password"
        valor={confirma}
        aoMudar={setConfirma}
      />
      <Erro texto={erro} />
      <Botoes>
        <Button type="submit" disabled={enviando} className="min-h-11 w-full sm:w-auto">
          {enviando ? "Salvando…" : "Salvar nova senha"}
        </Button>
        <Button
          type="button"
          variant="ghost"
          disabled={enviando}
          className="min-h-11 w-full sm:w-auto"
          onClick={aoFechar}
        >
          Cancelar
        </Button>
      </Botoes>
    </form>
  );
}

function CampoDeSenha({
  id,
  rotulo,
  valor,
  aoMudar,
  autoComplete,
  autoFocus,
}: {
  id: string;
  rotulo: string;
  valor: string;
  aoMudar: (valor: string) => void;
  autoComplete: "current-password" | "new-password";
  autoFocus?: boolean;
}) {
  const [visivel, setVisivel] = useState(false);
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{rotulo}</Label>
      <div className="relative">
        <Input
          id={id}
          type={visivel ? "text" : "password"}
          autoComplete={autoComplete}
          autoFocus={autoFocus}
          className="pr-12"
          value={valor}
          onChange={(e) => aoMudar(e.target.value)}
        />
        <button
          type="button"
          className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-xl text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-accent-500 focus-visible:outline-hidden focus-visible:ring-inset"
          aria-label={`${visivel ? "Ocultar" : "Mostrar"}: ${rotulo.toLowerCase()}`}
          aria-pressed={visivel}
          onClick={() => setVisivel((v) => !v)}
        >
          {visivel ? <EyeSlash size={20} aria-hidden /> : <Eye size={20} aria-hidden />}
        </button>
      </div>
    </div>
  );
}

function Aviso({ children }: { children: ReactNode }) {
  return <p className="rounded-xl border bg-muted px-4 py-3 text-sm">{children}</p>;
}

function Erro({ texto }: { texto: string | null }) {
  if (!texto) return null;
  return (
    <p
      role="alert"
      className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
    >
      {texto}
    </p>
  );
}

function Botoes({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">{children}</div>;
}
