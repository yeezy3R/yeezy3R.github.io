// Supabase Edge Function: notificar-mensagem (cola este ficheiro inteiro no editor do Supabase)

// Template do email de contacto do portfólio (enviado pelo Brevo)
// Funciona em Supabase Edge Functions (Deno), Node, Vercel, etc.

type Mensagem = {
  nome: string;
  email: string;
  assunto?: string;
  mensagem: string;
  data?: Date;
};

// Escapa HTML para ninguém conseguir meter código no teu email pelo formulário
function escapar(texto: string): string {
  return String(texto ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function criarAssunto({ nome, assunto }: Mensagem): string {
  const a = assunto?.trim();
  return a ? `📬 ${a} — ${nome}` : `📬 Nova mensagem do portfólio — ${nome}`;
}

function criarEmailHtml(m: Mensagem): string {
  const nome = escapar(m.nome);
  const email = escapar(m.email);
  const assunto = escapar(m.assunto?.trim() || "Sem assunto");
  const mensagem = escapar(m.mensagem).replace(/\n/g, "<br>");
  const inicial = nome.charAt(0).toUpperCase() || "?";
  const data = (m.data ?? new Date()).toLocaleString("pt-PT", {
    timeZone: "Europe/Lisbon",
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
  const linkResponder = `mailto:${encodeURIComponent(m.email)}?subject=${encodeURIComponent(
    "Re: " + (m.assunto?.trim() || "A tua mensagem no meu portfólio"),
  )}`;

  return `<!DOCTYPE html>
<html lang="pt">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${assunto}</title>
</head>
<body style="margin:0;padding:0;background-color:#f4f5f7;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <!-- texto de pré-visualização na caixa de entrada -->
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${assunto} — ${nome} enviou-te uma mensagem.</div>

  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f4f5f7;padding:32px 12px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background-color:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 4px 20px rgba(20,24,48,0.08);">

        <!-- Cabeçalho -->
        <tr>
          <td style="background-color:#ffffff;border-bottom:1px solid #eceef2;padding:28px 32px;">
            <p style="margin:0;font-size:13px;letter-spacing:2px;text-transform:uppercase;color:#8a8fa8;">☀ Portfólio · Diogo Ferreira ☾</p>
            <h1 style="margin:8px 0 0;font-size:22px;line-height:1.3;color:#1b1f3b;font-weight:600;">Nova mensagem de contacto</h1>
          </td>
        </tr>

        <!-- Remetente -->
        <tr>
          <td style="padding:28px 32px 8px;">
            <table role="presentation" cellpadding="0" cellspacing="0">
              <tr>
                <td style="width:48px;height:48px;border-radius:50%;background-color:#1b1f3b;color:#ffffff;font-size:20px;font-weight:700;text-align:center;vertical-align:middle;">${inicial}</td>
                <td style="padding-left:14px;">
                  <p style="margin:0;font-size:17px;font-weight:600;color:#1b1f3b;">${nome}</p>
                  <a href="mailto:${email}" style="font-size:14px;color:#5b6178;text-decoration:none;">${email}</a>
                </td>
              </tr>
            </table>
          </td>
        </tr>

        <!-- Assunto -->
        <tr>
          <td style="padding:20px 32px 0;">
            <p style="margin:0 0 6px;font-size:11px;letter-spacing:1.5px;text-transform:uppercase;color:#8a8fa8;">Assunto</p>
            <p style="margin:0;font-size:18px;font-weight:600;color:#1b1f3b;">${assunto}</p>
          </td>
        </tr>

        <!-- Mensagem -->
        <tr>
          <td style="padding:20px 32px 0;">
            <p style="margin:0 0 8px;font-size:11px;letter-spacing:1.5px;text-transform:uppercase;color:#8a8fa8;">Mensagem</p>
            <div style="background-color:#f7f8fa;border-left:4px solid #1b1f3b;border-radius:8px;padding:16px 18px;font-size:15px;line-height:1.6;color:#2b2f45;">${mensagem}</div>
          </td>
        </tr>

        <!-- Botão -->
        <tr>
          <td style="padding:28px 32px 8px;">
            <a href="${linkResponder}" style="display:inline-block;background-color:#1b1f3b;color:#ffffff;text-decoration:none;font-size:15px;font-weight:600;padding:12px 26px;border-radius:999px;">Responder a ${nome}</a>
          </td>
        </tr>

        <!-- Rodapé -->
        <tr>
          <td style="padding:20px 32px 28px;">
            <p style="margin:0;font-size:12px;color:#8a8fa8;border-top:1px solid #eceef2;padding-top:16px;">🕓 Recebido a ${data}<br>Enviado pelo formulário de contacto do teu portfólio.</p>
          </td>
        </tr>

      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

// Versão em texto simples (ajuda a não cair no spam)
function criarEmailTexto(m: Mensagem): string {
  return `Nova mensagem do portfólio

Nome: ${m.nome}
Email: ${m.email}
Assunto: ${m.assunto?.trim() || "Sem assunto"}

${m.mensagem}`;
}

/* ═══════════════════════════════════════════════════════════════════
   Edge Function "notificar-mensagem"
   Chamada pelo Database Webhook do Supabase sempre que entra uma linha
   nova em public.mensagens_contacto. Envia-te o email pelo Brevo.

   Segredos (Supabase → Edge Functions → Secrets):
     BREVO_API_KEY    a tua chave da API do Brevo (xkeysib-...)
     WEBHOOK_SECRET   uma palavra-passe longa, igual à do header do webhook
   Opcionais:
     EMAIL_PARA       destino (por defeito diogoferreira.devs@gmail.com)
     BREVO_REMETENTE  remetente VERIFICADO no Brevo (por defeito o EMAIL_PARA)
   Quem te escreve NÃO é guardado nos contactos do Brevo: isso precisaria de
   consentimento (RGPD) e não está na política de privacidade.
   ═══════════════════════════════════════════════════════════════════ */

const BREVO = "https://api.brevo.com/v3";
const PARA = Deno.env.get("EMAIL_PARA") ?? "diogoferreira.devs@gmail.com";
const REMETENTE = Deno.env.get("BREVO_REMETENTE") ?? PARA;

function resposta(status: number, corpo: Record<string, unknown>): Response {
  return new Response(JSON.stringify(corpo), { status, headers: { "Content-Type": "application/json" } });
}

// compara os segredos sem revelar diferenças pelo tempo de resposta
function iguais(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return resposta(405, { erro: "método não permitido" });

  // 1) só o webhook do teu Supabase (que conhece o segredo) pode disparar emails
  const segredo = Deno.env.get("WEBHOOK_SECRET") ?? "";
  if (!iguais(req.headers.get("x-webhook-secret") ?? "", segredo)) {
    return resposta(401, { erro: "não autorizado" });
  }

  // 2) ler o que o webhook enviou
  let payload: { type?: string; table?: string; record?: Record<string, unknown> };
  try { payload = await req.json(); } catch { return resposta(400, { erro: "JSON inválido" }); }
  if (payload.type !== "INSERT" || payload.table !== "mensagens_contacto" || !payload.record) {
    return resposta(200, { ignorado: true });
  }

  const r = payload.record;
  const dados: Mensagem = {
    nome: String(r.nome ?? "").slice(0, 100),
    email: String(r.email ?? "").slice(0, 254),
    assunto: r.assunto ? String(r.assunto).slice(0, 150) : undefined,
    mensagem: String(r.mensagem ?? "").slice(0, 5000),
    data: r.created_at ? new Date(String(r.created_at)) : new Date(),
  };
  if (!dados.nome || !dados.email || !dados.mensagem) return resposta(400, { erro: "mensagem incompleta" });

  const chave = Deno.env.get("BREVO_API_KEY");
  if (!chave) return resposta(500, { erro: "falta o segredo BREVO_API_KEY" });

  // 3) enviar pelo Brevo com o teu template
  const res = await fetch(`${BREVO}/smtp/email`, {
    method: "POST",
    headers: { "api-key": chave, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      sender: { name: "Portfólio Diogo Ferreira", email: REMETENTE },
      to: [{ email: PARA, name: "Diogo Ferreira" }],
      replyTo: { email: dados.email, name: dados.nome },
      subject: criarAssunto(dados),
      htmlContent: criarEmailHtml(dados),
      textContent: criarEmailTexto(dados),
      tags: ["portfolio-contacto"],
    }),
  });

  if (!res.ok) {
    const detalhe = await res.text().catch(() => "");
    console.error("Brevo recusou o envio:", res.status, detalhe);
    return resposta(502, { erro: "o Brevo recusou o envio", status: res.status });
  }
  const { messageId } = await res.json().catch(() => ({ messageId: null }));

  return resposta(200, { enviado: true, messageId });
});
