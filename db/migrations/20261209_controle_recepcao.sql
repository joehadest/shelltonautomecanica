begin;

create or replace function public.oficina_cliente(p_nome text, p_telefone text, p_consentimento boolean)
returns uuid language plpgsql security definer set search_path = public as $$
declare cliente uuid; encontrados integer; telefone_limpo text;
begin
  perform oficina_exigir_admin();
  telefone_limpo := nullif(regexp_replace(coalesce(p_telefone,''), '[^0-9]', '', 'g'), '');
  if telefone_limpo is not null and telefone_limpo !~ '^[0-9]{10,11}$' then raise exception 'Confira o telefone com DDD.'; end if;
  if telefone_limpo is not null then
    perform pg_advisory_xact_lock(hashtextextended(telefone_limpo, 0));
    select count(*) into encontrados from oficina_clientes where telefone=telefone_limpo and anonimizado_em is null;
    if encontrados > 1 then raise exception 'Há mais de um cliente com este telefone. Informe o nome para identificar o cadastro.'; end if;
    select id into cliente from oficina_clientes where telefone=telefone_limpo and anonimizado_em is null limit 1 for update;
  end if;
  if cliente is null then
    insert into oficina_clientes(nome,telefone,consentimento_whatsapp,consentimento_em)
    values(nullif(trim(p_nome),''),telefone_limpo,coalesce(p_consentimento,false),
      case when p_consentimento and telefone_limpo is not null then now() end) returning id into cliente;
  else
    update oficina_clientes set nome=coalesce(nullif(trim(p_nome),''),nome),
      consentimento_whatsapp=coalesce(p_consentimento,false),
      consentimento_em=case when p_consentimento and telefone_limpo is not null then coalesce(consentimento_em,now()) end,
      updated_at=clock_timestamp() where id=cliente;
  end if;
  return cliente;
end $$;

