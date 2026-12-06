-- Promove o PRIMEIRO admin (os proximos sao promovidos pelo proprio painel).
-- Substituir o email abaixo e executar pelo TI, depois do 05-admin.sql.
do $$
declare target uuid;
begin
 select id into target from auth.users where lower(email)=lower('TROCAR@EMPRESA.COM');
 if target is null then raise exception 'Usuario nao encontrado no Auth. Crie/convide antes.';end if;
 insert into public.orbita_memberships(user_id,active,is_admin) values(target,true,true)
 on conflict(user_id) do update set active=true, is_admin=true;
end; $$;
