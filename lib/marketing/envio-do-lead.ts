/**
 * OS ARQUIVOS QUE LEVAM O LEAD DA PÁGINA AO CRM, prontos e testados: vão dentro dos prompts, para a
 * inteligência artificial copiar em vez de inventar. Puro.
 *
 * - `functions/api/lead.js` roda no Cloudflare Pages: guarda o endereço do CRM fora do navegador.
 * - `functions/api/agenda.js`, também lá, traz os horários da Agenda do CRM e marca o escolhido.
 * - `lead.js` roda na página: guarda a origem do anúncio, o envio parcial e as novas tentativas.
 */

/** A função do servidor da página que entrega o lead ao CRM. */
export const arquivoDaFuncao = (
  endereco: string,
) => `// Recebe o lead da página e entrega ao CRM. O endereço fica aqui, fora do navegador.
const CRM = ${JSON.stringify(endereco)};

export async function onRequestPost({ request }) {
  const corpo = await request.text();
  if (corpo.length > 50000) return Response.json({ ok: false }, { status: 413 });
  const headers = {
    "content-type": "application/json",
    "user-agent": request.headers.get("user-agent") || "",
    referer: request.headers.get("referer") || "",
  };
  for (let vez = 0; vez < 2; vez++) {
    try {
      const r = await fetch(CRM, { method: "POST", headers, body: corpo });
      if (r.ok) return Response.json({ ok: true });
      if (r.status < 500 && r.status !== 429) return Response.json({ ok: false }, { status: 400 });
    } catch {}
  }
  return Response.json({ ok: false }, { status: 502 });
}
`;

/** O arquivo da página: `lead.guardar()` a cada resposta, `lead.concluir()` no fim e, com agenda,
 * `lead.horarios()` e `lead.agendar()`. */
