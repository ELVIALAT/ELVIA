-- Storage buckets ('cvs' privado y 'tenant-logos' público) + policies RLS para storage.objects.
-- Cada usuario autenticado SOLO puede leer/escribir/actualizar/borrar archivos dentro de su propia carpeta `${auth.uid()}/...` en el bucket `cvs`.

insert into storage.buckets (id, name, public, file_size_limit)
values
  ('cvs', 'cvs', false, 10485760),
  ('tenant-logos', 'tenant-logos', true, 5242880)
on conflict (id) do nothing;

-- Bucket privado `cvs`: aislamiento estricto por user_id en el primer segmento del path
drop policy if exists "cvs_select_own" on storage.objects;
create policy "cvs_select_own" on storage.objects
  for select to authenticated
  using (bucket_id = 'cvs' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "cvs_insert_own" on storage.objects;
create policy "cvs_insert_own" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'cvs' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "cvs_update_own" on storage.objects;
create policy "cvs_update_own" on storage.objects
  for update to authenticated
  using (bucket_id = 'cvs' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'cvs' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "cvs_delete_own" on storage.objects;
create policy "cvs_delete_own" on storage.objects
  for delete to authenticated
  using (bucket_id = 'cvs' and (storage.foldername(name))[1] = auth.uid()::text);

-- Bucket público `tenant-logos`: lectura pública (subida solo vía service_role desde Super Admin)
drop policy if exists "tenant_logos_public_read" on storage.objects;
create policy "tenant_logos_public_read" on storage.objects
  for select to public
  using (bucket_id = 'tenant-logos');
