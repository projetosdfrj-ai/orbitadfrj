-- Verificacao pos-instalacao pelo TI. Nenhum conteudo de usuario e retornado.
select schemaname,tablename,rowsecurity from pg_tables
where schemaname='public' and tablename like 'orbita_%' order by tablename;
select id,public,file_size_limit,allowed_mime_types from storage.buckets where id='orbita-images';
select tablename,policyname,cmd,roles from pg_policies where tablename like 'orbita_%' or policyname like 'orbita_images_%' order by tablename,policyname;
select count(*) as usuarios_liberados from public.orbita_memberships where active;
