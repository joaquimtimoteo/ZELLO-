-- =====================================================================
-- ZELLO — Base de dados (Neon / Postgres)
-- Autenticação: neon_auth."user" (Neon Auth). Sem RLS: o acesso é controlado
-- no servidor, que passa o id do utilizador da sessão em p_usuario.
-- Pode ser executado de novo sem erro.
-- =====================================================================

create table if not exists public.configuracoes (
  id boolean primary key default true check (id),
  comissao numeric(4, 3) not null default 0.150 check (comissao >= 0 and comissao < 1)
);
insert into public.configuracoes (id) values (true) on conflict (id) do nothing;

create table if not exists public.profiles (
  id uuid primary key references neon_auth."user" (id) on delete cascade,
  tipo text not null check (tipo in ('proprietario', 'profissional', 'admin')),
  nome text not null check (char_length(nome) between 3 and 120),
  telefone text not null default '',
  bairro text not null default '',
  servicos text[] not null default '{}',
  experiencia text not null default '',
  precos jsonb not null default '{}'::jsonb,
  disponibilidade smallint[] not null default '{}',
  foto_url text,
  boas_vindas_em timestamptz,
  criado_em timestamptz not null default now()
);

create table if not exists public.verificacoes (
  profissional_id uuid primary key references public.profiles (id) on delete cascade,
  estado text not null default 'pendente' check (estado in ('pendente', 'em_analise', 'aprovado', 'recusado')),
  documento text check (documento in ('rg', 'cnh')),
  cpf_final text check (cpf_final ~ '^\d{2}$'),
  arquivos jsonb not null default '[]'::jsonb,
  enviado_em timestamptz,
  decidido_em timestamptz
);

-- Todo perfil profissional nasce com uma verificação pendente
create or replace function public.criar_verificacao()
returns trigger language plpgsql as $$
begin
  if new.tipo = 'profissional' then
    insert into public.verificacoes (profissional_id) values (new.id) on conflict do nothing;
  end if;
  return new;
end $$;

drop trigger if exists depois_de_criar_perfil on public.profiles;
create trigger depois_de_criar_perfil after insert on public.profiles
  for each row execute function public.criar_verificacao();

create table if not exists public.pedidos (
  id uuid primary key default gen_random_uuid(),
  proprietario_id uuid not null references public.profiles (id),
  profissional_id uuid not null references public.profiles (id),
  inicio date not null,
  fim date not null,
  cuidados jsonb not null,
  casa jsonb not null,
  itens jsonb not null default '[]',
  total numeric(10, 2) not null default 0,
  estado text not null default 'aguardando' check (estado in ('aguardando', 'confirmado', 'recusado', 'cancelado')),
  criado_em timestamptz not null default now(),
  check (fim >= inicio),
  check (proprietario_id <> profissional_id)
);
create index if not exists pedidos_proprietario on public.pedidos (proprietario_id);
create index if not exists pedidos_profissional on public.pedidos (profissional_id);

create table if not exists public.pagamentos (
  pedido_id uuid primary key references public.pedidos (id) on delete cascade,
  metodo text not null check (metodo in ('pix', 'cartao', 'carteira')),
  cartao_final text check (cartao_final ~ '^\d{4}$'),
  valor numeric(10, 2) not null,
  comissao numeric(10, 2) not null,
  liquido_profissional numeric(10, 2) not null,
  pago_em timestamptz not null default now(),
  reembolsado_em timestamptz
);

create table if not exists public.visitas (
  id uuid primary key default gen_random_uuid(),
  pedido_id uuid not null references public.pedidos (id) on delete cascade,
  data date not null,
  cuidados text[] not null check (cardinality(cuidados) > 0),
  nota text not null check (char_length(nota) between 5 and 2000),
  foto text, -- chave no bucket "visitas"
  criado_em timestamptz not null default now()
);
create index if not exists visitas_pedido on public.visitas (pedido_id);

create table if not exists public.avaliacoes (
  pedido_id uuid primary key references public.pedidos (id) on delete cascade,
  profissional_id uuid not null references public.profiles (id),
  nota smallint not null check (nota between 1 and 5),
  comentario text not null default '' check (char_length(comentario) <= 2000),
  criado_em timestamptz not null default now(),
  check (nota > 2 or char_length(comentario) >= 10)
);
create index if not exists avaliacoes_profissional on public.avaliacoes (profissional_id);

create table if not exists public.movimentos (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references public.profiles (id) on delete cascade,
  tipo text not null check (tipo in ('carga', 'pagamento', 'recebimento', 'reembolso', 'saque')),
  valor numeric(10, 2) not null check (valor <> 0),
  retido boolean not null default false,
  pedido_id uuid references public.pedidos (id) on delete set null,
  descricao text not null default '',
  chave_pix text,
  saque_pago_em timestamptz,
  criado_em timestamptz not null default now()
);
create index if not exists movimentos_usuario on public.movimentos (usuario_id, criado_em desc);

-- ---------------------------------------------------------------------
-- Funções
-- ---------------------------------------------------------------------
create or replace function public.e_admin(p_usuario uuid)
returns boolean language sql stable as $$
  select exists (select 1 from public.profiles where id = p_usuario and tipo = 'admin')
