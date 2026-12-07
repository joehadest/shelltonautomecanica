-- Recepção da oficina. Execute no SQL Editor do projeto Supabase.
-- Todas as gravações compostas passam por funções transacionais autenticadas.
begin;

create table if not exists public.oficina_clientes (
  id uuid primary key default gen_random_uuid(),
  nome text check (length(nome) <= 200),
  telefone text check (telefone is null or telefone ~ '^[0-9]{10,11}$'),
  consentimento_whatsapp boolean not null default false,
  consentimento_em timestamptz,
  anonimizado_em timestamptz,
  created_at timestamptz not null default now()
);
alter table public.oficina_clientes add column if not exists updated_at timestamptz not null default now();
create index if not exists oficina_clientes_telefone on public.oficina_clientes(telefone);

create table if not exists public.oficina_veiculos (
  id uuid primary key default gen_random_uuid(),
  placa text not null unique check (placa ~ '^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$'),
  chassi text unique check (chassi is null or chassi ~ '^[A-HJ-NPR-Z0-9]{17}$'),
  modelo text not null check (length(trim(modelo)) between 1 and 160),
  marca text check (length(marca) <= 100),
  ano integer check (ano between 1900 and 2200),
  cor text check (length(cor) <= 60),
  cliente_atual_id uuid references public.oficina_clientes(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.oficina_placas (
  id uuid primary key default gen_random_uuid(),
  veiculo_id uuid not null references public.oficina_veiculos(id),
  placa text not null,
  ate timestamptz not null default now(),
  unique(veiculo_id, placa)
);

create table if not exists public.oficina_os (
  id uuid primary key,
  veiculo_id uuid not null references public.oficina_veiculos(id),
  cliente_id uuid references public.oficina_clientes(id),
  data timestamptz not null default now(),
  km integer check (km >= 0),
  km_confirmado boolean not null default false,
  status text not null default 'na_oficina' check (status in ('na_oficina','em_servico','aguardando_peca','pronto','entregue')),
  observacoes text check (length(observacoes) <= 5000),
  valor numeric(12,2) default 0 check (valor >= 0),
  concluida_em timestamptz,
  origem_legado text unique,
  created_at timestamptz not null default now()
);
create unique index if not exists oficina_os_uma_ativa
  on public.oficina_os(veiculo_id) where status <> 'entregue';
create index if not exists oficina_os_historico on public.oficina_os(veiculo_id, data desc);
create table if not exists public.oficina_os_itens (
  id uuid primary key default gen_random_uuid(),
  os_id uuid not null references public.oficina_os(id),
  tipo text not null check (tipo in ('servico','peca')),
  descricao text not null check (length(trim(descricao)) between 1 and 300),
  valor numeric(12,2) not null check (valor >= 0),
  garantia_dias integer not null default 0 check (garantia_dias between 0 and 3650)
);
create index if not exists oficina_os_itens_ordem on public.oficina_os_itens(os_id);
create table if not exists public.oficina_lembretes (
  id uuid primary key default gen_random_uuid(),
  veiculo_id uuid not null references public.oficina_veiculos(id),
  os_id uuid references public.oficina_os(id),
  tipo text not null check (length(trim(tipo)) between 1 and 200),
  data_prevista date,
  km_previsto integer check (km_previsto >= 0),
  enviado boolean not null default false,
  enviado_em timestamptz,
  created_at timestamptz not null default now(),
  check (data_prevista is not null or km_previsto is not null)
);
create table if not exists public.oficina_anexos (
  id uuid primary key,
  veiculo_id uuid not null references public.oficina_veiculos(id),
  cliente_id uuid references public.oficina_clientes(id),
  os_id uuid references public.oficina_os(id),
  tipo text not null check (tipo in ('documento','chassi','entrada')),
  nome text not null check (length(nome) <= 255),
  caminho text not null unique,
  mime text not null check (mime in ('image/jpeg','image/png','image/webp','application/pdf')),
  excluir_em timestamptz,
  created_at timestamptz not null default now()
);

-- As contas já usadas pelo painel são os operadores iniciais.
-- Novos operadores são autorizados pelo responsável do projeto no Supabase.
do $$
begin
  if to_regclass('public.oficina_operadores') is null then
    create table public.oficina_operadores(usuario_id uuid primary key references auth.users(id) on delete cascade);
    insert into public.oficina_operadores(usuario_id) select id from auth.users;
  end if;
end $$;
alter table public.oficina_operadores enable row level security;
revoke all on public.oficina_operadores from public,anon,authenticated;

create or replace function public.oficina_tem_acesso() returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from oficina_operadores where usuario_id=auth.uid());
$$;

-- O painel mantém seus dados disponíveis apenas para operadores autorizados.
do $$
declare tabela text;
begin
  foreach tabela in array array['oficina_clientes','oficina_veiculos','oficina_placas','oficina_os','oficina_os_itens','oficina_lembretes','oficina_anexos'] loop
    execute format('alter table public.%I enable row level security', tabela);
    execute format('revoke all on public.%I from anon, authenticated', tabela);
    execute format('grant select on public.%I to authenticated', tabela);
    execute format('drop policy if exists leitura_admin on public.%I', tabela);
    execute format('create policy leitura_admin on public.%I for select to authenticated using (public.oficina_tem_acesso())', tabela);
  end loop;
end $$;

create or replace function public.oficina_exigir_admin() returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Entre no painel para continuar.' using errcode = '42501'; end if;
  if not oficina_tem_acesso() then raise exception 'Sua conta não tem acesso à recepção. Solicite autorização ao responsável pelo projeto.' using errcode = '42501'; end if;
end $$;

create or replace function public.oficina_cliente(p_nome text, p_telefone text, p_consentimento boolean)
returns uuid language plpgsql security definer set search_path = public as $$
declare cliente uuid; encontrados integer; telefone_limpo text;
begin
  perform oficina_exigir_admin();
  telefone_limpo := regexp_replace(coalesce(p_telefone,''), '[^0-9]', '', 'g');
  if telefone_limpo !~ '^[0-9]{10,11}$' then raise exception 'Informe um telefone com DDD.'; end if;
  perform pg_advisory_xact_lock(hashtextextended(telefone_limpo, 0));
  select count(*), (array_agg(id))[1] into encontrados, cliente from oficina_clientes
    where telefone = telefone_limpo and anonimizado_em is null
    and (nullif(trim(p_nome),'') is null or nome is null or lower(nome) = lower(trim(p_nome)));
  if encontrados > 1 then raise exception 'Há mais de um cliente com este telefone. Informe o nome para identificar o cadastro.'; end if;
  if cliente is null then
    insert into oficina_clientes(nome, telefone, consentimento_whatsapp, consentimento_em)
    values(nullif(trim(p_nome),''), telefone_limpo, coalesce(p_consentimento,false), case when p_consentimento then now() end) returning id into cliente;
  else
    perform 1 from oficina_clientes where id=cliente and telefone=telefone_limpo and anonimizado_em is null for update;
    if not found then raise exception 'O contato mudou durante o atendimento. Confira o telefone e tente novamente.'; end if;
    update oficina_clientes set nome = coalesce(nome, nullif(trim(p_nome),'')),
      consentimento_whatsapp = case when p_consentimento then true else consentimento_whatsapp end,
      consentimento_em = case when p_consentimento then coalesce(consentimento_em,now()) else consentimento_em end,
      updated_at = clock_timestamp()
      where id = cliente and ((nome is null and nullif(trim(p_nome),'') is not null) or (p_consentimento and not consentimento_whatsapp));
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
    select * into veiculo from oficina_veiculos where id = (p_dados->>'id')::uuid for update;
    if not found then raise exception 'Veículo não encontrado.'; end if;
    if veiculo.updated_at is distinct from (p_dados->>'updated_at')::timestamptz then
      raise exception 'O cadastro foi alterado por outro atendimento. Recarregue antes de salvar.';
    end if;
  end if;
  telefone_limpo := regexp_replace(coalesce(p_dados->>'telefone',''),'[^0-9]','','g');
  if telefone_limpo !~ '^[0-9]{10,11}$' then raise exception 'Informe um telefone com DDD.'; end if;
  if veiculo.cliente_atual_id is not null and not coalesce((p_dados->>'trocar_proprietario')::boolean,false) then
    select * into pessoa from oficina_clientes where id=veiculo.cliente_atual_id for update;
    if pessoa.anonimizado_em is not null then raise exception 'Informe o cliente do novo atendimento.'; end if;
    if pessoa.updated_at is distinct from (p_dados->>'cliente_updated_at')::timestamptz then
      raise exception 'O contato do cliente foi alterado. Recarregue o cadastro antes de salvar.';
    end if;
    update oficina_clientes set nome=nullif(trim(p_dados->>'nome'),''), telefone=telefone_limpo,
      consentimento_whatsapp=coalesce((p_dados->>'consentimento_whatsapp')::boolean,false),
      consentimento_em=case when (p_dados->>'consentimento_whatsapp')::boolean then coalesce(consentimento_em,now()) end,
      updated_at=clock_timestamp() where id=pessoa.id;
    cliente:=pessoa.id;
  else
    cliente:=oficina_cliente(p_dados->>'nome',telefone_limpo,coalesce((p_dados->>'consentimento_whatsapp')::boolean,false));
  end if;
  if veiculo.id is null then
    insert into oficina_veiculos(placa,chassi,modelo,marca,ano,cor,cliente_atual_id)
      values(nova_placa,novo_chassi,trim(p_dados->>'modelo'),nullif(trim(p_dados->>'marca'),''),
        nullif(p_dados->>'ano','')::integer,nullif(trim(p_dados->>'cor'),''),cliente) returning id into codigo;
  else
    if nova_placa <> veiculo.placa then
      insert into oficina_placas(veiculo_id,placa) values(veiculo.id,veiculo.placa)
        on conflict(veiculo_id,placa) do update set ate = now();
    end if;
    update oficina_veiculos set placa=nova_placa, chassi=novo_chassi, modelo=trim(p_dados->>'modelo'),
      marca=nullif(trim(p_dados->>'marca'),''), ano=nullif(p_dados->>'ano','')::integer,
      cor=nullif(trim(p_dados->>'cor'),''), cliente_atual_id=cliente, updated_at=clock_timestamp()
      where id=veiculo.id returning id into codigo;
  end if;
  return codigo;
end $$;

create or replace function public.oficina_buscar(p_termo text, p_modo text default 'placa')
returns jsonb language plpgsql set search_path = public as $$
declare termo text; digitos text; resultado jsonb;
begin
  perform oficina_exigir_admin();
  termo := regexp_replace(upper(coalesce(p_termo,'')), '[^A-Z0-9]', '', 'g');
  digitos := regexp_replace(coalesce(p_termo,''), '[^0-9]', '', 'g');
  if length(trim(coalesce(p_termo,''))) < 3 then return '[]'::jsonb; end if;
  select coalesce(jsonb_agg(to_jsonb(encontrado)), '[]'::jsonb) into resultado from (
    select v.*, to_jsonb(c) cliente,
      (select to_jsonb(o)||jsonb_build_object('itens',coalesce((select jsonb_agg(i) from oficina_os_itens i where i.os_id=o.id),'[]'))
        from oficina_os o where o.veiculo_id=v.id order by o.data desc,o.created_at desc limit 1) ultima_visita,
      case when v.placa=termo then 'exata'
        when exists(select 1 from oficina_placas p where p.veiculo_id=v.id and p.placa=termo) then 'anterior' else 'parecida' end correspondencia
    from oficina_veiculos v left join oficina_clientes c on c.id=v.cliente_atual_id
    where case when p_modo='placa' then
      v.placa=termo or exists(select 1 from oficina_placas p where p.veiculo_id=v.id and p.placa=termo)
      or (length(termo)=7 and (select count(*) from generate_series(1,7) n where substr(v.placa,n,1)<>substr(termo,n,1))=1)
    else
      (length(digitos)>=3 and c.telefone like '%'||digitos||'%')
      or (c.anonimizado_em is null and translate(lower(c.nome),'áàâãäéèêëíìîïóòôõöúùûüç','aaaaaeeeeiiiiooooouuuuc')
        like '%'||replace(replace(translate(lower(trim(p_termo)),'áàâãäéèêëíìîïóòôõöúùûüç','aaaaaeeeeiiiiooooouuuuc'),'%','\%'),'_','\_')||'%')
    end
    order by (v.placa=termo) desc, v.updated_at desc limit 30
  ) encontrado;
  return resultado;
end $$;

create or replace function public.oficina_detalhe(p_id uuid) returns jsonb
language plpgsql set search_path = public as $$
declare resultado jsonb;
begin
  perform oficina_exigir_admin();
  select to_jsonb(v)||jsonb_build_object(
    'cliente',(select to_jsonb(c) from oficina_clientes c where c.id=v.cliente_atual_id),
    'visitas',coalesce((select jsonb_agg(to_jsonb(h) order by h.data desc,h.created_at desc) from (
      select o.*, (select to_jsonb(c) from oficina_clientes c where c.id=o.cliente_id) cliente,
        coalesce((select jsonb_agg(i order by i.id) from oficina_os_itens i where i.os_id=o.id),'[]') itens
      from oficina_os o where o.veiculo_id=v.id) h),'[]'),
    'placas',coalesce((select jsonb_agg(p order by p.ate desc) from oficina_placas p where p.veiculo_id=v.id),'[]'),
    'lembretes',coalesce((select jsonb_agg(l order by l.created_at desc) from oficina_lembretes l where l.veiculo_id=v.id),'[]'),
    'anexos',coalesce((select jsonb_agg(a order by a.created_at desc) from oficina_anexos a where a.veiculo_id=v.id and a.excluir_em is null),'[]')
  ) into resultado from oficina_veiculos v where v.id=p_id;
  if resultado is null then raise exception 'Veículo não encontrado.'; end if;
  return resultado;
end $$;

create or replace function public.oficina_criar_os(p_dados jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare veiculo oficina_veiculos; codigo uuid; existente oficina_os; item jsonb; km_atual integer; km_anterior integer;
begin
  perform oficina_exigir_admin();
  codigo := (p_dados->>'id')::uuid;
  select * into veiculo from oficina_veiculos where id=(p_dados->>'veiculo_id')::uuid for update;
  if not found then raise exception 'Veículo não encontrado.'; end if;
  select * into existente from oficina_os where id=codigo;
  if found then
    if existente.veiculo_id<>veiculo.id then raise exception 'Identificador de atendimento inválido.'; end if;
    return codigo;
  end if;
  if jsonb_typeof(p_dados->'itens') is distinct from 'array' or jsonb_array_length(p_dados->'itens') not between 1 and 100 then
    raise exception 'Adicione pelo menos um serviço ou peça (até 100 itens).';
  end if;
  km_atual := nullif(p_dados->>'km','')::integer;
  select max(km) into km_anterior from oficina_os where veiculo_id=veiculo.id;
  if km_atual<km_anterior and not coalesce((p_dados->>'km_confirmado')::boolean,false) then
    raise exception 'A quilometragem é menor que a anterior. Confira e confirme a diferença.';
  end if;
  insert into oficina_os(id,veiculo_id,cliente_id,data,km,km_confirmado,status,observacoes,concluida_em)
    values(codigo,veiculo.id,veiculo.cliente_atual_id,coalesce((p_dados->>'data')::timestamptz,now()),km_atual,
      coalesce((p_dados->>'km_confirmado')::boolean,false),coalesce(p_dados->>'status','na_oficina'),
      nullif(trim(p_dados->>'observacoes'),''),
      case when p_dados->>'status' in ('pronto','entregue') then coalesce((p_dados->>'data')::timestamptz,now()) end);
  for item in select value from jsonb_array_elements(p_dados->'itens') loop
    insert into oficina_os_itens(os_id,tipo,descricao,valor,garantia_dias)
      values(codigo,item->>'tipo',trim(item->>'descricao'),(item->>'valor')::numeric,coalesce((item->>'garantia_dias')::integer,0));
  end loop;
  update oficina_os set valor=(select sum(valor) from oficina_os_itens where os_id=codigo) where id=codigo;
  if jsonb_typeof(p_dados->'lembrete')='object' then
    insert into oficina_lembretes(veiculo_id,os_id,tipo,data_prevista,km_previsto)
      values(veiculo.id,codigo,trim(p_dados->'lembrete'->>'tipo'),
        nullif(p_dados->'lembrete'->>'data_prevista','')::date,nullif(p_dados->'lembrete'->>'km_previsto','')::integer);
  end if;
  return codigo;
end $$;

create or replace function public.oficina_status_os(p_id uuid,p_status text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform oficina_exigir_admin();
  update oficina_os set status=p_status,
    concluida_em=case when p_status in ('pronto','entregue') then coalesce(concluida_em,now()) else concluida_em end where id=p_id;
  if not found then raise exception 'Atendimento não encontrado.'; end if;
end $$;

create or replace function public.oficina_salvar_lembrete(p_dados jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare codigo uuid := coalesce((p_dados->>'id')::uuid,gen_random_uuid()); veiculo uuid;
begin
  perform oficina_exigir_admin();
  insert into oficina_lembretes(id,veiculo_id,tipo,data_prevista,km_previsto)
    values(codigo,(p_dados->>'veiculo_id')::uuid,trim(p_dados->>'tipo'),nullif(p_dados->>'data_prevista','')::date,
      nullif(p_dados->>'km_previsto','')::integer) on conflict(id) do nothing;
  select veiculo_id into veiculo from oficina_lembretes where id=codigo;
  if veiculo is distinct from (p_dados->>'veiculo_id')::uuid then raise exception 'Identificador de lembrete inválido.'; end if;
  return codigo;
end $$;
create or replace function public.oficina_marcar_contato(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform oficina_exigir_admin();
  if not exists(select 1 from oficina_lembretes l join oficina_veiculos v on v.id=l.veiculo_id
    join oficina_clientes c on c.id=v.cliente_atual_id where l.id=p_id and c.consentimento_whatsapp and c.anonimizado_em is null)
    then raise exception 'Registre o consentimento de contato do cliente atual.'; end if;
  update oficina_lembretes set enviado=true,enviado_em=now() where id=p_id;
end $$;

create or replace function public.oficina_painel() returns jsonb
language plpgsql set search_path = public as $$
declare resultado jsonb;
begin
  perform oficina_exigir_admin();
  select jsonb_build_object(
    'total_veiculos',(select count(*) from oficina_veiculos),
    'ativos',coalesce((select jsonb_agg(to_jsonb(a)) from (
      select o.*, to_jsonb(v) veiculo,to_jsonb(c) cliente from oficina_os o join oficina_veiculos v on v.id=o.veiculo_id
      left join oficina_clientes c on c.id=o.cliente_id where o.status<>'entregue' order by o.data limit 100) a),'[]'),
    'lembretes',coalesce((select jsonb_agg(to_jsonb(l)) from (
      select l.*,to_jsonb(v) veiculo,to_jsonb(c) cliente,
        (select max(km) from oficina_os where veiculo_id=v.id) ultimo_km
      from oficina_lembretes l join oficina_veiculos v on v.id=l.veiculo_id
      left join oficina_clientes c on c.id=v.cliente_atual_id where not l.enviado
      order by l.data_prevista nulls last, l.created_at limit 100) l),'[]'),
    'retornos',coalesce((select jsonb_agg(to_jsonb(r)) from (
      select v.*,to_jsonb(c) cliente,(select max(o.data) from oficina_os o where o.veiculo_id=v.id) ultima_data
      from oficina_veiculos v join oficina_clientes c on c.id=v.cliente_atual_id
      where c.anonimizado_em is null and exists(select 1 from oficina_os o where o.veiculo_id=v.id)
      and not exists(select 1 from oficina_os o where o.veiculo_id=v.id and (o.data>now()-interval '6 months' or o.status<>'entregue'))
      order by (select max(o.data) from oficina_os o where o.veiculo_id=v.id) limit 100) r),'[]')
  ) into resultado;
  return resultado;
end $$;

create or replace function public.oficina_registrar_anexo(p_dados jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare cliente uuid;
begin
  perform oficina_exigir_admin();
  select cliente_atual_id into cliente from oficina_veiculos where id=(p_dados->>'veiculo_id')::uuid for update;
  if not found then raise exception 'Veículo não encontrado.'; end if;
  if p_dados->>'caminho' not like (p_dados->>'veiculo_id')||'/%' then raise exception 'Caminho de anexo inválido.'; end if;
  if cliente is not null then
    perform 1 from oficina_clientes where id=cliente and anonimizado_em is null for update;
    if not found then raise exception 'Este cliente foi anonimizado. Atualize o cadastro antes de anexar.'; end if;
  end if;
  if p_dados->>'os_id' is not null and not exists(select 1 from oficina_os where id=(p_dados->>'os_id')::uuid and veiculo_id=(p_dados->>'veiculo_id')::uuid)
    then raise exception 'O atendimento pertence a outro veículo.'; end if;
  insert into oficina_anexos(id,veiculo_id,cliente_id,os_id,tipo,nome,caminho,mime)
    values((p_dados->>'id')::uuid,(p_dados->>'veiculo_id')::uuid,cliente,(p_dados->>'os_id')::uuid,
      p_dados->>'tipo',p_dados->>'nome',p_dados->>'caminho',p_dados->>'mime');
end $$;

-- A exclusão de arquivos fica em duas etapas para permitir retentativa do Storage.
create or replace function public.oficina_anonimizar_cliente(p_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare caminhos jsonb; cliente oficina_clientes; tabela text; coluna text; atribuicoes text;
begin
  perform oficina_exigir_admin();
  select * into cliente from oficina_clientes where id=p_id for update;
  if not found then raise exception 'Cliente não encontrado.'; end if;
  if cliente.telefone is not null then
    foreach tabela in array array['fila_usuarios','agendamentos'] loop
      if to_regclass('public.'||tabela) is null then continue; end if;
      atribuicoes:='cliente_nome=''Cliente anonimizado'',telefone=''''';
      for coluna in select column_name from information_schema.columns where table_schema='public'
        and table_name=tabela and column_name in ('observacoes','push_endpoint','push_p256dh','push_auth') loop
        atribuicoes:=atribuicoes||format(',%I=null',coluna);
      end loop;
      execute format('update public.%I set %s where regexp_replace(telefone,''[^0-9]'','''',''g'')=$1 and lower(trim(cliente_nome))=lower(trim($2))',tabela,atribuicoes)
        using cliente.telefone,cliente.nome;
    end loop;
  end if;
  update oficina_clientes set nome='Cliente anonimizado',telefone=null,consentimento_whatsapp=false,
    consentimento_em=null,updated_at=clock_timestamp(),anonimizado_em=coalesce(anonimizado_em,now()) where id=p_id;
  update oficina_os set observacoes=null where cliente_id=p_id;
  update oficina_anexos set excluir_em=coalesce(excluir_em,now()) where cliente_id=p_id;
  select coalesce(jsonb_agg(caminho),'[]') into caminhos from oficina_anexos where cliente_id=p_id;
  return caminhos;
end $$;
create or replace function public.oficina_concluir_anonimizacao(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform oficina_exigir_admin();
  delete from oficina_anexos where cliente_id=p_id and excluir_em is not null;
end $$;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('oficina-anexos','oficina-anexos',false,10485760,array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict(id) do nothing;
drop policy if exists oficina_anexos_admin on storage.objects;
create policy oficina_anexos_admin on storage.objects for all to authenticated
using (bucket_id='oficina-anexos' and public.oficina_tem_acesso())
with check (bucket_id='oficina-anexos' and public.oficina_tem_acesso()
  and exists(select 1 from public.oficina_veiculos where id::text=(storage.foldername(name))[1]));

create or replace function public.oficina_importar_fila(p_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare veiculo oficina_veiculos; registro record; cliente uuid; placa_limpa text; telefone_limpo text;
  importados integer := 0; ignorados integer := 0; codigo uuid; situacao text;
begin
  perform oficina_exigir_admin();
  select * into veiculo from oficina_veiculos where id=p_id for update;
  if not found then raise exception 'Veículo não encontrado.'; end if;
  if to_regclass('public.fila_usuarios') is null then return jsonb_build_object('importados',0,'ignorados',0); end if;
  for registro in execute 'select * from public.fila_usuarios order by created_at asc' loop
    placa_limpa := regexp_replace(upper(coalesce(registro.placa,'')), '[^A-Z0-9]', '', 'g');
    if placa_limpa <> veiculo.placa and not exists(select 1 from oficina_placas where veiculo_id=p_id and placa=placa_limpa) then continue; end if;
    if exists(select 1 from oficina_os where origem_legado='fila:'||registro.id::text) then continue; end if;
    if lower(trim(registro.modelo)) is distinct from lower(trim(veiculo.modelo)) then ignorados:=ignorados+1; continue; end if;
    telefone_limpo:=regexp_replace(coalesce(registro.telefone,''),'[^0-9]','','g');
    if telefone_limpo !~ '^[0-9]{10,11}$' then ignorados:=ignorados+1; continue; end if;
    situacao:=case when registro.arquivado then 'entregue' when registro.status='em_manutencao' then 'em_servico'
      when registro.status='pronto' then 'pronto' else 'na_oficina' end;
    if situacao<>'entregue' and exists(select 1 from oficina_os where veiculo_id=p_id and status<>'entregue') then
      ignorados:=ignorados+1; continue;
    end if;
    cliente:=oficina_cliente(registro.cliente_nome,telefone_limpo,null);
    codigo:=gen_random_uuid();
    insert into oficina_os(id,veiculo_id,cliente_id,data,status,observacoes,valor,concluida_em,origem_legado)
      values(codigo,p_id,cliente,registro.created_at,situacao,
        'Serviço registrado na fila anterior: '||coalesce(registro.servico_nome,'Não informado'),null,
        case when situacao in ('pronto','entregue') then coalesce((to_jsonb(registro)->>'finalizado_em')::timestamptz,registro.created_at) end,
        'fila:'||registro.id::text);
    importados:=importados+1;
  end loop;
  return jsonb_build_object('importados',importados,'ignorados',ignorados);
end $$;

-- Apenas as funções deste módulo recebem permissões novas.
do $$
declare rotina record;
begin
  for rotina in select oid::regprocedure assinatura from pg_proc
    where pronamespace='public'::regnamespace and proname like 'oficina_%' loop
    execute format('revoke all on function %s from public,anon',rotina.assinatura);
    execute format('grant execute on function %s to authenticated',rotina.assinatura);
  end loop;
end $$;
commit;