create or replace function public.oficina_salvar_veiculo(p_dados jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare veiculo oficina_veiculos; cliente uuid; pessoa oficina_clientes; nova_placa text; novo_chassi text; codigo uuid; telefone_limpo text;
begin
  perform oficina_exigir_admin();
  nova_placa := regexp_replace(upper(coalesce(p_dados->>'placa','')), '[^A-Z0-9]', '', 'g');
  novo_chassi := nullif(upper(trim(p_dados->>'chassi')), '');
  if nova_placa !~ '^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$' then raise exception 'Informe uma placa brasileira válida.'; end if;
  if nullif(trim(p_dados->>'modelo'),'') is null then raise exception 'Informe o modelo.'; end if;
  if p_dados->>'id' is not null then
    select * into veiculo from oficina_veiculos where id=(p_dados->>'id')::uuid for update;
    if not found then raise exception 'Veículo não encontrado.'; end if;
    if veiculo.updated_at is distinct from (p_dados->>'updated_at')::timestamptz then raise exception 'O cadastro foi alterado. Recarregue antes de salvar.'; end if;
  end if;
  telefone_limpo := nullif(regexp_replace(coalesce(p_dados->>'telefone',''),'[^0-9]','','g'),'');
  if telefone_limpo is not null and telefone_limpo !~ '^[0-9]{10,11}$' then raise exception 'Confira o telefone com DDD.'; end if;
  if veiculo.cliente_atual_id is not null and not coalesce((p_dados->>'trocar_proprietario')::boolean,false) then
    select * into pessoa from oficina_clientes where id=veiculo.cliente_atual_id for update;
    if pessoa.anonimizado_em is not null then raise exception 'Informe o cliente do novo atendimento.'; end if;
    if pessoa.updated_at is distinct from (p_dados->>'cliente_updated_at')::timestamptz then raise exception 'O contato do cliente foi alterado. Recarregue o cadastro antes de salvar.'; end if;
    update oficina_clientes set nome=nullif(trim(p_dados->>'nome'),''),telefone=telefone_limpo,
      consentimento_whatsapp=coalesce((p_dados->>'consentimento_whatsapp')::boolean,false),
      consentimento_em=case when (p_dados->>'consentimento_whatsapp')::boolean and telefone_limpo is not null then coalesce(consentimento_em,now()) end,
      updated_at=clock_timestamp() where id=pessoa.id;
    cliente:=pessoa.id;
  else
    cliente:=oficina_cliente(p_dados->>'nome',telefone_limpo,
      coalesce((p_dados->>'consentimento_whatsapp')::boolean,false) and telefone_limpo is not null);
  end if;
  if veiculo.id is null then
    insert into oficina_veiculos(placa,chassi,modelo,marca,ano,cor,cliente_atual_id)
    values(nova_placa,novo_chassi,trim(p_dados->>'modelo'),nullif(trim(p_dados->>'marca'),''),nullif(p_dados->>'ano','')::integer,
      nullif(trim(p_dados->>'cor'),''),cliente) returning id into codigo;
  else
    if veiculo.placa<>nova_placa then
      insert into oficina_placas(veiculo_id,placa) values(veiculo.id,veiculo.placa) on conflict do nothing;
      delete from oficina_placas where veiculo_id=veiculo.id and placa=nova_placa;
    end if;
    update oficina_veiculos set placa=nova_placa,chassi=novo_chassi,modelo=trim(p_dados->>'modelo'),
      marca=nullif(trim(p_dados->>'marca'),''),ano=nullif(p_dados->>'ano','')::integer,
      cor=nullif(trim(p_dados->>'cor'),''),cliente_atual_id=cliente,updated_at=clock_timestamp()
      where id=veiculo.id returning id into codigo;
  end if;
  return codigo;
end $$;

revoke all on function public.oficina_cliente(text,text,boolean),public.oficina_salvar_veiculo(jsonb) from public,anon;
grant execute on function public.oficina_cliente(text,text,boolean),public.oficina_salvar_veiculo(jsonb) to authenticated;

alter table public.oficina_os add column if not exists saida_em timestamptz;
-- Preserva a referência exibida no histórico mesmo se o serviço original for excluído.
alter table public.oficina_os add column if not exists garantia_origem jsonb;

create or replace function public.oficina_registrar_saida() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op='UPDATE' and old.status='entregue' and new.status<>'entregue' then
    raise exception 'Esta OS já foi entregue. Registre uma nova entrada.';
  end if;
  if new.status = 'entregue' then
    if tg_op = 'INSERT' then
      new.saida_em := coalesce(new.concluida_em, new.data);
    elsif old.status <> 'entregue' then
      new.saida_em := now();
    end if;
  else
    new.saida_em := null;
  end if;
  return new;
end $$;
drop trigger if exists registrar_saida on public.oficina_os;
create trigger registrar_saida before insert or update of status on public.oficina_os
for each row execute function public.oficina_registrar_saida();

create or replace function public.oficina_retorno_garantia(p_dados jsonb, p_item uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  veiculo uuid := (p_dados->>'veiculo_id')::uuid;
  codigo uuid := (p_dados->>'id')::uuid;
  entrada date := (p_dados->>'data')::timestamptz at time zone 'America/Sao_Paulo';
  anterior public.oficina_os;
  item public.oficina_os_itens;
  inicio date;
  fim date;
begin
  perform public.oficina_exigir_admin();
  perform 1 from public.oficina_veiculos where id=veiculo for update;
  if not found then raise exception 'Veículo não encontrado.'; end if;
  select * into anterior from public.oficina_os where id=codigo;
  if found then
    if anterior.veiculo_id=veiculo and (anterior.garantia_origem->>'item_id')::uuid=p_item then return codigo; end if;
    raise exception 'Identificador de atendimento inválido.';
  end if;
  select * into item from public.oficina_os_itens where id=p_item for share;
  select * into anterior from public.oficina_os where id=item.os_id and veiculo_id=veiculo and status='entregue';
  if not found or anterior.concluida_em is null or item.garantia_dias <= 0 then
    raise exception 'Selecione um item com garantia de uma visita entregue deste veículo.';
  end if;
  inicio := (anterior.concluida_em at time zone 'America/Sao_Paulo')::date;
  fim := inicio + item.garantia_dias;
  if entrada is null or entrada not between inicio and fim
     or entrada > (now() at time zone 'America/Sao_Paulo')::date
     or entrada < (anterior.saida_em at time zone 'America/Sao_Paulo')::date then
    raise exception 'Confira a data do retorno e o prazo da garantia original.';
  end if;
  perform public.oficina_criar_os(p_dados);
  update public.oficina_os set garantia_origem=jsonb_build_object(
    'os_id',anterior.id,'item_id',item.id,'descricao',item.descricao,'validade',fim
  ) where id=codigo;
  return codigo;
end $$;

create or replace function public.oficina_adicionar_itens(p_veiculo uuid, p_os uuid, p_itens jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare ordem public.oficina_os; item jsonb; dono uuid;
begin
  perform public.oficina_exigir_admin();
  select * into ordem from public.oficina_os where id=p_os and veiculo_id=p_veiculo for update;
  if not found then raise exception 'Atendimento não encontrado.'; end if;
  if jsonb_typeof(p_itens) is distinct from 'array' or jsonb_array_length(p_itens) not between 1 and 100 then
    raise exception 'Informe de 1 a 100 itens.';
  end if;
  for item in select value from jsonb_array_elements(p_itens) loop
    select os_id into dono from public.oficina_os_itens where id=(item->>'id')::uuid;
    if found then
      if dono<>p_os then raise exception 'Identificador de item inválido.'; end if;
      continue;
    end if;
    if ordem.status='entregue' then raise exception 'Esta OS já foi entregue.'; end if;
    insert into public.oficina_os_itens(id,os_id,tipo,descricao,valor,garantia_dias)
      values((item->>'id')::uuid,p_os,item->>'tipo',trim(item->>'descricao'),
        (item->>'valor')::numeric,coalesce((item->>'garantia_dias')::integer,0));
  end loop;
  update public.oficina_os set valor=(select sum(valor) from public.oficina_os_itens where os_id=p_os) where id=p_os;
end $$;
revoke all on function public.oficina_adicionar_itens(uuid,uuid,jsonb) from public, anon;
grant execute on function public.oficina_adicionar_itens(uuid,uuid,jsonb) to authenticated;

create or replace function public.oficina_listar_veiculos(p_filtro text, p_inicio integer)
returns jsonb language plpgsql stable set search_path = public as $$
begin
  perform oficina_exigir_admin();
  if p_filtro is null or p_filtro not in ('todos','oficina','entregues','retornos','garantia') or p_inicio < 0 or p_inicio is null then
    raise exception 'Filtro ou página inválida.';
  end if;
  return coalesce((select jsonb_agg(to_jsonb(r) order by r.aberto desc, r.movimento desc, r.id) from (
    select v.id, v.placa, v.modelo, c.nome as cliente, o.status, o.data, o.saida_em,
      coalesce(o.status <> 'entregue',false) as aberto,
      coalesce(o.saida_em,o.data,v.created_at) as movimento,
      o.garantia_origem->>'descricao' as retorno_garantia,
      (select string_agg(i.descricao, ' · ' order by i.id) from oficina_os_itens i where i.os_id=o.id) as servicos,
      visitas.quantidade, g.validade
    from oficina_veiculos v left join oficina_clientes c on c.id=v.cliente_atual_id
    left join lateral (select h.* from oficina_os h where h.veiculo_id=v.id
      order by (h.status <> 'entregue') desc, h.data desc, h.created_at desc, h.id limit 1) o on true
    cross join lateral (select count(*) as quantidade from oficina_os h where h.veiculo_id=v.id) visitas
    cross join lateral (select max((h.concluida_em at time zone 'America/Sao_Paulo')::date + i.garantia_dias) as validade
      from oficina_os h join oficina_os_itens i on i.os_id=h.id
      where h.veiculo_id=v.id and h.status in ('pronto','entregue') and i.garantia_dias > 0) g
    where p_filtro='todos' or (p_filtro='oficina' and o.status <> 'entregue')
      or (p_filtro='entregues' and o.status='entregue') or (p_filtro='retornos' and visitas.quantidade > 1)
      or (p_filtro='garantia' and g.validade >= (now() at time zone 'America/Sao_Paulo')::date)
    order by aberto desc, movimento desc, v.id limit 21 offset p_inicio
  ) r),'[]'::jsonb);
end $$;

revoke all on function public.oficina_retorno_garantia(jsonb,uuid), public.oficina_listar_veiculos(text,integer) from public, anon;
grant execute on function public.oficina_retorno_garantia(jsonb,uuid), public.oficina_listar_veiculos(text,integer) to authenticated;
commit;
