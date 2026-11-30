-- =====================================================================
-- SUPABASE — TUDO NUM SÓ FICHEIRO (portfólio Diogo Ferreira)
-- SQL Editor > New query > cola TUDO > Run.  Pode ser corrido mais do que uma vez.
--   Parte 1: tabela mensagens_contacto + o site só pode ENVIAR (nunca ler)
--   Parte 2: segurança (limpa o texto, bloqueia spam, máx. 5 mensagens/hora por email)
--   Parte 3: apaga sozinho as mensagens com mais de 12 meses (política de privacidade)
-- Depois corre o supabase-verificar.sql para confirmar que ficou tudo certo.
-- =====================================================================

-- ============================ PARTE 1 ================================
-- Referência: SQL da tabela do formulário (mensagens_contacto).
-- Já está criada no projeto Portfolio; só precisas disto para a recriar.

create table if not exists public.mensagens_contacto (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (char_length(nome) between 1 and 100),
  email text not null check (char_length(email) <= 254 and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  assunto text check (assunto is null or char_length(assunto) <= 150),
  mensagem text not null check (char_length(mensagem) between 1 and 5000),
  lida boolean not null default false,          -- marca tu no Table Editor quando leres
  created_at timestamptz not null default now()
);

-- Ativa a segurança por linha (sem isto, a tabela fica aberta)
alter table public.mensagens_contacto enable row level security;

-- O site só pode escrever estas 4 colunas (não pode ler nem mexer em id/lida/created_at)
revoke all on table public.mensagens_contacto from anon, authenticated;
grant insert (nome, email, assunto, mensagem) on table public.mensagens_contacto to anon, authenticated;

-- Visitantes só podem INSERIR. Não há regra de leitura: só tu vês as mensagens no Table Editor.
drop policy if exists "Visitantes podem enviar mensagens" on public.mensagens_contacto;
create policy "Visitantes podem enviar mensagens"
  on public.mensagens_contacto
  for insert
  to anon, authenticated
  with check (true);

create index if not exists mensagens_contacto_created_at_idx
  on public.mensagens_contacto (created_at desc);


-- ============================ PARTE 2 ================================
-- =====================================================================
-- Segurança extra do formulário de contacto (tabela mensagens_contacto)
-- Corre isto no Supabase: SQL Editor > New query > cola tudo > Run.
-- Pode ser corrido mais do que uma vez sem problema.
--
-- O que faz, ANTES de cada mensagem ser guardada:
--   1. limpa o texto (espaços, caracteres invisíveis/de controlo, email em minúsculas)
--   2. recusa spam: mais de 3 links, ou "<" ">" / links no nome ou no assunto
--   3. limita abusos: no máximo 5 mensagens por hora do mesmo email,
--      20 mensagens em 10 minutos e 100 por dia no total
--   4. garante que lida = false e created_at = agora (ninguém as consegue falsificar)
--
-- As mensagens de erro "limite_mensagens" e "mensagem_spam" são lidas pelo site,
-- que mostra um aviso simpático ao visitante.
-- =====================================================================

create or replace function public.mensagens_contacto_proteger()
returns trigger
language plpgsql
security definer          -- precisa de contar mensagens, coisa que o site não pode fazer
set search_path = ''      -- impede truques com outros schemas
as $$
declare
  por_email   int;
  ultimos_10m int;
  ultimas_24h int;
  invisiveis  constant text := '[\u0001-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]';
begin
  -- 1) limpar
  new.nome     := btrim(regexp_replace(new.nome,     invisiveis, '', 'g'));
  new.email    := lower(btrim(regexp_replace(new.email, invisiveis, '', 'g')));
  new.mensagem := btrim(regexp_replace(new.mensagem, invisiveis, '', 'g'));
  if new.assunto is not null then
    new.assunto := nullif(btrim(regexp_replace(new.assunto, invisiveis, '', 'g')), '');
  end if;

  -- 4) campos que só tu controlas
  new.lida       := false;
  new.created_at := now();

  -- 2) spam
  if new.nome ~ '[<>]' or new.nome ~* '(https?://|www\.)' then
    raise exception 'mensagem_spam' using errcode = 'P0001', hint = 'nome inválido';
  end if;
  if new.assunto is not null and (new.assunto ~ '[<>]' or new.assunto ~* '(https?://|www\.)') then
    raise exception 'mensagem_spam' using errcode = 'P0001', hint = 'assunto inválido';
  end if;
  if (select count(*) from regexp_matches(new.mensagem, '(https?://|www\.)', 'gi')) > 3 then
    raise exception 'mensagem_spam' using errcode = 'P0001', hint = 'demasiados links';
  end if;
  if char_length(new.mensagem) < 2 then
    raise exception 'mensagem_spam' using errcode = 'P0001', hint = 'mensagem demasiado curta';
  end if;

  -- 3) limites (o lock evita que vários pedidos ao mesmo tempo passem o limite)
  perform pg_advisory_xact_lock(hashtext('mensagens_contacto'));

  select count(*) into por_email
    from public.mensagens_contacto
   where email = new.email and created_at > now() - interval '1 hour';
  select count(*) into ultimos_10m
    from public.mensagens_contacto
   where created_at > now() - interval '10 minutes';
  select count(*) into ultimas_24h
    from public.mensagens_contacto
   where created_at > now() - interval '24 hours';

  if por_email >= 5 or ultimos_10m >= 20 or ultimas_24h >= 100 then
    raise exception 'limite_mensagens' using errcode = 'P0001', hint = 'tenta mais tarde';
  end if;

  return new;
end;
$$;

-- a função só é usada pelo trigger; ninguém a pode chamar diretamente
revoke all on function public.mensagens_contacto_proteger() from public, anon, authenticated;

drop trigger if exists mensagens_contacto_proteger on public.mensagens_contacto;
create trigger mensagens_contacto_proteger
  before insert on public.mensagens_contacto
  for each row execute function public.mensagens_contacto_proteger();

-- índice para as contagens por email serem rápidas
create index if not exists mensagens_contacto_email_created_idx
  on public.mensagens_contacto (email, created_at desc);

-- reforço: garante outra vez que o site só pode inserir (nunca ler, alterar ou apagar)
revoke select, update, delete, truncate, references, trigger
  on table public.mensagens_contacto from anon, authenticated;


-- ============================ PARTE 3 ================================
-- Apaga sozinho as mensagens do formulário com mais de 12 meses (o prazo escrito na política de privacidade).
-- Supabase → SQL Editor → cola tudo → Run. Basta correr uma vez.

-- 1) liga o agendador de tarefas do Supabase (pg_cron)
create extension if not exists pg_cron;

-- 2) todos os dias às 03:00 (hora UTC) apaga as mensagens antigas
--    (se já existir uma tarefa com este nome, é substituída)
select cron.schedule(
  'apagar-mensagens-antigas',
  '0 3 * * *',
  $$ delete from public.mensagens_contacto where created_at < now() - interval '12 months' $$
);

-- Para ver a tarefa:          select * from cron.job;
-- Para ver se tem corrido:    select * from cron.job_run_details order by start_time desc limit 5;
-- Para a desligar:            select cron.unschedule('apagar-mensagens-antigas');