$$;

-- Preço e total do pedido são calculados aqui, com os preços do profissional
create or replace function public.calcular_pedido()
returns trigger language plpgsql as $$
declare
  prof public.profiles;
  aprovado boolean;
  c jsonb;
  preco numeric;
  dias int := (new.fim - new.inicio) + 1;
  n int;
  itens jsonb := '[]'::jsonb;
  total numeric := 0;
begin
  select * into prof from public.profiles where id = new.profissional_id;
  select estado = 'aprovado' into aprovado from public.verificacoes where profissional_id = new.profissional_id;
  if prof.id is null or prof.tipo <> 'profissional' or not coalesce(aprovado, false) then
    raise exception 'Profissional indisponível';
  end if;
  if jsonb_array_length(new.cuidados) = 0 then
    raise exception 'Escolha pelo menos um cuidado';
  end if;

  for c in select * from jsonb_array_elements(new.cuidados) loop
    preco := (prof.precos ->> (c ->> 'slug'))::numeric;
    if preco is null then
      raise exception 'O profissional não oferece o serviço %', c ->> 'slug';
    end if;
    n := case c ->> 'frequencia'
      when 'diaria' then dias
      when '2dias' then ceil(dias / 2.0)::int
      when 'semanal' then ceil(dias / 7.0)::int
      when 'unica' then 1
      else null end;
    if n is null then
      raise exception 'Frequência inválida';
    end if;
    itens := itens || jsonb_build_object('slug', c ->> 'slug', 'visitas', n, 'precoVisita', preco);
    total := total + n * preco;
  end loop;

  new.itens := itens;
  new.total := round(total, 2);
  new.estado := 'aguardando';
  new.criado_em := now();
  return new;
end $$;

drop trigger if exists antes_de_criar_pedido on public.pedidos;
create trigger antes_de_criar_pedido before insert on public.pedidos
  for each row execute function public.calcular_pedido();

-- Saldo disponível e retido, a partir dos movimentos
create or replace function public.saldo_de(p_usuario uuid, out disponivel numeric, out retido numeric)
language sql stable as $$
  select
    coalesce(sum(m.valor) filter (where not m.retido or pe.fim < current_date), 0),
    coalesce(sum(m.valor) filter (where m.retido and (pe.fim is null or pe.fim >= current_date)), 0)
  from public.movimentos m
  left join public.pedidos pe on pe.id = m.pedido_id
  where m.usuario_id = p_usuario
$$;

-- Pagamento de DEMONSTRAÇÃO por Pix/cartão (será trocado pelo processador real)
create or replace function public.pagar_pedido_demonstracao(p_usuario uuid, p_pedido uuid, p_metodo text, p_cartao_final text default null)
returns void language plpgsql as $$
declare
  ped public.pedidos;
  taxa numeric;
begin
  select * into ped from public.pedidos where id = p_pedido for update;
  if ped.id is null or ped.proprietario_id <> p_usuario then raise exception 'Pedido não encontrado'; end if;
  if ped.estado not in ('aguardando', 'confirmado') then raise exception 'Este pedido não pode ser pago'; end if;
  if exists (select 1 from public.pagamentos where pedido_id = p_pedido) then raise exception 'Pedido já pago'; end if;
  if p_metodo not in ('pix', 'cartao') then raise exception 'Método inválido'; end if;
  select comissao into taxa from public.configuracoes;
  insert into public.pagamentos (pedido_id, metodo, cartao_final, valor, comissao, liquido_profissional)
  values (ped.id, p_metodo, case when p_metodo = 'cartao' then p_cartao_final end,
          ped.total, round(ped.total * taxa, 2), ped.total - round(ped.total * taxa, 2));
end $$;

create or replace function public.carregar_carteira_demonstracao(p_usuario uuid, p_valor numeric, p_metodo text)
returns void language plpgsql as $$
begin
  if p_usuario is null then raise exception 'Sem sessão'; end if;
  if p_valor is null or p_valor < 10 or p_valor > 20000 then
    raise exception 'O valor da carga deve estar entre R$ 10 e R$ 20.000';
  end if;
  if p_metodo not in ('pix', 'cartao') then raise exception 'Método inválido'; end if;
  insert into public.movimentos (usuario_id, tipo, valor, descricao)
  values (p_usuario, 'carga', round(p_valor, 2),
          case p_metodo when 'pix' then 'Carga por Pix' else 'Carga por cartão' end);
end $$;

create or replace function public.pagar_pedido_com_saldo(p_usuario uuid, p_pedido uuid)
returns void language plpgsql as $$
declare
  ped public.pedidos;
  taxa numeric;
  livre numeric;
