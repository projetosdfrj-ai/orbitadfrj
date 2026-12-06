-- Orbita: executar UMA vez em projeto Supabase de homologacao/novo.
-- Nomes prefixados para coexistir com outras aplicacoes. Operacao atomica.
begin;
create schema if not exists orbita_private;
revoke all on schema orbita_private from public;
grant usage on schema orbita_private to authenticated;
create table public.orbita_memberships (
 user_id uuid primary key references auth.users(id) on delete cascade,
 active boolean not null default true,
 created_at timestamptz not null default now()
);
alter table public.orbita_memberships enable row level security;
revoke all on public.orbita_memberships from anon, authenticated;
grant select on public.orbita_memberships to authenticated;
create policy membership_self on public.orbita_memberships for select to authenticated using(user_id=(select auth.uid()));
create function orbita_private.is_member() returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and exists(select 1 from public.orbita_memberships m where m.user_id=auth.uid() and m.active);
$$;
revoke all on function orbita_private.is_member() from public;
grant execute on function orbita_private.is_member() to authenticated;
create table public.orbita_profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 name text not null check(length(trim(name)) between 1 and 80),
 role text not null default '' check(length(role)<=100),
 bio text not null default '' check(length(bio)<=600),
 photo_path text,
 constraint profile_photo_owner check(photo_path is null or split_part(photo_path,'/',1)=id::text)
);
create table public.orbita_entries (
 id uuid primary key default gen_random_uuid(),
 author_id uuid not null references auth.users(id),
 title text not null check(length(trim(title)) between 1 and 120),
 content text not null check(length(trim(content)) between 1 and 20000),
 type text not null check(type in ('Ideia','Prompt','Referência','Dica','Pedido de ajuda')),
 category text not null default 'Outros' check(length(category)<=100),
 tool text not null default '' check(length(tool)<=50),
 tags text not null default '' check(length(tags)<=200),
 url text not null default '' check(url='' or url~*'^https?://'),
 status text not null default 'Ainda não usada' check(status in ('Ainda não usada','Disponível para desenvolver','Já deu certo','Para testar')),
 image_path text,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 constraint entry_image_owner check(image_path is null or split_part(image_path,'/',1)=author_id::text)
);
create table public.orbita_comments (
 id uuid primary key default gen_random_uuid(),
 entry_id uuid not null references public.orbita_entries(id) on delete cascade,
 author_id uuid not null references auth.users(id),
 body text not null check(length(trim(body)) between 1 and 3000),
 created_at timestamptz not null default now()
);
create table public.orbita_reactions (
 entry_id uuid not null references public.orbita_entries(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 kind text not null check(kind in ('rating','like','save','collaborate')),
 value integer not null,
 primary key(entry_id,user_id,kind),
 check((kind='rating' and value between 0 and 5) or (kind<>'rating' and value=1))
);
create index orbita_entries_author_idx on public.orbita_entries(author_id);
create index orbita_entries_created_idx on public.orbita_entries(created_at desc);
create index orbita_comments_entry_idx on public.orbita_comments(entry_id,created_at);
create index orbita_comments_author_idx on public.orbita_comments(author_id);
create index orbita_reactions_user_idx on public.orbita_reactions(user_id);
-- O autor e a data original sao imutaveis mesmo em chamadas diretas a API.
create function orbita_private.keep_entry_identity() returns trigger language plpgsql set search_path='' as $$
begin
 if new.id<>old.id or new.author_id<>old.author_id or new.created_at<>old.created_at then
  raise exception 'A autoria e a data original nao podem ser alteradas';
 end if;
 new.updated_at=now();return new;
end; $$;
revoke all on function orbita_private.keep_entry_identity() from public;
create trigger orbita_keep_entry_identity before update on public.orbita_entries for each row execute function orbita_private.keep_entry_identity();
-- Leitura da equipe autorizada. Escritas limitadas ao proprio usuario.
alter table public.orbita_profiles enable row level security;
alter table public.orbita_entries enable row level security;
alter table public.orbita_comments enable row level security;
alter table public.orbita_reactions enable row level security;
revoke all on public.orbita_profiles,public.orbita_entries,public.orbita_comments,public.orbita_reactions from anon,authenticated;
grant select,insert,update on public.orbita_profiles to authenticated;
grant select,insert,update,delete on public.orbita_entries to authenticated;
grant select,insert on public.orbita_comments to authenticated;
grant select,insert,update,delete on public.orbita_reactions to authenticated;
create policy profiles_read on public.orbita_profiles for select to authenticated using((select orbita_private.is_member()));
create policy profiles_insert on public.orbita_profiles for insert to authenticated with check((select orbita_private.is_member()) and id=(select auth.uid()));
create policy profiles_update on public.orbita_profiles for update to authenticated using((select orbita_private.is_member()) and id=(select auth.uid())) with check((select orbita_private.is_member()) and id=(select auth.uid()));
create policy entries_read on public.orbita_entries for select to authenticated using((select orbita_private.is_member()));
create policy entries_insert on public.orbita_entries for insert to authenticated with check((select orbita_private.is_member()) and author_id=(select auth.uid()));
create policy entries_update on public.orbita_entries for update to authenticated using((select orbita_private.is_member()) and author_id=(select auth.uid())) with check((select orbita_private.is_member()) and author_id=(select auth.uid()));
create policy entries_delete on public.orbita_entries for delete to authenticated using((select orbita_private.is_member()) and author_id=(select auth.uid()));
create policy comments_read on public.orbita_comments for select to authenticated using((select orbita_private.is_member()));
create policy comments_insert on public.orbita_comments for insert to authenticated with check((select orbita_private.is_member()) and author_id=(select auth.uid()));
-- Salvamentos individuais so sao visiveis ao dono; o RPC abaixo retorna apenas contagens.
create policy reactions_read on public.orbita_reactions for select to authenticated using((select orbita_private.is_member()) and (kind<>'save' or user_id=(select auth.uid())));
create policy reactions_insert on public.orbita_reactions for insert to authenticated with check((select orbita_private.is_member()) and user_id=(select auth.uid()));
create policy reactions_update on public.orbita_reactions for update to authenticated using((select orbita_private.is_member()) and user_id=(select auth.uid())) with check((select orbita_private.is_member()) and user_id=(select auth.uid()));
create policy reactions_delete on public.orbita_reactions for delete to authenticated using((select orbita_private.is_member()) and user_id=(select auth.uid()));
-- Agregacao protegida: sem identificacao dos usuarios que salvaram.
create function orbita_private.social() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if not orbita_private.is_member() then raise exception 'Acesso nao autorizado' using errcode='42501';end if;
 select coalesce(jsonb_object_agg(e.id::text,jsonb_build_object(
 'likes',(select count(*) from public.orbita_reactions r where r.entry_id=e.id and r.kind='like'),
 'saves',(select count(*) from public.orbita_reactions r where r.entry_id=e.id and r.kind='save'),
 'votes',(select count(*) from public.orbita_reactions r where r.entry_id=e.id and r.kind='rating'),
 'average',(select coalesce(avg(r.value),0) from public.orbita_reactions r where r.entry_id=e.id and r.kind='rating'),
 'rating',(select r.value from public.orbita_reactions r where r.entry_id=e.id and r.kind='rating' and r.user_id=auth.uid()),
 'saved',exists(select 1 from public.orbita_reactions r where r.entry_id=e.id and r.kind='save' and r.user_id=auth.uid()),
 'liked',exists(select 1 from public.orbita_reactions r where r.entry_id=e.id and r.kind='like' and r.user_id=auth.uid()),
 'collaborating',exists(select 1 from public.orbita_reactions r where r.entry_id=e.id and r.kind='collaborate' and r.user_id=auth.uid()),
 'comments',(select count(*) from public.orbita_comments c where c.entry_id=e.id),
 'collaborators',(select coalesce(jsonb_agg(jsonb_build_object('id',r.user_id,'name',coalesce(p.name,'Criativo da equipe'),'photo',null)), '[]'::jsonb) from public.orbita_reactions r left join public.orbita_profiles p on p.id=r.user_id where r.entry_id=e.id and r.kind='collaborate')
 )), '{}'::jsonb) into result from public.orbita_entries e;
 return result;
end; $$;
revoke all on function orbita_private.social() from public;
grant execute on function orbita_private.social() to authenticated;
create function public.orbita_social() returns jsonb language sql stable security invoker set search_path='' as $$ select orbita_private.social(); $$;
revoke all on function public.orbita_social() from public;
grant execute on function public.orbita_social() to authenticated;
-- Arquivos privados. Somente equipe le; cada usuario grava/exclui seu prefixo.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('orbita-images','orbita-images',false,8388608,array['image/jpeg','image/png','image/webp','image/gif']);
create policy orbita_images_read on storage.objects for select to authenticated using(bucket_id='orbita-images' and (select orbita_private.is_member()));
create policy orbita_images_insert on storage.objects for insert to authenticated with check(bucket_id='orbita-images' and (select orbita_private.is_member()) and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy orbita_images_delete on storage.objects for delete to authenticated using(bucket_id='orbita-images' and (select orbita_private.is_member()) and (storage.foldername(name))[1]=(select auth.uid())::text);
commit;