export const ARQUIVO_DA_PAGINA = `// Envio do lead para o CRM. Use lead.guardar() a cada resposta e lead.concluir() no fim.
window.lead = (() => {
  const CHAVE = "lp_lead";
  const novoId = () =>
    window.crypto && crypto.randomUUID
      ? crypto.randomUUID()
      : Date.now().toString(36) + Math.random().toString(36).slice(2, 12);
  let e = { id: novoId(), origem: {}, dados: {}, feito: false };
  try {
    e = { ...e, ...JSON.parse(sessionStorage.getItem(CHAVE) || "{}") };
  } catch {}
  const gravar = () => {
    try {
      sessionStorage.setItem(CHAVE, JSON.stringify(e));
    } catch {}
  };

  // De onde a pessoa veio: guardado na chegada, porque o link muda ao navegar.
  for (const [k, v] of new URLSearchParams(location.search)) {
    if (!v || !/^(utm_[a-z0-9_]+|fbclid|gclid|gbraid|wbraid)$/i.test(k)) continue;
    e.origem[k.toLowerCase()] = v;
    if (k.toLowerCase() === "fbclid") e.origem.fbc = "fb.1." + Date.now() + "." + v;
  }
  gravar();
  const cookie = (nome) => {
    const c = document.cookie.split("; ").find((x) => x.startsWith(nome + "="));
    return c ? decodeURIComponent(c.slice(nome.length + 1)) : undefined;
  };

  let mudou = false;
  let relogio = 0;
  let andando = Promise.resolve();
  let concluindo = null;
  const temTelefone = () => String(e.dados.telefone || "").replace(/\\D/g, "").length >= 10;

  function mandar(situacao) {
    const { nome, telefone, email, respostas, qualificado } = e.dados;
    return fetch("/api/lead", {
      method: "POST",
      headers: { "content-type": "application/json" },
      keepalive: true, // termina de enviar mesmo se a pessoa fechar a página
      body: JSON.stringify({
        external_id: e.id,
        atualizar: true,
        lead: { nome, telefone, email },
        respostas,
        qualificado,
        formulario: situacao,
        ...e.origem,
        fbc: cookie("_fbc") || e.origem.fbc,
        fbp: cookie("_fbp"),
        page_url: location.origin + location.pathname,
      }),
    });
  }
  // Quem já deu o telefone e saiu, ou parou por um minuto, entra no CRM com o que respondeu.
  function parcial() {
    clearTimeout(relogio);
    if (!mudou || concluindo || !temTelefone()) return;
    mudou = false;
    andando = mandar(e.feito ? "completo" : "incompleto").then(
      (r) => {
        if (!r.ok) mudou = true;
      },
      () => {
        mudou = true;
      },
    );
  }
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") parcial();
  });
  window.addEventListener("pagehide", parcial);

  const digitos = (v) => String(v || "").replace(/\\D/g, "");
  function juntar(novos = {}) {
    // Depois do envio, outro telefone é outra pessoa no mesmo aparelho: começa um lead novo.
    if (e.feito && novos.telefone && digitos(novos.telefone) !== digitos(e.dados.telefone)) {
      e.id = novoId();
      e.feito = false;
      e.dados = {};
    }
    e.dados = {
      ...e.dados,
      ...novos,
      respostas: { ...e.dados.respostas, ...novos.respostas },
    };
    gravar();
  }

  function guardar(novos) {
    juntar(novos);
    mudou = true;
    clearTimeout(relogio);
    relogio = setTimeout(parcial, 60000);
  }

  async function terminar() {
    clearTimeout(relogio);
    await andando;
    for (let vez = 0; vez < 3; vez++) {
      if (vez) await new Promise((r) => setTimeout(r, 1000 * vez));
      try {
        const r = await mandar("completo");
        if (r.ok) {
          e.feito = true;
          mudou = false;
          gravar();
          return { ok: true, event_id: e.id };
        }
        if (r.status === 400) break;
      } catch {}
    }
    mudou = true;
    return { ok: false };
  }

  /** Envia tudo e espera o CRM confirmar. Devolve { ok, event_id }. */
  function concluir(novos) {
    if (concluindo) return concluindo;
    juntar(novos);
    concluindo = terminar().finally(() => {
      concluindo = null;
    });
    return concluindo;
  }

  /** Os horários livres: { ok, reuniao: { nome, minutos }, dias: [{ dia, horarios: [{ inicio, hora }] }] }. */
  async function horarios() {
    try {
      const r = await fetch("/api/agenda", { cache: "no-store" });
      if (r.ok) return { ok: true, ...(await r.json()) };
    } catch {}
    return { ok: false, dias: [] };
  }

  /** Marca na agenda. Salva o lead antes, se ainda não foi. Devolve { ok, agendamento, event_id, motivo }. */
  let marcando = null;
  async function marcar({ inicio, ...novos }) {
    if (!e.feito || Object.keys(novos).length) {
      const salvo = await concluir(novos);
      if (!salvo.ok) return { ok: false, motivo: "lead_nao_salvo" };
    }
    try {
      const r = await fetch("/api/agenda", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ external_id: e.id, inicio, telefone: e.dados.telefone }),
      });
      const agendamento = await r.json();
      if (r.ok) return { ok: true, agendamento, event_id: e.id + "-agenda" };
      return { ok: false, motivo: r.status === 409 ? "horario_ocupado" : "nao_marcou" };
    } catch {
      return { ok: false, motivo: "nao_marcou" };
    }
  }
  function agendar(pedido) {
    if (!marcando) {
      marcando = marcar(pedido).finally(() => {
        marcando = null;
      });
    }
    return marcando;
  }

  /** dados(): o que já foi respondido, para continuar de onde parou. */
  return { guardar, concluir, horarios, agendar, dados: () => e.dados };
})();
`;

