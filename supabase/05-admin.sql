-- Orbita: painel de admin. Executar UMA vez, depois do 01-instalar.sql.
-- Nao usa chave secreta: tudo roda com a sessao do proprio admin, e cada
-- funcao confere no banco se quem chama e admin ativo.
-- Depois de executar, promova o primeiro admin com 06-promover-admin.sql.
begin;

-- 1. Papel de admin --------------------------------------------------------
alter table public.orbita_memberships add column is_admin boolean not null default false;

create function orbita_private.is_admin() returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and exists(select 1 from public.orbita_memberships m where m.user_id=auth.uid() and m.active and m.is_admin);
$$;
revoke all on function orbita_private.is_admin() from public;
grant execute on function orbita_private.is_admin() to authenticated;

create function orbita_private.require_admin() returns void language plpgsql stable security definer set search_path='' as $$
begin
 if not orbita_private.is_admin() then raise exception 'Somente administradores.' using errcode='42501'; end if;
end; $$;
revoke all on function orbita_private.require_admin() from public;

-- 2. Convites: e-mails pre-aprovados ----------------------------------------
-- A conta continua sendo criada pelo TI no Supabase Auth; quando ela nasce
-- com um e-mail convidado, o acesso e liberado automaticamente.
create table public.orbita_invites (
 email text primary key check(email=lower(trim(email)) and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
 is_admin boolean not null default false,
 invited_by uuid references auth.users(id) on delete set null,
 created_at timestamptz not null default now()
);
alter table public.orbita_invites enable row level security;
revoke all on public.orbita_invites from anon, authenticated;

create function orbita_private.accept_invite() returns trigger language plpgsql security definer set search_path='' as $$
declare inv public.orbita_invites;
begin
 select * into inv from public.orbita_invites where email=lower(new.email);
 if found then
  insert into public.orbita_memberships(user_id,active,is_admin) values(new.id,true,inv.is_admin)
  on conflict(user_id) do update set active=true, is_admin=excluded.is_admin;
  delete from public.orbita_invites where email=inv.email;
 end if;
 return new;
end; $$;
revoke all on function orbita_private.accept_invite() from public;
create trigger orbita_accept_invite after insert on auth.users for each row execute function orbita_private.accept_invite();

-- 3. Moderacao: admin exclui qualquer card, comentario e imagem -------------
grant delete on public.orbita_comments to authenticated;
create policy entries_admin_delete on public.orbita_entries for delete to authenticated using((select orbita_private.is_admin()));
create policy comments_admin_delete on public.orbita_comments for delete to authenticated using((select orbita_private.is_admin()));
create policy orbita_images_admin_delete on storage.objects for delete to authenticated using(bucket_id='orbita-images' and (select orbita_private.is_admin()));

-- 4. Funcoes do painel -------------------------------------------------------
create function public.orbita_admin_users() returns table(
 id uuid, email text, name text, role text, photo_path text, active boolean, is_admin boolean,
 member boolean, created_at timestamptz, last_sign_in_at timestamptz, entries bigint, comments bigint
) language plpgsql stable security definer set search_path='' as $$
begin
 perform orbita_private.require_admin();
 return query
 select u.id, u.email::text, p.name, p.role, p.photo_path, coalesce(m.active,false), coalesce(m.is_admin,false),
  m.user_id is not null, u.created_at, u.last_sign_in_at,
  (select count(*) from public.orbita_entries e where e.author_id=u.id),
  (select count(*) from public.orbita_comments c where c.author_id=u.id)
 from auth.users u
 left join public.orbita_memberships m on m.user_id=u.id
 left join public.orbita_profiles p on p.id=u.id
 order by coalesce(m.active,false) desc, lower(coalesce(p.name,u.email));
end; $$;

create function public.orbita_admin_set_active(target uuid, value boolean) returns void language plpgsql volatile security definer set search_path='' as $$
begin
 perform orbita_private.require_admin();
 if target=auth.uid() and not value then raise exception 'Voce nao pode inativar a propria conta.'; end if;
 if not exists(select 1 from auth.users where id=target) then raise exception 'Usuario nao encontrado.'; end if;
 insert into public.orbita_memberships(user_id,active) values(target,value)
 on conflict(user_id) do update set active=value;
 -- inativar derruba as sessoes abertas (o token atual expira em ate 1h, e o RLS ja bloqueia)
 if not value then delete from auth.sessions where user_id=target; end if;
end; $$;

create function public.orbita_admin_set_admin(target uuid, value boolean) returns void language plpgsql volatile security definer set search_path='' as $$
begin
 perform orbita_private.require_admin();
 if target=auth.uid() and not value then raise exception 'Voce nao pode remover o proprio papel de admin.'; end if;
 update public.orbita_memberships set is_admin=value where user_id=target and active;
 if not found then raise exception 'Libere o acesso do usuario antes de torna-lo admin.'; end if;
end; $$;

create function public.orbita_admin_invite(address text, admin boolean default false) returns text language plpgsql volatile security definer set search_path='' as $$
declare clean text := lower(trim(address)); target uuid;
begin
 perform orbita_private.require_admin();
 if clean !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'E-mail invalido.'; end if;
 select id into target from auth.users where lower(email)=clean;
 if target is not null then
  insert into public.orbita_memberships(user_id,active,is_admin) values(target,true,admin)
  on conflict(user_id) do update set active=true, is_admin=public.orbita_memberships.is_admin or admin;
  return 'liberado';
 end if;
 insert into public.orbita_invites(email,is_admin,invited_by) values(clean,admin,auth.uid())
 on conflict(email) do update set is_admin=excluded.is_admin, invited_by=excluded.invited_by, created_at=now();
 return 'convite';
end; $$;

create function public.orbita_admin_invites() returns setof public.orbita_invites language plpgsql stable security definer set search_path='' as $$
begin
 perform orbita_private.require_admin();
 return query select * from public.orbita_invites order by created_at desc;
end; $$;

create function public.orbita_admin_cancel_invite(address text) returns void language plpgsql volatile security definer set search_path='' as $$
begin
 perform orbita_private.require_admin();
 delete from public.orbita_invites where email=lower(trim(address));
end; $$;

create function public.orbita_admin_comments() returns table(id uuid, entry_id uuid, entry_title text, author_id uuid, author text, body text, created_at timestamptz)
language plpgsql stable security definer set search_path='' as $$
begin
 perform orbita_private.require_admin();
 return query select c.id, c.entry_id, e.title, c.author_id, coalesce(p.name,'Criativo da equipe'), c.body, c.created_at
 from public.orbita_comments c join public.orbita_entries e on e.id=c.entry_id left join public.orbita_profiles p on p.id=c.author_id
 order by c.created_at desc limit 500;
end; $$;

create function public.orbita_admin_metrics() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 perform orbita_private.require_admin();
 return jsonb_build_object(
  'users', (select jsonb_build_object(
     'total', count(*),
     'active', count(*) filter (where m.active),
     'inactive', count(*) filter (where m.user_id is not null and not m.active),
     'pending', count(*) filter (where m.user_id is null),
     'admins', count(*) filter (where m.active and m.is_admin),
     'seen30', count(*) filter (where m.active and u.last_sign_in_at > now()-interval '30 days'))
   from auth.users u left join public.orbita_memberships m on m.user_id=u.id),
  'invites', (select count(*) from public.orbita_invites),
  'entries', (select count(*) from public.orbita_entries),
  'comments', (select count(*) from public.orbita_comments),
  'reactions', (select jsonb_build_object(
     'likes', count(*) filter (where kind='like'), 'saves', count(*) filter (where kind='save'),
     'ratings', count(*) filter (where kind='rating'), 'collaborations', count(*) filter (where kind='collaborate'))
   from public.orbita_reactions),
  'byType', (select coalesce(jsonb_object_agg(type,n),'{}'::jsonb) from (select type, count(*) n from public.orbita_entries group by type) t),
  'byStatus', (select coalesce(jsonb_object_agg(status,n),'{}'::jsonb) from (select status, count(*) n from public.orbita_entries group by status) t),
  'byMonth', (select coalesce(jsonb_agg(jsonb_build_object('month',to_char(mo,'YYYY-MM'),'entries',
       (select count(*) from public.orbita_entries e where date_trunc('month',e.created_at)=mo),'comments',
       (select count(*) from public.orbita_comments c where date_trunc('month',c.created_at)=mo)) order by mo),'[]'::jsonb)
     from generate_series(date_trunc('month',now())-interval '11 months', date_trunc('month',now()), interval '1 month') mo),
  'topContributors', (select coalesce(jsonb_agg(x),'[]'::jsonb) from (
     select coalesce(p.name,'Criativo da equipe') name, count(*) entries from public.orbita_entries e
     left join public.orbita_profiles p on p.id=e.author_id group by p.name, e.author_id order by count(*) desc limit 5) x),
  'topRated', (select coalesce(jsonb_agg(x),'[]'::jsonb) from (
     select e.title, e.type, round(avg(r.value)::numeric,1) average, count(*) votes from public.orbita_entries e
     join public.orbita_reactions r on r.entry_id=e.id and r.kind='rating' group by e.id order by avg(r.value) desc, count(*) desc limit 5) x)
 );
end; $$;

do $$ declare f text; begin
 foreach f in array array['orbita_admin_users()','orbita_admin_set_active(uuid,boolean)','orbita_admin_set_admin(uuid,boolean)',
  'orbita_admin_invite(text,boolean)','orbita_admin_invites()','orbita_admin_cancel_invite(text)','orbita_admin_comments()','orbita_admin_metrics()'] loop
  execute format('revoke all on function public.%s from public, anon', f);
  execute format('grant execute on function public.%s to authenticated', f);
 end loop;
end $$;

commit;
