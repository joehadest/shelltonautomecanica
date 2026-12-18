-- Programação Semanal da Oficina (caderno digital do mecânico).
-- Execute no SQL Editor do projeto Supabase.
-- Mantém acesso exclusivo para operadores autenticados via RLS.
begin;

create table if not exists public.oficina_programacao (
  id uuid primary key default gen_random_uuid(),
  data_prevista date not null,
  turno text not null default 'dia_todo'
    check (turno in ('manha', 'tarde', 'dia_todo', 'horario')),
  horario text
    check (horario is null or horario ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  veiculo text not null
    check (length(trim(veiculo)) between 1 and 160),
  placa text
    check (placa is null or length(trim(placa)) <= 10),
  cliente_nome text not null
    check (length(trim(cliente_nome)) between 1 and 160),
  telefone text
    check (telefone is null or length(trim(telefone)) <= 25),
  servico text not null
    check (length(trim(servico)) between 1 and 2000),
  status text not null default 'agendado'
    check (status in ('agendado', 'confirmado', 'na_oficina', 'concluido', 'cancelado')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists oficina_programacao_data_status_idx
  on public.oficina_programacao (data_prevista, status, created_at);

create or replace function public.oficina_programacao_atualizar_timestamp()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := clock_timestamp();
  return new;
end;
$$;

drop trigger if exists atualizar_timestamp_programacao on public.oficina_programacao;
create trigger atualizar_timestamp_programacao
  before update on public.oficina_programacao
  for each row execute function public.oficina_programacao_atualizar_timestamp();

revoke all on function public.oficina_programacao_atualizar_timestamp()
  from public, anon, authenticated;

-- Garante a tabela de operadores e a função de acesso caso esta migration
-- seja aplicada antes do módulo de recepção.
do $$
begin
  if to_regclass('public.oficina_operadores') is null then
    create table public.oficina_operadores (
      usuario_id uuid primary key references auth.users(id) on delete cascade
    );
    insert into public.oficina_operadores(usuario_id)
      select id from auth.users;
  end if;
end $$;

alter table public.oficina_operadores enable row level security;
revoke all on public.oficina_operadores from public, anon, authenticated;

create or replace function public.oficina_tem_acesso()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.oficina_operadores
    where usuario_id = (select auth.uid())
  );
$$;

revoke all on function public.oficina_tem_acesso() from public, anon;
grant execute on function public.oficina_tem_acesso() to authenticated;

alter table public.oficina_programacao enable row level security;
revoke all on public.oficina_programacao from public, anon, authenticated;
grant select, insert, update, delete on public.oficina_programacao to authenticated;

drop policy if exists programacao_select_admin on public.oficina_programacao;
create policy programacao_select_admin on public.oficina_programacao
  for select to authenticated
  using ((select public.oficina_tem_acesso()));

drop policy if exists programacao_insert_admin on public.oficina_programacao;
create policy programacao_insert_admin on public.oficina_programacao
  for insert to authenticated
  with check ((select public.oficina_tem_acesso()));

drop policy if exists programacao_update_admin on public.oficina_programacao;
create policy programacao_update_admin on public.oficina_programacao
  for update to authenticated
  using ((select public.oficina_tem_acesso()))
  with check ((select public.oficina_tem_acesso()));

drop policy if exists programacao_delete_admin on public.oficina_programacao;
create policy programacao_delete_admin on public.oficina_programacao
  for delete to authenticated
  using ((select public.oficina_tem_acesso()));

-- Habilita Supabase Realtime para refletir atualizações entre celular e computador.
do $$
begin
  if exists (
    select 1 from pg_publication where pubname = 'supabase_realtime'
  ) and not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'oficina_programacao'
  ) then
    execute 'alter publication supabase_realtime add table public.oficina_programacao';
  end if;
end $$;

commit;
