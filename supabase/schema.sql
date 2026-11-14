-- =====================================================================
-- ZELLO — Base de dados (Supabase / Postgres)
-- Executar uma vez no Supabase: SQL Editor → New query → colar → Run.
-- Pode ser executado de novo sem erro (usa "if not exists" / "or replace").
-- =====================================================================

-- ---------------------------------------------------------------------
-- Configuração do negócio
-- ---------------------------------------------------------------------
create table if not exists public.configuracoes (
  id boolean primary key default true check (id), -- uma só linha
  comissao numeric(4, 3) not null default 0.150 check (comissao >= 0 and comissao < 1)
);
insert into public.configuracoes (id) values (true) on conflict (id) do nothing;

-- ---------------------------------------------------------------------
-- Perfis (um por usuário do Supabase Auth)
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  tipo text not null check (tipo in ('proprietario', 'profissional', 'admin')),
  nome text not null check (char_length(nome) between 3 and 120),
  telefone text not null default '',
  bairro text not null default '',
  servicos text[] not null default '{}',
  experiencia text not null default '',
  precos jsonb not null default '{}'::jsonb,       -- { "jardinagem": 90, ... } valor por visita
  disponibilidade smallint[] not null default '{}', -- 0 = domingo … 6 = sábado
  criado_em timestamptz not null default now()
);

-- Cria o perfil automaticamente no cadastro, a partir dos dados enviados no signUp.
-- Ninguém se cadastra como admin: esse tipo só é atribuído manualmente no painel do Supabase.
create or replace function public.criar_perfil()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  t text := meta ->> 'tipo';
begin
  if t is null or t not in ('proprietario', 'profissional') then
    t := 'proprietario';
  end if;
  insert into public.profiles (id, tipo, nome, telefone, bairro, servicos, experiencia)
  values (
    new.id,
    t,
    coalesce(nullif(meta ->> 'nome', ''), 'Sem nome'),
    coalesce(meta ->> 'telefone', ''),
    coalesce(meta ->> 'bairro', ''),
    coalesce(array(select jsonb_array_elements_text(meta -> 'servicos')), '{}'),
    coalesce(meta ->> 'experiencia', '')
  );
  insert into public.verificacoes (profissional_id)
  select new.id where t = 'profissional';
  return new;
end $$;

-- ---------------------------------------------------------------------
-- Verificação de profissionais
-- ---------------------------------------------------------------------
create table if not exists public.verificacoes (
  profissional_id uuid primary key references public.profiles (id) on delete cascade,
  estado text not null default 'pendente' check (estado in ('pendente', 'em_analise', 'aprovado', 'recusado')),
  documento text check (documento in ('rg', 'cnh')),
  cpf_final text check (cpf_final ~ '^\d{2}$'), -- só os 2 últimos dígitos
  arquivos jsonb not null default '[]'::jsonb,   -- [{ campo, caminho, nome, tamanho }] no bucket "documentos"
  enviado_em timestamptz,
  decidido_em timestamptz
);

drop trigger if exists ao_criar_usuario on auth.users;
create trigger ao_criar_usuario after insert on auth.users
  for each row execute function public.criar_perfil();

-- ---------------------------------------------------------------------
-- Pedidos, pagamentos, visitas e avaliações
-- ---------------------------------------------------------------------
create table if not exists public.pedidos (
  id uuid primary key default gen_random_uuid(),
  proprietario_id uuid not null references public.profiles (id),
  profissional_id uuid not null references public.profiles (id),
  inicio date not null,
  fim date not null,
  cuidados jsonb not null,               -- [{ slug, frequencia }]
  casa jsonb not null,                   -- { tipo, acesso, animais, observacoes }
  itens jsonb not null default '[]',     -- calculado pela base de dados
  total numeric(10, 2) not null default 0, -- calculado pela base de dados
  estado text not null default 'aguardando' check (estado in ('aguardando', 'confirmado', 'recusado', 'cancelado')),
  criado_em timestamptz not null default now(),
  check (fim >= inicio),
  check (proprietario_id <> profissional_id)
);
create index if not exists pedidos_proprietario on public.pedidos (proprietario_id);
create index if not exists pedidos_profissional on public.pedidos (profissional_id);

create table if not exists public.pagamentos (
  pedido_id uuid primary key references public.pedidos (id) on delete cascade,
  metodo text not null check (metodo in ('pix', 'cartao')),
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
  foto text, -- caminho no bucket "visitas"
  criado_em timestamptz not null default now()
);
create index if not exists visitas_pedido on public.visitas (pedido_id);

create table if not exists public.avaliacoes (
  pedido_id uuid primary key references public.pedidos (id) on delete cascade,
  profissional_id uuid not null references public.profiles (id),
  nota smallint not null check (nota between 1 and 5),
  comentario text not null default '' check (char_length(comentario) <= 2000),
  criado_em timestamptz not null default now(),
  check (nota > 2 or char_length(comentario) >= 10) -- nota baixa precisa de explicação
);
create index if not exists avaliacoes_profissional on public.avaliacoes (profissional_id);

