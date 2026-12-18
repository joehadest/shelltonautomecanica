-- Gestão de lembretes de troca de óleo e revisões na recepção.
-- Permite editar prazo/km/serviço, reabrir ou excluir lembretes mantendo o RLS e auditoria.
begin;

create or replace function public.oficina_atualizar_lembrete(p_dados jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  codigo uuid := (p_dados->>'id')::uuid;
  veiculo uuid := (p_dados->>'veiculo_id')::uuid;
  novo_tipo text := trim(coalesce(p_dados->>'tipo', ''));
  nova_data date := nullif(p_dados->>'data_prevista', '')::date;
  novo_km integer := nullif(p_dados->>'km_previsto', '')::integer;
  lembrete public.oficina_lembretes;
begin
  perform public.oficina_exigir_admin();
  perform 1 from public.oficina_veiculos where id = veiculo for update;
  select * into lembrete from public.oficina_lembretes
    where id = codigo and veiculo_id = veiculo for update;
  if not found then
    raise exception 'Lembrete não encontrado.';
  end if;
  if length(novo_tipo) not between 1 and 200 then
    raise exception 'Informe o serviço do lembrete.';
  end if;
  if nova_data is null and novo_km is null then
    raise exception 'Informe a data prevista ou o km previsto.';
  end if;
  if novo_km is not null and novo_km < 0 then
    raise exception 'Informe uma quilometragem prevista válida.';
  end if;

  update public.oficina_lembretes
    set tipo = novo_tipo,
        data_prevista = nova_data,
        km_previsto = novo_km,
        enviado = case
          when (p_dados ? 'enviado') and coalesce((p_dados->>'enviado')::boolean, false) = false then false
          else enviado
        end,
        enviado_em = case
          when (p_dados ? 'enviado') and coalesce((p_dados->>'enviado')::boolean, false) = false then null
          else enviado_em
        end
    where id = codigo;
end $$;

create or replace function public.oficina_excluir_lembrete(p_veiculo_id uuid, p_id uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  perform public.oficina_exigir_admin();
  perform 1 from public.oficina_veiculos where id = p_veiculo_id for update;
  delete from public.oficina_lembretes
    where id = p_id and veiculo_id = p_veiculo_id;
  return found;
end $$;

revoke all on function
  public.oficina_atualizar_lembrete(jsonb),
  public.oficina_excluir_lembrete(uuid, uuid)
from public, anon, authenticated;

grant execute on function
  public.oficina_atualizar_lembrete(jsonb),
  public.oficina_excluir_lembrete(uuid, uuid)
to authenticated;

commit;
