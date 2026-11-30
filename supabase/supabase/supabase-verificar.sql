-- Confirma que o Supabase ficou bem configurado.
-- SQL Editor > New query > cola > Run. Aparece uma tabela com cada verificação e "OK" ou "FALTA".
select 'Proteção RLS ligada' as verificacao,
       case when (select relrowsecurity from pg_class where oid = 'public.mensagens_contacto'::regclass) then 'OK' else 'FALTA' end as estado
union all
select 'Só existe a regra de enviar (INSERT)',
       case when (select count(*) from pg_policies where schemaname = 'public' and tablename = 'mensagens_contacto' and cmd <> 'INSERT') = 0
             and (select count(*) from pg_policies where schemaname = 'public' and tablename = 'mensagens_contacto' and cmd = 'INSERT') >= 1
            then 'OK' else 'FALTA' end
union all
select 'O site não consegue ler, alterar nem apagar mensagens',
       case when (select count(*) from information_schema.role_table_grants
                   where table_schema = 'public' and table_name = 'mensagens_contacto'
                     and grantee in ('anon', 'authenticated')
                     and privilege_type in ('SELECT', 'UPDATE', 'DELETE', 'TRUNCATE')) = 0
            then 'OK' else 'FALTA' end
union all
select 'Proteção anti-spam (trigger) ativa',
       case when exists (select 1 from pg_trigger where tgname = 'mensagens_contacto_proteger' and not tgisinternal) then 'OK' else 'FALTA' end
union all
select 'Limpeza automática dos 12 meses agendada',
       case when exists (select 1 from pg_extension where extname = 'pg_cron')
             and (select count(*) from cron.job where jobname = 'apagar-mensagens-antigas' and active) = 1
            then 'OK' else 'FALTA' end;