begin
  select * into ped from public.pedidos where id = p_pedido for update;
  if ped.id is null or ped.proprietario_id <> p_usuario then raise exception 'Pedido não encontrado'; end if;
  if ped.estado not in ('aguardando', 'confirmado') then raise exception 'Este pedido não pode ser pago'; end if;
  if exists (select 1 from public.pagamentos where pedido_id = p_pedido) then raise exception 'Pedido já pago'; end if;

  perform 1 from public.profiles where id = p_usuario for update;
  select disponivel into livre from public.saldo_de(p_usuario);
  if livre < ped.total then raise exception 'Saldo insuficiente'; end if;

  select comissao into taxa from public.configuracoes;
  insert into public.movimentos (usuario_id, tipo, valor, pedido_id, descricao)
  values (p_usuario, 'pagamento', -ped.total, ped.id, 'Pagamento de pedido');
  insert into public.pagamentos (pedido_id, metodo, valor, comissao, liquido_profissional)
  values (ped.id, 'carteira', ped.total, round(ped.total * taxa, 2), ped.total - round(ped.total * taxa, 2));
end $$;

-- O profissional aceita ou recusa um pedido pago
create or replace function public.responder_pedido(p_usuario uuid, p_pedido uuid, p_aceitar boolean)
returns void language plpgsql as $$
declare
  ped public.pedidos;
  pag public.pagamentos;
begin
  select * into ped from public.pedidos where id = p_pedido for update;
  if ped.id is null or ped.profissional_id <> p_usuario or ped.estado <> 'aguardando' then
    raise exception 'Pedido não encontrado';
  end if;
  select * into pag from public.pagamentos where pedido_id = p_pedido;
  if pag.pedido_id is null then raise exception 'O pedido ainda não foi pago'; end if;

  if p_aceitar then
    update public.pedidos set estado = 'confirmado' where id = p_pedido;
    insert into public.movimentos (usuario_id, tipo, valor, retido, pedido_id, descricao)
    values (ped.profissional_id, 'recebimento', pag.liquido_profissional, true, ped.id,
            'Ganho de pedido aceito (sem a comissão)');
  else
    update public.pedidos set estado = 'recusado' where id = p_pedido;
    update public.pagamentos set reembolsado_em = now() where pedido_id = p_pedido;
    if pag.metodo = 'carteira' then
      insert into public.movimentos (usuario_id, tipo, valor, pedido_id, descricao)
      values (ped.proprietario_id, 'reembolso', pag.valor, ped.id, 'Reembolso de pedido recusado');
    end if;
  end if;
end $$;

create or replace function public.solicitar_saque(p_usuario uuid, p_valor numeric, p_chave_pix text)
returns void language plpgsql as $$
declare
  livre numeric;
begin
  if p_usuario is null then raise exception 'Sem sessão'; end if;
  if p_valor is null or p_valor < 20 then raise exception 'O saque mínimo é de R$ 20'; end if;
  if p_chave_pix is null or char_length(trim(p_chave_pix)) < 5 then raise exception 'Informe a chave Pix'; end if;
  perform 1 from public.profiles where id = p_usuario for update;
  select disponivel into livre from public.saldo_de(p_usuario);
  if livre < p_valor then raise exception 'Saldo insuficiente'; end if;
  insert into public.movimentos (usuario_id, tipo, valor, descricao, chave_pix)
  values (p_usuario, 'saque', -round(p_valor, 2), 'Saque por Pix', trim(p_chave_pix));
end $$;

create or replace function public.marcar_saque_pago(p_admin uuid, p_movimento uuid)
returns void language plpgsql as $$
begin
  if not public.e_admin(p_admin) then raise exception 'Sem permissão'; end if;
  update public.movimentos set saque_pago_em = now()
   where id = p_movimento and tipo = 'saque' and saque_pago_em is null;
end $$;

-- O profissional envia os documentos para análise
create or replace function public.enviar_verificacao(p_usuario uuid, p_documento text, p_cpf_final text, p_arquivos jsonb)
returns void language plpgsql as $$
begin
  update public.verificacoes
     set estado = 'em_analise', documento = p_documento, cpf_final = p_cpf_final,
         arquivos = p_arquivos, enviado_em = now(), decidido_em = null
   where profissional_id = p_usuario and estado in ('pendente', 'recusado');
  if not found then
    raise exception 'Não há verificação pendente nesta conta';
  end if;
end $$;

-- O administrador aprova ou recusa. Devolve true se a decisão foi gravada.
create or replace function public.decidir_verificacao(p_admin uuid, p_profissional uuid, p_aprovar boolean)
returns boolean language plpgsql as $$
begin
  if not public.e_admin(p_admin) then
    raise exception 'Sem permissão';
  end if;
  update public.verificacoes
     set estado = case when p_aprovar then 'aprovado' else 'recusado' end, decidido_em = now()
   where profissional_id = p_profissional and estado = 'em_analise';
  return found;
end $$;

-- Vista dos profissionais disponíveis (só colunas públicas)
create or replace view public.profissionais_disponiveis as
  select p.id, p.nome, p.bairro, p.servicos, p.experiencia, p.precos, p.disponibilidade,
         round(avg(a.nota), 1) as nota, count(a.nota)::int as avaliacoes,
         p.foto_url
    from public.profiles p
    join public.verificacoes v on v.profissional_id = p.id and v.estado = 'aprovado'
    left join public.avaliacoes a on a.profissional_id = p.id
   where p.tipo = 'profissional' and p.precos <> '{}'::jsonb
   group by p.id;
