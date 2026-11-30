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
