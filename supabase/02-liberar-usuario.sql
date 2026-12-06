-- 1. Convidar/criar o usuario no Supabase Auth (Dashboard > Authentication > Users).
-- 2. Substituir o email abaixo pelo email aprovado e executar.
-- Nao automatiza convites nem envia emails.
do $$
declare target uuid;
begin
 select id into target from auth.users where lower(email)=lower('TROCAR@EMPRESA.COM');
 if target is null then raise exception 'Usuario nao encontrado no Auth. Crie/convide antes.';end if;
 insert into public.orbita_memberships(user_id,active) values(target,true)
 on conflict(user_id) do update set active=true;
end; $$;
