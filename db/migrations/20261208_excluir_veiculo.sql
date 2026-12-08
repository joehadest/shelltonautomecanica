begin;

-- Guarda os caminhos até o Storage confirmar que os arquivos foram removidos.
create table if not exists public.oficina_arquivos_pendentes_exclusao (
  caminho text primary key,
  veiculo_id uuid not null
);
alter table public.oficina_arquivos_pendentes_exclusao enable row level security;
revoke all on public.oficina_arquivos_pendentes_exclusao from public, anon, authenticated;

create or replace function public.oficina_excluir_veiculo(
  p_id uuid,
  p_atualizado_em timestamptz
) returns boolean
language plpgsql security definer set search_path = '' as $$
declare versao timestamptz;
begin
  perform public.oficina_exigir_admin();
  select updated_at into versao from public.oficina_veiculos
    where id = p_id for update;
  if not found then return false; end if;
  if versao is distinct from p_atualizado_em then
    raise exception 'O cadastro mudou. Reabra o veículo e confira antes de excluir.';
  end if;

  insert into public.oficina_arquivos_pendentes_exclusao (caminho, veiculo_id)
    select name, p_id from storage.objects
    where bucket_id = 'oficina-anexos' and name like p_id::text || '/%'
    on conflict (caminho) do nothing;

  delete from public.oficina_anexos where veiculo_id = p_id;
  delete from public.oficina_lembretes where veiculo_id = p_id;
  delete from public.oficina_os_itens
    where os_id in (select id from public.oficina_os where veiculo_id = p_id);
  delete from public.oficina_os where veiculo_id = p_id;
  delete from public.oficina_placas where veiculo_id = p_id;
  delete from public.oficina_veiculos where id = p_id;
  return true;
end $$;

create or replace function public.oficina_listar_arquivos_excluidos(p_veiculo_id uuid default null)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.oficina_exigir_admin();
  return (select coalesce(jsonb_agg(caminho order by caminho), '[]')
    from public.oficina_arquivos_pendentes_exclusao
    where p_veiculo_id is null or veiculo_id = p_veiculo_id);
end $$;

create or replace function public.oficina_concluir_exclusao_arquivos(p_caminhos text[])
returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  perform public.oficina_exigir_admin();
  delete from public.oficina_arquivos_pendentes_exclusao p
    where p.caminho = any(p_caminhos) and not exists (
      select 1 from storage.objects o where o.bucket_id = 'oficina-anexos' and o.name = p.caminho
    );
  return not exists (select 1 from public.oficina_arquivos_pendentes_exclusao
    where caminho = any(p_caminhos));
end $$;

revoke all on function public.oficina_excluir_veiculo(uuid, timestamptz),
  public.oficina_listar_arquivos_excluidos(uuid), public.oficina_concluir_exclusao_arquivos(text[])
  from public, anon;
grant execute on function public.oficina_excluir_veiculo(uuid, timestamptz),
  public.oficina_listar_arquivos_excluidos(uuid), public.oficina_concluir_exclusao_arquivos(text[])
  to authenticated;

commit;