/** A função que leva a agenda do CRM à página: GET devolve os horários e POST marca. */
export const arquivoDaAgenda = (
  endereco: string,
) => `// Leva os horários do CRM para a página e marca o escolhido. O endereço fica aqui, fora do navegador.
const AGENDA = ${JSON.stringify(`${endereco}/agenda`)};

async function chamar(opcoes) {
  try {
    const r = await fetch(AGENDA, opcoes);
    const { data } = await r.json();
    const status = r.ok ? 200 : r.status === 409 ? 409 : 502;
    return Response.json(r.ok ? data : { ok: false }, {
      status,
      headers: { "cache-control": "no-store" },
    });
  } catch {
    return Response.json({ ok: false }, { status: 502 });
  }
}

export const onRequestGet = () => chamar();
export const onRequestPost = async ({ request }) =>
  chamar({
    method: "POST",
    headers: { "content-type": "application/json" },
    body: await request.text(),
  });
`;

const codigo = (caminho: string, texto: string) =>
  `Arquivo pronto "${caminho}" (copie sem mudar nada):\n\`\`\`js\n${texto}\`\`\``;

export interface DestinosDaPagina {
  /** O endereço do CRM que recebe os leads desta página. Vazio = ainda não foi ligada. */
  leads: string;
  /** A página tem a escolha do horário, ligada à Agenda do CRM. */
  agenda: boolean;
}

/** O bloco do prompt com os arquivos de envio e como a página deve usá-los. */
export function envioEmTexto({ leads, agenda }: DestinosDaPagina): string {
  const partes = [
    `Envio dos leads para o CRM:
- Os arquivos abaixo já estão prontos e ligados ao CRM. Copie-os exatamente nos caminhos indicados e carregue o "lead.js" na página, antes do seu script.
- Depois de cada resposta: lead.guardar({ nome, telefone, email, respostas: { "Pergunta": "Resposta" } }), só com o que mudou.
- No envio final: const r = await lead.concluir({ ... }). Com r.ok, siga para a tela final; sem ele, avise a pessoa, mantenha o que ela digitou e deixe tentar de novo.
- Não crie outro envio nem outro endereço. Origem do anúncio (UTMs, fbclid, gclid, fbc e fbp), página, envio parcial e novas tentativas já estão no arquivo.
- Nome e telefone são obrigatórios. Contra robôs, use um campo invisível: se ele vier preenchido, não chame concluir.`,
    leads
      ? codigo("functions/api/lead.js", arquivoDaFuncao(leads))
      : 'PARE: esta página ainda não está ligada ao CRM. Peça para eu abrir a página em "Meu site", tocar em "Criar webhook" e copiar este prompt de novo.',
    codigo("lead.js", ARQUIVO_DA_PAGINA),
  ];
  if (agenda) {
    partes.push(
      `Agenda (a do CRM, já ligada):
- Ordem: primeiro o lead é salvo, depois a pessoa escolhe o horário. Em formulário com perguntas, chame lead.concluir ao terminar as perguntas e só com r.ok vá para a agenda. Assim quem não escolhe horário também está no CRM.
- Horários: const a = await lead.horarios(). Com a.ok, mostre exatamente os dias e as horas de a.dias ("dia" é "2027-01-15"; "hora" já vem pronta, no fuso da empresa). Não crie, não esconda e não calcule horário: quem decide quantos dias e quais horas aparecem é o CRM.
- Marcar: const r = await lead.agendar({ inicio, nome, email }), com o "inicio" igual ao que veio na lista, e só com o que mudou dos dados. Se a página não tem perguntas antes, mande também o telefone: ele salva o lead e marca na mesma chamada.
- r.ok: vá para o obrigado com o dia e a hora escolhidos. r.motivo "horario_ocupado": avise, chame lead.horarios() de novo e deixe escolher outro. Outro motivo: avise, mantenha a escolha e ofereça falar pelo WhatsApp.
- Sem dias livres ou com a.ok falso: diga que o time vai chamar no WhatsApp. NUNCA mostre horário de exemplo.`,
    );
    if (leads) partes.push(codigo("functions/api/agenda.js", arquivoDaAgenda(leads)));
  }
  return partes.join("\n\n");
}
