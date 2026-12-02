# Publicar a nova versão (cores + Stripe + Neon)

A produção atual roda no Supabase. Esta versão troca banco, login e arquivos para o Neon, e os pagamentos para a Stripe. Siga a ordem e só troque a produção no passo 6.

## 1. Neon
1. Crie um projeto no Neon e ative o **Neon Auth** (cria o schema `neon_auth`).
2. Ative o **Object Storage** e crie os buckets `documentos`, `visitas` (privados) e `avatares` (leitura pública). O `neon.ts` já descreve isso.
3. Copie as variáveis para o `.env.local`:
   - `DATABASE_URL`, `DATABASE_URL_UNPOOLED`
   - `NEON_AUTH_BASE_URL`, `NEON_AUTH_COOKIE_SECRET`
   - `AWS_REGION`, `AWS_ENDPOINT_URL_S3`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` (credenciais do Object Storage)

## 2. Banco
Na raiz do projeto, por esta ordem:
```bash
npm install
node --env-file=.env.local scripts/aplicar-sql.mjs neon/schema.sql
node --env-file=.env.local scripts/aplicar-sql.mjs neon/stripe.sql
```

## 3. Stripe
1. `STRIPE_SECRET_KEY`: use a chave de **teste** (`sk_test_...`) até tudo funcionar.
2. Ative **Pix** e **cartão** em Settings → Payment methods, e o **Connect** (contas Express, Brasil).
3. Crie um webhook para `https://SEU-DOMINIO/api/stripe/webhook` com os eventos:
   `checkout.session.completed`, `checkout.session.async_payment_succeeded`,
   `checkout.session.expired`, `checkout.session.async_payment_failed`, `account.updated`.
   Copie o segredo para `STRIPE_WEBHOOK_SECRET`. Os eventos do Connect (`account.updated`) precisam de um segundo destino, do tipo "Contas conectadas", com o mesmo endereço. Junte os dois segredos separados por vírgula: `STRIPE_WEBHOOK_SECRET=whsec_AAA,whsec_BBB`.
   Para testar localmente: `stripe listen --forward-to localhost:3000/api/stripe/webhook`.

## 4. Outras variáveis
- `APP_URL` = endereço público (ex.: `https://zellositter.com.br`)
- `RESEND_API_KEY`, `EMAIL_FROM`

## 5. Testar localmente
```bash
npm run build && npm run start
```
Crie uma conta de proprietário e outra de profissional. Promova a sua conta a admin com
`node --env-file=.env.local scripts/promover-admin.mjs seu@email`. Depois aprove o profissional,
defina os preços, crie um pedido, pague com o cartão de teste `4242 4242 4242 4242`, aceite o pedido e
confira a carteira.

## 6. Produção
1. Coloque **todas** as variáveis acima no painel da hospedagem (ex.: Vercel → Settings → Environment Variables).
   As variáveis `NEXT_PUBLIC_SUPABASE_*` deixam de ser usadas.
2. Publique.
3. Só troque para a chave `sk_live_...` (e o webhook de produção) depois de um pagamento de teste completo.

## Atenção: contas existentes
As contas e os dados do Supabase **não passam sozinhos** para o Neon. As senhas também não podem ser copiadas,
porque os dois sistemas usam formatos diferentes. Se já existem usuários reais, eles terão de criar a conta de novo
(ou usar "esqueci a senha", se for configurado). Os pedidos, as verificações e a carteira antigos precisam de um
script de migração próprio.
