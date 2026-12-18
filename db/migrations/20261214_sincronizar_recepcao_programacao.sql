-- Sincronização bidirecional entre Recepção (oficina_veiculos / oficina_os)
-- e Programação Semanal (oficina_programacao).
-- Execute no SQL Editor do projeto Supabase após as migrations de recepção e programação.
begin;

-- 1. Colunas de vínculo opcional com a Recepção (on delete set null preserva o histórico semanal).
do $$
begin
  if to_regclass('public.oficina_programacao') is null then
    raise exception 'Execute db/migrations/20261213_programacao_semanal.sql antes desta migration.';
  end if;

  if to_regclass('public.oficina_veiculos') is not null then
    if not exists (
      select 1
      from information_schema.columns
      where table_schema = 'public'
        and table_name = 'oficina_programacao'
        and column_name = 'veiculo_id'
    ) then
      alter table public.oficina_programacao
        add column veiculo_id uuid references public.oficina_veiculos(id) on delete set null;
    end if;
  else
    alter table public.oficina_programacao
      add column if not exists veiculo_id uuid;
  end if;

  if to_regclass('public.oficina_os') is not null then
    if not exists (
      select 1
      from information_schema.columns
      where table_schema = 'public'
        and table_name = 'oficina_programacao'
        and column_name = 'os_id'
    ) then
      alter table public.oficina_programacao
        add column os_id uuid references public.oficina_os(id) on delete set null;
    end if;
  else
    alter table public.oficina_programacao
      add column if not exists os_id uuid;
  end if;
end $$;

-- 2. Índices explícitos para FKs e unicidade 1:1 entre uma OS e um card da programação.
create index if not exists oficina_programacao_veiculo_idx
  on public.oficina_programacao (veiculo_id)
  where veiculo_id is not null;

create unique index if not exists oficina_programacao_os_uniq
  on public.oficina_programacao (os_id)
  where os_id is not null;

-- 3. Gatilho na OS da Recepção: ao concluir/entregar ou atualizar status na Recepção,
-- reflete automaticamente no card vinculado da Programação Semanal.
create or replace function public.oficina_os_sincronizar_programacao()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if to_regclass('public.oficina_programacao') is null then
    return new;
  end if;

  if new.status = 'entregue' then
    update public.oficina_programacao
       set status = 'concluido'
     where os_id = new.id
       and status not in ('concluido', 'cancelado');
  elsif new.status in ('na_oficina', 'em_servico', 'aguardando_peca', 'pronto') then
    update public.oficina_programacao
       set status = 'na_oficina'
     where os_id = new.id
       and status in ('agendado', 'confirmado');
  end if;

  return new;
end;
$$;

revoke all on function public.oficina_os_sincronizar_programacao()
  from public, anon, authenticated;

do $$
begin
  if to_regclass('public.oficina_os') is not null then
    drop trigger if exists sincronizar_os_programacao on public.oficina_os;
    create trigger sincronizar_os_programacao
      after update of status on public.oficina_os
      for each row
      when (old.status is distinct from new.status)
      execute function public.oficina_os_sincronizar_programacao();
  end if;
end $$;

-- 4. Garante Supabase Realtime também em oficina_os para refletir mudanças entre abas/dispositivos.
do $$
begin
  if exists (
    select 1 from pg_publication where pubname = 'supabase_realtime'
  ) and to_regclass('public.oficina_os') is not null
    and not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'oficina_os'
    ) then
    execute 'alter publication supabase_realtime add table public.oficina_os';
  end if;
end $$;

commit;
