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
