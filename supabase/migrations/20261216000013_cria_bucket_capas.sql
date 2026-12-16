-- Bucket privado das capas. Só WebP de até 2 MB (o servidor reprocessa tudo).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('capas', 'capas', false, 2097152, array['image/webp'])
on conflict (id) do update
  set public = false, file_size_limit = 2097152, allowed_mime_types = array['image/webp'];

-- Políticas pela primeira pasta do caminho (<grupo_id>/<uuid>.webp).
drop policy if exists capas_select_membro on storage.objects;
create policy capas_select_membro on storage.objects for select to authenticated
  using (bucket_id = 'capas' and privado.eh_membro(privado.pasta_uuid(name)));
drop policy if exists capas_insert_organizador on storage.objects;
create policy capas_insert_organizador on storage.objects for insert to authenticated
  with check (bucket_id = 'capas' and privado.eh_organizador(privado.pasta_uuid(name)));
drop policy if exists capas_update_organizador on storage.objects;
create policy capas_update_organizador on storage.objects for update to authenticated
  using (bucket_id = 'capas' and privado.eh_organizador(privado.pasta_uuid(name)))
  with check (bucket_id = 'capas' and privado.eh_organizador(privado.pasta_uuid(name)));
drop policy if exists capas_delete_organizador on storage.objects;
create policy capas_delete_organizador on storage.objects for delete to authenticated
  using (bucket_id = 'capas' and privado.eh_organizador(privado.pasta_uuid(name)));
