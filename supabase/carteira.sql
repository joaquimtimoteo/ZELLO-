-- =====================================================================
-- ZELLO — Carteira (saldo virtual de cada usuário)
-- Executar DEPOIS do schema.sql: SQL Editor → New query → colar → Run.
-- Pode ser executado de novo sem erro.
--
-- Como funciona:
-- • Cada movimento é uma linha (nunca se apaga nem se altera o valor). O saldo é a soma.
-- • Proprietário: carrega saldo e paga pedidos com ele. Reembolsos de pagamentos com saldo voltam à carteira.
-- • Profissional: quando aceita um pedido pago, recebe o valor líquido (já sem a comissão) como "retido".
--   O retido passa a "disponível" no dia seguinte ao fim da ausência.
-- • Qualquer usuário pode pedir saque por Pix do saldo disponível; a equipe ZELLO marca como pago.
-- • As cargas são de DEMONSTRAÇÃO até haver processador de pagamentos real.
-- =====================================================================

create table if not exists public.movimentos (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references public.profiles (id) on delete cascade,
  tipo text not null check (tipo in ('carga', 'pagamento', 'recebimento', 'reembolso', 'saque')),
  valor numeric(10, 2) not null check (valor <> 0), -- positivo = entra, negativo = sai
  retido boolean not null default false,             -- recebimentos ficam retidos até o fim da ausência
  pedido_id uuid references public.pedidos (id) on delete set null,
  descricao text not null default '',
  chave_pix text,                                    -- só nos saques
  saque_pago_em timestamptz,                         -- só nos saques
  criado_em timestamptz not null default now()
);
create index if not exists movimentos_usuario on public.movimentos (usuario_id, criado_em desc);

-- Pagamentos com saldo passam a ser aceites
alter table public.pagamentos drop constraint if exists pagamentos_metodo_check;
alter table public.pagamentos add constraint pagamentos_metodo_check check (metodo in ('pix', 'cartao', 'carteira'));

-- ---------------------------------------------------------------------
-- Saldo: disponível e retido, calculados a partir dos movimentos
-- Um recebimento retido fica disponível quando a ausência já terminou.
-- ---------------------------------------------------------------------
create or replace function public.saldo_de(p_usuario uuid, out disponivel numeric, out retido numeric)
language sql stable security definer set search_path = '' as $$
  select
    coalesce(sum(m.valor) filter (where not m.retido or pe.fim < current_date), 0),
    coalesce(sum(m.valor) filter (where m.retido and (pe.fim is null or pe.fim >= current_date)), 0)
  from public.movimentos m
  left join public.pedidos pe on pe.id = m.pedido_id
  where m.usuario_id = p_usuario
$$;

create or replace function public.meu_saldo(out disponivel numeric, out retido numeric)
language sql stable security definer set search_path = '' as $$
  select * from public.saldo_de(auth.uid())
$$;

-- ---------------------------------------------------------------------
-- Operações (únicas portas de entrada; a tabela não aceita escrita direta)
-- ---------------------------------------------------------------------