-- ---------------------------------------------------------------------
-- Funções auxiliares
-- ---------------------------------------------------------------------
create or replace function public.e_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = auth.uid() and tipo = 'admin')
$$;

-- O preço e o total de cada pedido são calculados aqui, com os preços do profissional,
-- para o navegador não conseguir alterar valores.
create or replace function public.calcular_pedido()
returns trigger language plpgsql security definer set search_path = '' as $$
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

-- Pagamento de DEMONSTRAÇÃO: regista o pagamento sem cobrar nada.
-- Será substituído pelo processador real (ex.: Mercado Pago), que confirma por webhook.
create or replace function public.pagar_pedido_demonstracao(p_pedido uuid, p_metodo text, p_cartao_final text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  ped public.pedidos;
  taxa numeric;
begin
  select * into ped from public.pedidos where id = p_pedido;
  if ped.id is null or ped.proprietario_id <> auth.uid() then
    raise exception 'Pedido não encontrado';
  end if;
  if ped.estado not in ('aguardando', 'confirmado') then
    raise exception 'Este pedido não pode ser pago';
  end if;
  select comissao into taxa from public.configuracoes;
  insert into public.pagamentos (pedido_id, metodo, cartao_final, valor, comissao, liquido_profissional)
  values (
    ped.id, p_metodo, case when p_metodo = 'cartao' then p_cartao_final end,
    ped.total, round(ped.total * taxa, 2), ped.total - round(ped.total * taxa, 2)
  );
end $$;

-- O profissional aceita ou recusa. Só pedidos pagos. Recusar reembolsa.
create or replace function public.responder_pedido(p_pedido uuid, p_aceitar boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  ped public.pedidos;
begin
  select * into ped from public.pedidos where id = p_pedido;
  if ped.id is null or ped.profissional_id <> auth.uid() or ped.estado <> 'aguardando' then
    raise exception 'Pedido não encontrado';
  end if;
  if not exists (select 1 from public.pagamentos where pedido_id = p_pedido) then
    raise exception 'O pedido ainda não foi pago';
  end if;
  if p_aceitar then
    update public.pedidos set estado = 'confirmado' where id = p_pedido;
  else
    update public.pedidos set estado = 'recusado' where id = p_pedido;
    update public.pagamentos set reembolsado_em = now() where pedido_id = p_pedido;
  end if;
end $$;

-- O profissional envia os documentos para análise.
create or replace function public.enviar_verificacao(p_documento text, p_cpf_final text, p_arquivos jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.verificacoes
     set estado = 'em_analise', documento = p_documento, cpf_final = p_cpf_final,
         arquivos = p_arquivos, enviado_em = now(), decidido_em = null
   where profissional_id = auth.uid() and estado in ('pendente', 'recusado');
  if not found then
    raise exception 'Não há verificação pendente nesta conta';
  end if;
end $$;

-- O administrador aprova ou recusa um profissional.
create or replace function public.decidir_verificacao(p_profissional uuid, p_aprovar boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.e_admin() then
    raise exception 'Sem permissão';
  end if;
  update public.verificacoes
     set estado = case when p_aprovar then 'aprovado' else 'recusado' end, decidido_em = now()
   where profissional_id = p_profissional and estado = 'em_analise';
end $$;

-- ---------------------------------------------------------------------
-- Vistas públicas (só colunas que podem ser vistas por outros usuários)
-- ---------------------------------------------------------------------
create or replace view public.profissionais_disponiveis as
  select p.id, p.nome, p.bairro, p.servicos, p.experiencia, p.precos, p.disponibilidade,
         round(avg(a.nota), 1) as nota, count(a.nota)::int as avaliacoes
    from public.profiles p
    join public.verificacoes v on v.profissional_id = p.id and v.estado = 'aprovado'
    left join public.avaliacoes a on a.profissional_id = p.id
   where p.tipo = 'profissional' and p.precos <> '{}'::jsonb
   group by p.id;

-- ---------------------------------------------------------------------
-- Segurança por linha (RLS): cada usuário só vê o que lhe diz respeito
-- ---------------------------------------------------------------------
alter table public.configuracoes enable row level security;
alter table public.profiles enable row level security;
alter table public.verificacoes enable row level security;
alter table public.pedidos enable row level security;
alter table public.pagamentos enable row level security;
alter table public.visitas enable row level security;
alter table public.avaliacoes enable row level security;

-- Configuração: leitura para usuários com sessão; alteração só no painel do Supabase
drop policy if exists "ler configuracao" on public.configuracoes;
create policy "ler configuracao" on public.configuracoes for select to authenticated using (true);

-- Perfis
drop policy if exists "ver o proprio perfil" on public.profiles;
create policy "ver o proprio perfil" on public.profiles for select to authenticated
  using (id = auth.uid() or public.e_admin()
         or exists (select 1 from public.pedidos pe
                    where (pe.proprietario_id = auth.uid() and pe.profissional_id = profiles.id)
                       or (pe.profissional_id = auth.uid() and pe.proprietario_id = profiles.id)));

drop policy if exists "editar o proprio perfil" on public.profiles;
create policy "editar o proprio perfil" on public.profiles for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- Ninguém muda o próprio tipo de conta (só um admin pode)
create or replace function public.proteger_tipo()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  -- auth.uid() vazio = alteração feita no painel do Supabase (permitida)
  if new.tipo <> old.tipo and auth.uid() is not null and not public.e_admin() then
    raise exception 'O tipo de conta não pode ser alterado';
  end if;
  return new;
end $$;

drop trigger if exists antes_de_editar_perfil on public.profiles;
create trigger antes_de_editar_perfil before update on public.profiles
  for each row execute function public.proteger_tipo();

-- Verificações: o profissional vê a sua; o admin vê todas. Alterações só pelas funções acima.
drop policy if exists "ver verificacao" on public.verificacoes;
create policy "ver verificacao" on public.verificacoes for select to authenticated
  using (profissional_id = auth.uid() or public.e_admin());

-- Pedidos
drop policy if exists "ver pedidos" on public.pedidos;
create policy "ver pedidos" on public.pedidos for select to authenticated
  using (proprietario_id = auth.uid() or profissional_id = auth.uid() or public.e_admin());

drop policy if exists "criar pedido" on public.pedidos;
create policy "criar pedido" on public.pedidos for insert to authenticated
  with check (proprietario_id = auth.uid()
              and exists (select 1 from public.profiles where id = auth.uid() and tipo = 'proprietario'));

-- Pagamentos: só leitura; escrita pelas funções
drop policy if exists "ver pagamentos" on public.pagamentos;
create policy "ver pagamentos" on public.pagamentos for select to authenticated
  using (public.e_admin() or exists (select 1 from public.pedidos pe where pe.id = pedido_id
         and (pe.proprietario_id = auth.uid() or pe.profissional_id = auth.uid())));

-- Visitas
drop policy if exists "ver visitas" on public.visitas;
create policy "ver visitas" on public.visitas for select to authenticated
  using (public.e_admin() or exists (select 1 from public.pedidos pe where pe.id = pedido_id
         and (pe.proprietario_id = auth.uid() or pe.profissional_id = auth.uid())));

drop policy if exists "registar visita" on public.visitas;
create policy "registar visita" on public.visitas for insert to authenticated
  with check (exists (select 1 from public.pedidos pe where pe.id = pedido_id
              and pe.profissional_id = auth.uid() and pe.estado = 'confirmado'
              and visitas.data between pe.inicio and pe.fim));

-- Avaliações
drop policy if exists "ver avaliacoes" on public.avaliacoes;
create policy "ver avaliacoes" on public.avaliacoes for select to authenticated
  using (profissional_id = auth.uid() or public.e_admin()
         or exists (select 1 from public.pedidos pe where pe.id = pedido_id and pe.proprietario_id = auth.uid()));

drop policy if exists "avaliar" on public.avaliacoes;
create policy "avaliar" on public.avaliacoes for insert to authenticated
  with check (exists (select 1 from public.pedidos pe where pe.id = pedido_id
              and pe.proprietario_id = auth.uid() and pe.profissional_id = avaliacoes.profissional_id
              and pe.estado = 'confirmado')
              and exists (select 1 from public.visitas vi where vi.pedido_id = avaliacoes.pedido_id));

-- Permissões base
revoke all on public.profissionais_disponiveis from anon;
grant select on public.profissionais_disponiveis to authenticated;
revoke execute on function public.pagar_pedido_demonstracao(uuid, text, text) from anon;
revoke execute on function public.responder_pedido(uuid, boolean) from anon;
revoke execute on function public.enviar_verificacao(text, text, jsonb) from anon;
revoke execute on function public.decidir_verificacao(uuid, boolean) from anon;

-- ---------------------------------------------------------------------
-- Arquivos (Storage): documentos e fotos das visitas, ambos privados
-- Caminhos: documentos/<id do profissional>/<arquivo>
--           visitas/<id do pedido>/<arquivo>
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public) values ('documentos', 'documentos', false)
  on conflict (id) do nothing;
insert into storage.buckets (id, name, public) values ('visitas', 'visitas', false)
  on conflict (id) do nothing;

drop policy if exists "enviar documentos" on storage.objects;
create policy "enviar documentos" on storage.objects for insert to authenticated
  with check (bucket_id = 'documentos' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "ver documentos" on storage.objects;
create policy "ver documentos" on storage.objects for select to authenticated
  using (bucket_id = 'documentos' and ((storage.foldername(name))[1] = auth.uid()::text or public.e_admin()));

drop policy if exists "enviar fotos de visitas" on storage.objects;
create policy "enviar fotos de visitas" on storage.objects for insert to authenticated
  with check (bucket_id = 'visitas' and exists (
    select 1 from public.pedidos pe where pe.id::text = (storage.foldername(name))[1]
       and pe.profissional_id = auth.uid() and pe.estado = 'confirmado'));

drop policy if exists "ver fotos de visitas" on storage.objects;
create policy "ver fotos de visitas" on storage.objects for select to authenticated
  using (bucket_id = 'visitas' and (public.e_admin() or exists (
    select 1 from public.pedidos pe where pe.id::text = (storage.foldername(name))[1]
       and (pe.proprietario_id = auth.uid() or pe.profissional_id = auth.uid()))));
