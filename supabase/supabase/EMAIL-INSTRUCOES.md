# Receber as mensagens do formulário por email (Brevo)

Como funciona: o site guarda a mensagem na tabela `mensagens_contacto` →
um **Database Webhook** do Supabase chama a Edge Function `notificar-mensagem` →
a função envia-te o email pelo **Brevo**, com o teu template.
O site não muda e a chave do Brevo nunca aparece no site.

Ficheiros desta pasta:
- `functions/notificar-mensagem/index.ts` → a função completa (template + envio pelo Brevo). É este que colas no Supabase.
- `supabase.sql` → cria a tabela `mensagens_contacto` e as regras (RLS).
- `supabase-seguranca.sql` → proteção contra spam (5 mensagens por hora por email, etc.).
- `supabase-limpeza.sql` → apaga sozinho as mensagens com mais de 12 meses (o prazo da política de privacidade).

> Nada aqui tem chaves secretas, por isso pode ficar no GitHub.
> Nunca escrevas a chave do Brevo nem a `service_role` do Supabase em ficheiros do site.

## 1. Brevo
1. Cria conta grátis em brevo.com (300 emails por dia chegam bem).
2. **Remetente:** Settings → Senders, Domains & Dedicated IPs → **Senders** → Add a sender
   com `diogoferreira.devs@gmail.com` e confirma o código que chega ao Gmail.
   Sem remetente verificado o Brevo recusa o envio.
3. **Chave:** Settings → **SMTP & API** → separador API Keys → Generate a new API key → copia a chave `xkeysib-...`
   (só aparece uma vez).

## 2. Edge Function no Supabase
1. Supabase → **Edge Functions** → Deploy a new function → **Via Editor**.
2. Nome: `notificar-mensagem`. Apaga o código de exemplo e cola o `index.ts` inteiro → **Deploy**.
   (Se já tinhas a versão do Resend, abre a função, substitui o código e faz Deploy outra vez.)
3. Nos detalhes da função, desliga **Enforce JWT Verification** (Verify JWT).
   A função tem a sua própria proteção: só aceita pedidos com o segredo do passo 3.

## 3. Segredos
Edge Functions → **Secrets** → adiciona:

| Nome | Valor |
|---|---|
| `BREVO_API_KEY` | a chave `xkeysib-...` do Brevo |
| `WEBHOOK_SECRET` | uma palavra-passe longa inventada por ti (ex.: 40 letras e números) |

Opcionais:

| Nome | Para quê |
|---|---|
| `EMAIL_PARA` | para onde vão os emails (por defeito `diogoferreira.devs@gmail.com`) |
| `BREVO_REMETENTE` | outro remetente verificado no Brevo (por defeito o mesmo Gmail) |

Se já tinhas o `RESEND_API_KEY`, podes apagá-lo. Se criaste um `BREVO_LISTA_ID`, apaga-o também:
guardar quem te escreve numa lista do Brevo precisaria de consentimento, e a função já não o faz.

## 4. Database Webhook
Database → **Webhooks** → Create a new hook (ou edita o que já tens):
- Nome: `email-contacto`
- Tabela: `mensagens_contacto` · Eventos: **Insert**
- Tipo: **Supabase Edge Functions** → função `notificar-mensagem` · Método **POST**
- HTTP Headers → adicionar: `x-webhook-secret` = **o mesmo valor** do `WEBHOOK_SECRET`

## 5. Testar
Envia uma mensagem pelo site. Deve chegar ao Gmail em poucos segundos
(vê também o Spam na primeira vez). O botão "Responder" responde diretamente a quem escreveu.
No Brevo, em **Transactional → Logs** (ou Statistics), vês cada email enviado com a etiqueta `portfolio-contacto`.

Com um Gmail como remetente, o Brevo pode mostrar um endereço de envio dele (…@brevosend.com).
É normal: o email chega na mesma e o "Responder" vai para quem te escreveu.

Se não chegar: Supabase → Edge Functions → `notificar-mensagem` → **Logs**.
- `401 não autorizado` → o header do webhook não é igual ao `WEBHOOK_SECRET`.
- `500 falta o segredo BREVO_API_KEY` → falta o segredo no passo 3.
- `Brevo recusou o envio: 401` → a chave está errada ou foi apagada.
- `Brevo recusou o envio: 400` → o remetente ainda não está verificado (passo 1.2).

## 6. Prazo de 12 meses (privacidade)
SQL Editor → cola o `supabase-limpeza.sql` → **Run** (só uma vez).
A política de privacidade do site diz que as mensagens são apagadas ao fim de 12 meses:
este SQL faz isso sozinho, todos os dias. Apaga também do Gmail os emails de aviso com mais de 12 meses
(no Gmail, pesquisa `older_than:1y Nova mensagem` e apaga os resultados).

## Mais tarde (opcional)
Com um domínio próprio autenticado no Brevo, cria o segredo `BREVO_REMETENTE`
(ex.: `contacto@oteudominio.pt`) para os emails virem do teu domínio.
