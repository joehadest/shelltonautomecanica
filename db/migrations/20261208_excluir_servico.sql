begin;

create or replace function public.oficina_excluir_servico(
  p_veiculo_id uuid,
  p_os_id uuid,
  p_item_id uuid
) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  perform public.oficina_exigir_admin();

  -- Serializa exclusões da mesma OS para manter o total correto.
  perform 1 from public.oficina_os
    where id = p_os_id and veiculo_id = p_veiculo_id for update;
  if not found then return false; end if;

  delete from public.oficina_os_itens
    where id = p_item_id and os_id = p_os_id and tipo = 'servico';
  if not found then return false; end if;

  update public.oficina_os
    set valor = (select coalesce(sum(valor), 0) from public.oficina_os_itens where os_id = p_os_id)
    where id = p_os_id;
  return true;
end $$;

revoke all on function public.oficina_excluir_servico(uuid, uuid, uuid) from public, anon;
grant execute on function public.oficina_excluir_servico(uuid, uuid, uuid) to authenticated;

commit;
