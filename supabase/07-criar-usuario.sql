-- Orbita: criacao local de usuarios pelo admin, sem e-mail. Executar UMA vez,
-- depois do 05-admin.sql. O admin cria a conta com senha temporaria; a pessoa
-- e obrigada a trocar a senha no primeiro acesso.
-- Nao usa chave secreta: a funcao roda com a sessao do admin e confere no banco
-- se ele e admin ativo antes de gravar no Supabase Auth.
begin;

alter table public.orbita_memberships add column must_change_password boolean not null default false;

-- Senha temporaria: 16 caracteres sem simbolos ambiguos (0/O, 1/l/I), com
-- maiuscula, minuscula e numero garantidos, gerados com bytes aleatorios.
create function orbita_private.temp_password() returns text language plpgsql volatile set search_path='' as $$
declare
 sets text[] := array['ABCDEFGHJKLMNPQRSTUVWXYZ','abcdefghijkmnpqrstuvwxyz','23456789'];
 alphabet text := sets[1]||sets[2]||sets[3];
 b bytea := extensions.gen_random_bytes(16); pw text := ''; i int;
begin
 for i in 0..15 loop
  pw := pw || case when i<3 then substr(sets[i+1], 1+get_byte(b,i)%length(sets[i+1]), 1)
                   else substr(alphabet, 1+get_byte(b,i)%length(alphabet), 1) end;
 end loop;
 -- embaralha para as 3 classes garantidas nao ficarem sempre no inicio
 return (select string_agg(c,'' order by extensions.gen_random_uuid()) from regexp_split_to_table(pw,'') c);
end; $$;
revoke all on function orbita_private.temp_password() from public;

create function public.orbita_admin_create_user(address text, admin boolean default false) returns jsonb
language plpgsql volatile security definer set search_path='' as $$
declare clean text := lower(trim(address)); uid uuid := extensions.gen_random_uuid(); pw text;
begin
 perform orbita_private.require_admin();
 if clean !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'E-mail invalido.'; end if;
 if exists(select 1 from auth.users where lower(email)=clean) then
  raise exception 'Ja existe uma conta com este e-mail. Use Liberar ou Reativar na lista.';
 end if;
 pw := orbita_private.temp_password();
 insert into auth.users(instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,
  created_at,updated_at,confirmation_token,recovery_token,email_change_token_new,email_change)
 values('00000000-0000-0000-0000-000000000000',uid,'authenticated','authenticated',clean,extensions.crypt(pw,extensions.gen_salt('bf')),now(),
  '{"provider":"email","providers":["email"]}','{}',now(),now(),'','','','');
 insert into auth.identities(user_id,provider_id,provider,identity_data,created_at,updated_at)
 values(uid,uid::text,'email',jsonb_build_object('sub',uid::text,'email',clean,'email_verified',true),now(),now());
 insert into public.orbita_memberships(user_id,active,is_admin,must_change_password) values(uid,true,admin,true)
 on conflict(user_id) do update set active=true, is_admin=excluded.is_admin, must_change_password=true;
 delete from public.orbita_invites where email=clean;
 -- a senha so existe nesta resposta: nao fica gravada em texto em lugar nenhum
 return jsonb_build_object('email',clean,'password',pw);
end; $$;
revoke all on function public.orbita_admin_create_user(text,boolean) from public, anon;
grant execute on function public.orbita_admin_create_user(text,boolean) to authenticated;

-- Quando a pessoa troca a senha (pelo Supabase Auth), a obrigacao some sozinha.
create function orbita_private.password_changed() returns trigger language plpgsql security definer set search_path='' as $$
begin
 update public.orbita_memberships set must_change_password=false where user_id=new.id and must_change_password;
 return new;
end; $$;
revoke all on function orbita_private.password_changed() from public;
create trigger orbita_password_changed after update of encrypted_password on auth.users
 for each row when (old.encrypted_password is distinct from new.encrypted_password) execute function orbita_private.password_changed();

commit;
