begin;

alter table public.oficina_os add column if not exists gestao_revisao integer not null default 0;

create or replace function public.oficina_revisar_os() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.gestao_revisao := old.gestao_revisao + 1;
  return new;
end $$;

drop trigger if exists revisar_os on public.oficina_os;
create trigger revisar_os before update on public.oficina_os
for each row execute function public.oficina_revisar_os();

create or replace function public.oficina_editar_entrada(
  p_veiculo uuid, p_os uuid, p_revisao integer,
  p_entrada date, p_saida date, p_km integer, p_observacoes text,
  p_km_confirmado boolean
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  ordem public.oficina_os;
  entrada timestamptz;
  saida timestamptz;
  hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  anterior integer;
  diferenca boolean;
begin
  perform public.oficina_exigir_admin();
  perform 1 from public.oficina_veiculos where id = p_veiculo for update;
  select * into ordem from public.oficina_os where id = p_os and veiculo_id = p_veiculo for update;
  if not found then raise exception 'Entrada não encontrada.'; end if;
  if ordem.gestao_revisao is distinct from p_revisao then
    raise exception 'Esta entrada mudou. Reabra o histórico e confira os dados.';
  end if;

  if p_entrada is null or p_entrada > hoje then
    raise exception 'Informe uma data de entrada válida.';
  end if;
  if p_saida is not null and (p_saida < p_entrada or p_saida > hoje or ordem.status <> 'entregue') then
    raise exception 'A saída deve estar entre a entrada e hoje e exige uma OS entregue.';
  end if;
  if p_entrada > (ordem.concluida_em at time zone 'America/Sao_Paulo')::date then
    raise exception 'A entrada não pode ser posterior à conclusão do serviço.';
  end if;
  if ordem.garantia_origem is not null and p_entrada is distinct from (ordem.data at time zone 'America/Sao_Paulo')::date then
    raise exception 'A data de um retorno em garantia está vinculada à OS original.';
  end if;
  if p_km < 0 then raise exception 'Informe uma quilometragem válida.'; end if;
  if length(p_observacoes) > 5000 then raise exception 'Use até 5.000 caracteres nas observações.'; end if;

  entrada := case when p_entrada = (ordem.data at time zone 'America/Sao_Paulo')::date then ordem.data
    else (p_entrada + time '12:00') at time zone 'America/Sao_Paulo' end;
  saida := case when p_saida = (ordem.saida_em at time zone 'America/Sao_Paulo')::date then ordem.saida_em
    else (p_saida + time '12:00') at time zone 'America/Sao_Paulo' end;
  diferenca := ordem.km_confirmado;
  if ordem.km is distinct from p_km or ordem.data is distinct from entrada then
    select max(km) into anterior from public.oficina_os
      where id <> p_os and veiculo_id = p_veiculo
        and (data,created_at,id) < (entrada,ordem.created_at,p_os);
    diferenca := coalesce(p_km < anterior, false);
    if diferenca and not coalesce(p_km_confirmado, false) then
      raise exception 'O km é menor que o de uma visita anterior. Confira e confirme a quilometragem.';
    end if;
  end if;
  update public.oficina_os set data = entrada, saida_em = saida,
    km = p_km, km_confirmado = diferenca, observacoes = nullif(trim(p_observacoes), '')
    where id = p_os;
end $$;

create or replace function public.oficina_excluir_entrada(p_veiculo uuid, p_os uuid, p_revisao integer)
returns boolean
language plpgsql security definer set search_path = '' as $$
declare revisao integer;
begin
  perform public.oficina_exigir_admin();
  perform 1 from public.oficina_veiculos where id = p_veiculo for update;
  select gestao_revisao into revisao from public.oficina_os
    where id = p_os and veiculo_id = p_veiculo for update;
  if not found then return false; end if;
  if revisao is distinct from p_revisao then
    raise exception 'Esta entrada mudou. Reabra o histórico e confira antes de excluir.';
  end if;

  update public.oficina_anexos set os_id = null where os_id = p_os;
  delete from public.oficina_lembretes where os_id = p_os;
  delete from public.oficina_os_itens where os_id = p_os;
  delete from public.oficina_os where id = p_os;
  return true;
end $$;

revoke all on function public.oficina_revisar_os(),
  public.oficina_editar_entrada(uuid,uuid,integer,date,date,integer,text,boolean),
  public.oficina_excluir_entrada(uuid,uuid,integer) from public, anon, authenticated;
grant execute on function public.oficina_editar_entrada(uuid,uuid,integer,date,date,integer,text,boolean),
  public.oficina_excluir_entrada(uuid,uuid,integer) to authenticated;

commit;
