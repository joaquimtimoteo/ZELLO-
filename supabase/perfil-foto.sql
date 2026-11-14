-- =====================================================================
-- ZELLO — Foto de perfil
-- Executar DEPOIS do schema.sql e do carteira.sql. Pode ser executado de novo sem erro.
-- As fotos ficam no bucket público "avatares", em avatares/<id do usuário>/...
-- (público porque os proprietários veem a foto dos profissionais antes de contratar).
-- =====================================================================

alter table public.profiles add column if not exists foto_url text;

insert into storage.buckets (id, name, public) values ('avatares', 'avatares', true)
  on conflict (id) do update set public = true;

-- Cada usuário só envia, troca e apaga fotos na própria pasta
drop policy if exists "enviar foto de perfil" on storage.objects;
create policy "enviar foto de perfil" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatares' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "trocar foto de perfil" on storage.objects;
create policy "trocar foto de perfil" on storage.objects for update to authenticated
  using (bucket_id = 'avatares' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "apagar foto de perfil" on storage.objects;
create policy "apagar foto de perfil" on storage.objects for delete to authenticated
  using (bucket_id = 'avatares' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "ver fotos de perfil" on storage.objects;
create policy "ver fotos de perfil" on storage.objects for select to authenticated
  using (bucket_id = 'avatares');

-- A vista pública dos profissionais passa a incluir a foto (coluna acrescentada no fim)
create or replace view public.profissionais_disponiveis as
  select p.id, p.nome, p.bairro, p.servicos, p.experiencia, p.precos, p.disponibilidade,
         round(avg(a.nota), 1) as nota, count(a.nota)::int as avaliacoes,
         p.foto_url
    from public.profiles p
    join public.verificacoes v on v.profissional_id = p.id and v.estado = 'aprovado'
    left join public.avaliacoes a on a.profissional_id = p.id
   where p.tipo = 'profissional' and p.precos <> '{}'::jsonb
   group by p.id;

revoke all on public.profissionais_disponiveis from anon;
grant select on public.profissionais_disponiveis to authenticated;