-- Carga de DEMONSTRAÇÃO: será substituída pela confirmação do processador real (webhook)
create or replace function public.carregar_carteira_demonstracao(p_valor numeric, p_metodo text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Sem sessão'; end if;
  if p_valor is null or p_valor < 10 or p_valor > 20000 then
    raise exception 'O valor da carga deve estar entre R$ 10 e R$ 20.000';
  end if;
  if p_metodo not in ('pix', 'cartao') then raise exception 'Método inválido'; end if;
  insert into public.movimentos (usuario_id, tipo, valor, descricao)
  values (auth.uid(), 'carga', round(p_valor, 2),
          case p_metodo when 'pix' then 'Carga por Pix' else 'Carga por cartão' end);
end $$;

-- Pagar um pedido com o saldo disponível
create or replace function public.pagar_pedido_com_saldo(p_pedido uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  ped public.pedidos;
  taxa numeric;
  livre numeric;
begin
  select * into ped from public.pedidos where id = p_pedido for update;
  if ped.id is null or ped.proprietario_id <> auth.uid() then raise exception 'Pedido não encontrado'; end if;
  if ped.estado not in ('aguardando', 'confirmado') then raise exception 'Este pedido não pode ser pago'; end if;
  if exists (select 1 from public.pagamentos where pedido_id = p_pedido) then raise exception 'Pedido já pago'; end if;

  -- bloqueia a linha do perfil para evitar dois pagamentos ao mesmo tempo com o mesmo saldo
  perform 1 from public.profiles where id = auth.uid() for update;
  select disponivel into livre from public.saldo_de(auth.uid());
  if livre < ped.total then raise exception 'Saldo insuficiente'; end if;

  select comissao into taxa from public.configuracoes;
  insert into public.movimentos (usuario_id, tipo, valor, pedido_id, descricao)
  values (auth.uid(), 'pagamento', -ped.total, ped.id, 'Pagamento de pedido');
  insert into public.pagamentos (pedido_id, metodo, valor, comissao, liquido_profissional)
  values (ped.id, 'carteira', ped.total, round(ped.total * taxa, 2), ped.total - round(ped.total * taxa, 2));
end $$;

-- O profissional aceita ou recusa (substitui a versão do schema.sql).
-- Aceitar: o valor líquido entra na carteira do profissional como retido.
-- Recusar: reembolso; se foi pago com saldo, o valor volta à carteira do proprietário.
create or replace function public.responder_pedido(p_pedido uuid, p_aceitar boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  ped public.pedidos;
  pag public.pagamentos;
begin
  select * into ped from public.pedidos where id = p_pedido for update;
  if ped.id is null or ped.profissional_id <> auth.uid() or ped.estado <> 'aguardando' then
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

-- Pedir saque por Pix (o valor sai logo do saldo disponível)
create or replace function public.solicitar_saque(p_valor numeric, p_chave_pix text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  livre numeric;
begin
  if auth.uid() is null then raise exception 'Sem sessão'; end if;
  if p_valor is null or p_valor < 20 then raise exception 'O saque mínimo é de R$ 20'; end if;
  if p_chave_pix is null or char_length(trim(p_chave_pix)) < 5 then raise exception 'Informe a chave Pix'; end if;
  perform 1 from public.profiles where id = auth.uid() for update;
  select disponivel into livre from public.saldo_de(auth.uid());
  if livre < p_valor then raise exception 'Saldo insuficiente'; end if;
  insert into public.movimentos (usuario_id, tipo, valor, descricao, chave_pix)
  values (auth.uid(), 'saque', -round(p_valor, 2), 'Saque por Pix', trim(p_chave_pix));
end $$;

-- A equipe ZELLO confirma que transferiu o Pix
create or replace function public.marcar_saque_pago(p_movimento uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.e_admin() then raise exception 'Sem permissão'; end if;
  update public.movimentos set saque_pago_em = now()
   where id = p_movimento and tipo = 'saque' and saque_pago_em is null;
end $$;

-- ---------------------------------------------------------------------
-- Segurança: cada usuário só vê os próprios movimentos; o admin vê todos
-- ---------------------------------------------------------------------
alter table public.movimentos enable row level security;

drop policy if exists "ver movimentos" on public.movimentos;
create policy "ver movimentos" on public.movimentos for select to authenticated
  using (usuario_id = auth.uid() or public.e_admin());

revoke execute on function public.saldo_de(uuid) from anon, authenticated;
revoke execute on function public.meu_saldo() from anon;
revoke execute on function public.carregar_carteira_demonstracao(numeric, text) from anon;
revoke execute on function public.pagar_pedido_com_saldo(uuid) from anon;
revoke execute on function public.solicitar_saque(numeric, text) from anon;
revoke execute on function public.marcar_saque_pago(uuid) from anon;
-- Por omissão o Postgres deixa qualquer um executar funções (PUBLIC): retirar nas que expõem saldos
revoke execute on function public.saldo_de(uuid) from public;

-- Pagamento de demonstração por Pix/cartão: agora recusa pedidos já pagos com uma mensagem clara
create or replace function public.pagar_pedido_demonstracao(p_pedido uuid, p_metodo text, p_cartao_final text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  ped public.pedidos;
  taxa numeric;
begin
  select * into ped from public.pedidos where id = p_pedido for update;
  if ped.id is null or ped.proprietario_id <> auth.uid() then raise exception 'Pedido não encontrado'; end if;
  if ped.estado not in ('aguardando', 'confirmado') then raise exception 'Este pedido não pode ser pago'; end if;
  if exists (select 1 from public.pagamentos where pedido_id = p_pedido) then raise exception 'Pedido já pago'; end if;
  if p_metodo not in ('pix', 'cartao') then raise exception 'Método inválido'; end if;
  select comissao into taxa from public.configuracoes;
  insert into public.pagamentos (pedido_id, metodo, cartao_final, valor, comissao, liquido_profissional)
  values (ped.id, p_metodo, case when p_metodo = 'cartao' then p_cartao_final end,
          ped.total, round(ped.total * taxa, 2), ped.total - round(ped.total * taxa, 2));
end $$;
