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
