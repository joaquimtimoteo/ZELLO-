create table if not exists contas_recebimento (
  profissional      uuid primary key references profiles(id) on delete cascade,
  stripe_account_id text not null unique,
  estado            text not null default 'pendente' check (estado in ('pendente','ativo')),
  criado_em         timestamptz not null default now(),
  atualizado_em     timestamptz not null default now()
);

create table if not exists eventos_stripe (
  id          text primary key,
  tipo        text not null,
  recebido_em timestamptz not null default now()
);

create table if not exists repasses (
  id                 uuid primary key default gen_random_uuid(),
  pedido             uuid not null,
  profissional       uuid not null references profiles(id),
  valor_centavos     integer not null check (valor_centavos > 0),
  estado             text not null default 'pendente'
                     check (estado in ('pendente','processando','pago','falhou')),
  stripe_transfer_id text unique,
  criado_em          timestamptz not null default now()
);
create unique index if not exists repasses_um_por_pedido on repasses (pedido);

-- =====================================================================
-- Cobranças pela Stripe (Checkout com Pix e cartão)
-- Cada sessão de Checkout é uma cobrança: paga um pedido ou deposita saldo na carteira.
-- A confirmação vem do webhook (ou do regresso do cliente) e é idempotente.
-- =====================================================================

create table if not exists public.cobrancas (
  sessao_id      text primary key,               -- id da sessão de Checkout (cs_...)
  usuario_id     uuid not null references public.profiles (id) on delete cascade,
  tipo           text not null check (tipo in ('pedido', 'carga')),
  pedido_id      uuid references public.pedidos (id) on delete set null,
  valor          numeric(10, 2) not null check (valor > 0),
  estado         text not null default 'aberta' check (estado in ('aberta', 'paga', 'expirada')),
  url            text,
  expira_em      timestamptz,
  metodo         text check (metodo in ('pix', 'cartao')),
  payment_intent text unique,
  criado_em      timestamptz not null default now(),
  pago_em        timestamptz,
  check (tipo = 'carga' or pedido_id is not null)
);
create index if not exists cobrancas_usuario on public.cobrancas (usuario_id, criado_em desc);
create index if not exists cobrancas_pedido_aberta on public.cobrancas (pedido_id) where estado = 'aberta';

-- Liga cada pagamento de pedido à cobrança que o pagou (para reembolsar na Stripe)
alter table public.pagamentos add column if not exists cobranca text references public.cobrancas (sessao_id);

-- Confirma uma cobrança paga. Devolve o que foi feito:
--   'pedido'        → pedido marcado como pago
--   'carga'         → saldo depositado na carteira
--   'credito'       → o pedido já estava pago ou cancelado; o valor vira saldo na carteira
--   'ja_processada' → nada a fazer (evento repetido)
create or replace function public.confirmar_cobranca(
  p_sessao text, p_valor_pago numeric, p_metodo text, p_cartao_final text, p_payment_intent text
)
returns text language plpgsql as $$
declare
  cob public.cobrancas;
  ped public.pedidos;
  taxa numeric;
begin
  select * into cob from public.cobrancas where sessao_id = p_sessao for update;
  if cob.sessao_id is null then raise exception 'Cobrança desconhecida'; end if;
  if cob.estado = 'paga' then return 'ja_processada'; end if;
  if p_valor_pago is distinct from cob.valor then raise exception 'Valor pago diferente do cobrado'; end if;
  if p_metodo not in ('pix', 'cartao') then raise exception 'Método inválido'; end if;

  update public.cobrancas
     set estado = 'paga', pago_em = now(), metodo = p_metodo, payment_intent = p_payment_intent
   where sessao_id = p_sessao;

  if cob.tipo = 'carga' then
    insert into public.movimentos (usuario_id, tipo, valor, descricao)
    values (cob.usuario_id, 'carga', cob.valor,
            case p_metodo when 'pix' then 'Depósito por Pix' else 'Depósito por cartão' end);
    return 'carga';
  end if;

  select * into ped from public.pedidos where id = cob.pedido_id for update;
  if ped.id is not null
     and ped.estado in ('aguardando', 'confirmado')
     and not exists (select 1 from public.pagamentos where pedido_id = ped.id) then
    select comissao into taxa from public.configuracoes;
    insert into public.pagamentos (pedido_id, metodo, cartao_final, valor, comissao, liquido_profissional, cobranca)
    values (ped.id, p_metodo,
            case when p_metodo = 'cartao' and p_cartao_final ~ '^\d{4}$' then p_cartao_final end,
            cob.valor, round(cob.valor * taxa, 2), cob.valor - round(cob.valor * taxa, 2), cob.sessao_id);
    return 'pedido';
  end if;

  -- Pago duas vezes, ou o pedido foi recusado/cancelado entretanto: o dinheiro não se perde
  insert into public.movimentos (usuario_id, tipo, valor, pedido_id, descricao)
  values (cob.usuario_id, 'carga', cob.valor, cob.pedido_id, 'Crédito de pagamento não utilizado');
  return 'credito';
end $$;

create or replace function public.expirar_cobranca(p_sessao text)
returns void language sql as $$
  update public.cobrancas set estado = 'expirada' where sessao_id = p_sessao and estado = 'aberta'
$$;

-- Os pagamentos de demonstração deixam de existir
drop function if exists public.pagar_pedido_demonstracao(uuid, uuid, text, text);
drop function if exists public.carregar_carteira_demonstracao(uuid, numeric, text);
