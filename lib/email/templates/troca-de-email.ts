/**
 * Os dois e-mails da troca de e-mail de entrada: o código, para o endereço NOVO, e o aviso, para o
 * ANTIGO (é por ele que o dono da conta descobre uma troca que não fez).
 */
import { NEUTROS_DE_SAIDA, type MarcaDeSaida } from "@/lib/branding/saida";

type Mensagem = { subject: string; html: string; text: string };

export function emailDoCodigoDeTroca(o: {
  codigo: string;
  minutos: number;
  marca: MarcaDeSaida;
}): Mensagem {
  const marca = o.marca.nome;
  const fim =
    "Se você não pediu esta troca, ignore este e-mail. Sem o código, nada muda. Nunca passe este código para ninguém.";
  return {
    subject: `Seu código para trocar o e-mail no ${marca}`,
    html: casca(
      "Confirme seu novo e-mail",
      `<p style="margin:0 0 16px;font-size:16px;line-height:1.5">Digite este código no ${escapar(marca)} para usar este endereço ao entrar:</p>
    <p style="margin:24px 0;font-size:32px;font-weight:700;letter-spacing:6px;color:${o.marca.accent}">${o.codigo}</p>
    <p style="margin:0 0 16px;font-size:14px;color:${NEUTROS_DE_SAIDA.suave}">O código vale por ${o.minutos} minutos.</p>
    <p style="margin:0;font-size:14px;line-height:1.5;color:${NEUTROS_DE_SAIDA.suave}">${fim}</p>`,
    ),
    text: `Seu código para trocar o e-mail no ${marca}: ${o.codigo}\n\nVale por ${o.minutos} minutos.\n\n${fim}`,
  };
}

export function emailDeAvisoDaTroca(o: { novoEmail: string; marca: MarcaDeSaida }): Mensagem {
  const marca = o.marca.nome;
  const novo = mascararEmail(o.novoEmail);
  const fim =
    "Se foi você, não precisa fazer nada. Se não foi, fale agora com o administrador do aplicativo.";
  return {
    subject: `O e-mail da sua conta no ${marca} foi trocado`,
    html: casca(
      "Seu e-mail de entrada mudou",
      `<p style="margin:0 0 16px;font-size:16px;line-height:1.5">A partir de agora, sua conta no ${escapar(marca)} entra com <strong>${escapar(novo)}</strong>, e não mais com este endereço.</p>
    <p style="margin:0;font-size:14px;line-height:1.5;color:${NEUTROS_DE_SAIDA.suave}">${fim}</p>`,
    ),
    text: `A partir de agora, sua conta no ${marca} entra com ${novo}, e não mais com este endereço.\n\n${fim}`,
  };
}

/** `maria@exemplo.com` → `m***@exemplo.com`. */
function mascararEmail(email: string): string {
  const [antes = "", depois = ""] = email.split("@");
  return `${antes.slice(0, 1)}***@${depois}`;
}

function casca(titulo: string, miolo: string): string {
  return `<!doctype html>
<html lang="pt-BR">
<body style="margin:0;padding:0;background:${NEUTROS_DE_SAIDA.fundo};font-family:system-ui,-apple-system,Segoe UI,sans-serif;color:${NEUTROS_DE_SAIDA.texto}">
  <div style="max-width:560px;margin:0 auto;padding:32px 24px">
    <h1 style="font-size:22px;line-height:1.3;margin:0 0 16px">${titulo}</h1>
    ${miolo}
  </div>
</body>
</html>`;
}

function escapar(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
