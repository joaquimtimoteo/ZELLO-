# ZELLO — Contexto do projeto para assistentes de IA

> Ler este ficheiro antes de qualquer tarefa. Atualizado em 2026-12-03.
> Responsável: Joaquim Carlos Timóteo (dono do projeto; fala português, trabalha a partir de Moscovo).
> Nunca colar segredos (.env, chaves) em conversas nem em commits.

## 1. O que é
Plataforma web que liga **proprietários** que vão viajar a **profissionais verificados** que cuidam da casa
(visitas, plantas, animais, limpeza, etc.) em **Belo Horizonte**. Domínio: https://www.zellositter.com.br
(também https://zellositter.com.br). Interface em **português do Brasil**; comentários do código em português de Portugal.

Tipos de conta: `proprietario`, `profissional`, `admin` (admin só por script, nunca pelo cadastro).

Fluxo principal:
1. Profissional cria conta → envia documento (RG/CNH) → admin aprova → define preços e dias disponíveis.
2. Proprietário cria pedido (período de ausência + cuidados + dados da casa) → total calculado pela BD.
3. Proprietário paga (Stripe Checkout: Pix ou cartão, ou saldo da carteira).
4. Profissional aceita (ganho líquido entra retido na carteira até ao fim do período) ou recusa (reembolso).
5. Profissional regista visitas (nota + foto); proprietário avalia (1–5).
6. Profissional pede saque por Pix; admin marca como pago (manual).

Comissão: 15% (em `public.configuracoes.comissao` na BD **e** em `lib/financeiro.ts` só para textos — manter iguais).

Serviços (slugs em `lib/catalogo.ts`): acompanhamento, jardinagem, organizacao, veiculos, pets, reparos, limpeza.

## 2. Stack
- **Next.js 16.4.6** (App Router, Turbopack, `cacheComponents`, React 19.3). ATENÇÃO: versão nova com mudanças;
  ver `AGENTS.md` e `node_modules/next/dist/docs/`. `proxy.ts` substitui o antigo `middleware.ts`.
- **Tailwind 4**. Regras visuais obrigatórias em `DESIGN.md` (paleta petróleo/grafite/off-white/champagne/sálvia,
  sem degradês, sem emojis, sem neon, etc.).
- **Neon** (projeto `DATABSE`, id `little-fog-51496162`, branch `production` = `br-curly-bird-begcxq80`,
  região AWS us-east-2, plano Free):
  - Postgres (`@neondatabase/serverless`, `lib/db.ts` → `consulta(sql, params)`).
  - **Better Auth gerido pelo Neon** (`@neon/auth`), utilizadores em `neon_auth."user"`. `lib/auth/server.ts`.
  - **Object Storage** (S3) com buckets `documentos` e `visitas` (privados) e `avatares` (leitura pública).
  - Configuração declarativa em `neon.ts` (não reescrever). `.neon` liga a pasta ao projeto.
- **Stripe**: Checkout com Pix e cartão (`lib/cobrancas.ts`, `app/api/stripe/webhook/route.ts`). Em modo teste (`sk_test_`).
  Stripe Connect começado (`app/actions/recebimento.ts`, tabelas `contas_recebimento`, `repasses`) mas **não usado**.
- **Resend** para e-mails (`lib/email/`).
- Alojamento: **Vercel**.

## 3. Mapa do código
| Caminho | Conteúdo |
|---|---|
| `app/page.tsx`, `app/servicos/` | Site público |
| `app/cadastro/{proprietario,profissional}`, `app/entrar` | Cadastro e login (client components que chamam server actions) |
| `app/painel/*` | Área privada (ausência, pedido/novo, pagamento, carteira, perfil, verificacao, visita) |
| `app/admin` | Administração (verificações, pedidos, saques, receita) |
| `app/actions/*.ts` | Server actions: `conta`, `pedidos`, `pagamentos`, `carteira`, `recebimento` |
| `app/api/documentos` | Upload dos documentos do profissional (bucket privado) |
| `app/api/stripe/webhook` | Webhook da Stripe |
| `lib/auth/sessao.ts` | `usuarioAtual()` / `exigirUsuario()` — o id do utilizador vem SEMPRE da sessão |
| `lib/sessao.ts`, `lib/pedidos.ts`, `lib/carteira.ts` | Tipos + reexportação das server actions |
| `neon/schema.sql`, `neon/stripe.sql` | Esquema e regras de negócio em funções Postgres (idempotentes) |
| `supabase/` | Legado da versão antiga (Supabase). Não usar |
| `scripts/` | Utilitários (ver secção 6) |

Regras importantes da BD (`neon/schema.sql`): sem RLS; o servidor passa o id da sessão às funções.
Funções: `calcular_pedido` (trigger, calcula total), `pagar_pedido_com_saldo`, `responder_pedido`, `solicitar_saque`,
`marcar_saque_pago`, `enviar_verificacao`, `decidir_verificacao`, `confirmar_cobranca`, `expirar_cobranca`, `saldo_de`.
`public.profiles.id` tem FK para `neon_auth."user"(id)` → **a app e o Better Auth têm de usar o mesmo branch/BD**.

## 4. Variáveis de ambiente (nomes apenas)
`DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `NEON_AUTH_BASE_URL`, `NEON_AUTH_COOKIE_SECRET` (≥ 32 caracteres, definido pela app),
`AWS_REGION`, `AWS_ENDPOINT_URL_S3`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `STRIPE_SECRET_KEY`,
`STRIPE_WEBHOOK_SECRET`, `APP_URL`, `RESEND_API_KEY`, `EMAIL_FROM`.
Locais em `.env.local` (git-ignorado). Na Vercel: marcar **Production** (e **Preview** se houver deploys de branch).
Não copiar o `.env.local` inteiro para a Vercel: `APP_URL` local é localhost.

## 5. Histórico e estado atual (2026-12-03)
- Migração Supabase → Neon + Stripe concluída no código (`PUBLICAR.md` tem o passo a passo).
- 2026-12-02/03 — problemas de cadastro resolvidos:
  1. `[auth] erro: feature_not_supported Invalid origin` → o Better Auth não estava ativo neste branch e o domínio
     não estava nos domínios de confiança. Corrigido com `neon link` + `neon deploy` (ativou Neon Auth e os 3 buckets)
     e `neon neon-auth domain add https://zellositter.com.br` e `https://www.zellositter.com.br`.
  2. `profiles_id_fkey` / "User already exists" → a Vercel usava um `DATABASE_URL` de outra BD. Corrigido ao copiar
     as variáveis do `.env.local` para a Vercel e fazer redeploy. Utilizadores órfãos apagados com
     `delete from neon_auth."user" where email = '...'`.
  3. Build: `Missing required config: cookies.secret` → faltava `NEON_AUTH_COOKIE_SECRET` na Vercel.
  4. `Failed to find Server Action` → página aberta de um deploy antigo; recarregar (Cmd+Shift+R).
  5. Ao testar duas contas no mesmo navegador, a sessão da primeira interfere: usar janela anónima para a segunda.
- **Funciona em produção**: cadastro e login de proprietário e de profissional.
  Contas de teste: `joaquimcarltimoteo@gmail.com` (proprietario, promovida a **admin**) e
  `joaquimcarlostimoteo14@gmail.com` (profissional "TESTE").
- Favicon: trocado o ícone padrão por um "Z" nas cores da marca (`app/favicon.ico`, `app/icon.png`, `app/apple-icon.png`);
  removido o bloco `icons` de `app/layout.tsx` (o Next usa os ficheiros por convenção).
- Contas antigas (Supabase / Better Auth anterior) **não** foram migradas.
- Próximo passo: testar o fluxo completo (verificação → aprovação no /admin → preços → pedido → pagamento com cartão
  de teste 4242 4242 4242 4242 → aceitar → carteira).

## 6. Comandos úteis (na pasta do projeto)
```bash
npm run dev                                                    # local em http://localhost:3000
node --env-file=.env.local scripts/aplicar-sql.mjs neon/schema.sql   # idempotente; depois neon/stripe.sql
node --env-file=.env.local scripts/promover-admin.mjs email@x.com
node --env-file=.env.local scripts/ver-contas.mjs              # também: ver-dados, ver-pedidos, ver-schema, ver-auth
node --env-file=.env.local scripts/testar-email.mjs email@x.com
neon link --project-id little-fog-51496162 --branch production --no-env-pull -y
neon deploy --project-id little-fog-51496162
neon neon-auth domain list --project-id little-fog-51496162
vercel --prod
```
SQL de diagnóstico (Neon → SQL Editor):
```sql
select u.email, p.tipo, p.nome from neon_auth."user" u left join public.profiles p on p.id = u.id order by u."createdAt" desc;
```
Nota: a partir da Rússia, GitHub/Neon/Vercel podem falhar sem VPN ("Could not reach the Neon API").

## 7. Problemas conhecidos (por corrigir, por prioridade)
**Críticos (antes de `sk_live_`):**
1. Carteira como via de saque: depósito por cartão fica disponível e qualquer conta pode sacar por Pix
   (`solicitar_saque` não verifica tipo nem origem) → risco de fraude com cartões roubados.
   Corrigir: saque só para profissionais e só de `recebimento`.
2. Reembolso não atómico: `responder_pedido` marca `reembolsado_em` antes de `reembolsarPedido` chamar a Stripe;
   falha a meio = sem reembolso ou reembolso duplo. Corrigir com estado pendente + webhook `charge.refunded`.
3. Pedidos pagos podem ficar eternamente em `aguardando`; não há cancelamento nem prazo; `inicio` pode ser passado;
   `disponibilidade` e sobreposições não são verificadas.

**Altos:**
4. `casa.acesso` (onde está a chave, alarme) é enviado ao profissional antes de o pedido estar pago/confirmado.
5. Webhook: o registo em `eventos_stripe` antes de processar pode perder eventos em timeout; faltam
   `charge.dispute.created` e `charge.refunded`.
6. `/api/documentos` aceita até 6×4 MB num pedido; a Vercel limita ~4,5 MB. Usar `urlEnvio` (upload pré-assinado).
7. `sincronizarRecebimento` exportada num ficheiro `"use server"` (chamável sem sessão); `iniciarRecebimento` sem
   verificação de tipo; Stripe Connect por terminar.

**Médios / qualidade:**
- Páginas `/entrar` e `/cadastro/*` sem `try/catch` à volta da server action → botão fica preso em "a carregar" quando
  o servidor falha (ver logs da Vercel). Correção já indicada, por aplicar.
- Sem testes (prioridade: testes SQL das funções de dinheiro); sem migrações versionadas.
- Painel todo em client components com `useEffect` (6 erros ESLint `set-state-in-effect`); `tsc` passa limpo.
- Mensagem de erro de login: `mensagem()` em `app/actions/conta.ts` traduz qualquer "invalid" para
  "E-mail ou senha incorretos" (escondeu o "Invalid origin").
- Restos a limpar: pasta `supabase/`, comentários "Supabase" em `app/admin/page.tsx`, README padrão,
  código morto (`cartaoValido`, `validadeValida`, `formatarCartao`).

## 8. Como trabalhar neste projeto
- Responder em português. Explicar passos concretos com comandos prontos a copiar.
- Nunca pedir nem mostrar valores de segredos; para comparar variáveis, mostrar só o host ou o comprimento.
- Regras de negócio e dinheiro ficam na BD (funções SQL com `for update`), não no cliente.
- Seguir `DESIGN.md` em qualquer alteração visual.
