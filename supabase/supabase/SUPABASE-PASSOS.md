# Supabase — o que fazer (por esta ordem)

## 1. Região
Project Settings → General: confirma que é **Frankfurt (eu-central-1)**,
como diz a política de privacidade. Se for outra, a política tem de ser corrigida.

## 2. Base de dados (uma só vez)
SQL Editor → New query → cola **todo** o `supabase-tudo.sql` → **Run**.
Faz a tabela, as regras (o site só pode enviar), a proteção anti-spam
e a limpeza automática das mensagens com mais de 12 meses.
Pode ser corrido outra vez sem estragar nada.

## 3. Verificar
SQL Editor → New query → cola o `supabase-verificar.sql` → **Run**.
Têm de aparecer 5 linhas com **OK**.

## 4. Brevo (email quando chega uma mensagem)
1. Conta grátis em brevo.com.
2. Settings → Senders → adicionar `diogoferreira.devs@gmail.com` → confirmar o código no Gmail.
3. Settings → SMTP & API → API Keys → criar chave (`xkeysib-...`) e copiar (só aparece uma vez).

## 5. Função `notificar-mensagem`
1. Edge Functions → abrir (ou criar com este nome) → colar o `functions/notificar-mensagem/index.ts` → **Deploy**.
2. Desligar **Enforce JWT Verification**.
3. Edge Functions → **Secrets**:
   - `BREVO_API_KEY` = chave do Brevo
   - `WEBHOOK_SECRET` = palavra-passe longa inventada por ti
   - apagar `RESEND_API_KEY` e `BREVO_LISTA_ID`, se existirem

## 6. Webhook
Database → Webhooks → criar (ou editar):
- tabela `mensagens_contacto`, evento **Insert**
- tipo Supabase Edge Functions → `notificar-mensagem`, POST
- header `x-webhook-secret` = **o mesmo valor** do `WEBHOOK_SECRET`

## 7. Testar
Envia uma mensagem pelo site → aparece em Table Editor → chega ao Gmail (vê o Spam da 1.ª vez).
Se não chegar: Edge Functions → `notificar-mensagem` → **Logs**
- `401` → o header do webhook não é igual ao segredo
- `Brevo recusou… 400` → remetente ainda não confirmado
- `Brevo recusou… 401` → chave do Brevo errada

## Nunca
- Pôr a chave `service_role` / `sb_secret_...` ou a chave do Brevo em ficheiros do site ou no GitHub
  (no site só vai a `sb_publishable_...`).

## De vez em quando
No Gmail, pesquisar `older_than:1y Nova mensagem` e apagar (prazo de 12 meses da política).
