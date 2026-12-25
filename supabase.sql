-- Run once in a new Supabase project after creating both Auth users.
create table public.members (
 id uuid primary key references auth.users(id),
 name text unique not null check (name in ('Mervil','Pia'))
);
alter table public.members enable row level security;
revoke all on public.members from anon, authenticated;
grant select on public.members to authenticated;
create policy "read own membership" on public.members for select to authenticated using(id=auth.uid());

create table public.journal (
 id int primary key check (id=1), revision int not null default 0,
 data jsonb not null default '{"entries":[],"cover":"/garden.webp","library":[]}'
);
insert into public.journal(id) values(1);
alter table public.journal enable row level security;
revoke all on public.journal from anon, authenticated;
grant select,update(data,revision) on public.journal to authenticated;
create policy "couple only" on public.journal for all to authenticated
using (exists(select from public.members)) with check (exists(select from public.members));
insert into storage.buckets(id,name,public,allowed_mime_types,file_size_limit)
values ('journal','journal',false,array['image/webp'],10485760);
create policy "couple media" on storage.objects for all to authenticated
using (bucket_id='journal' and exists(select from public.members))
with check (bucket_id='journal' and exists(select from public.members));
-- Replace both email addresses before executing.
insert into public.members(id,name)
select id,case email when 'mervil@example.com' then 'Mervil' else 'Pia' end
from auth.users where email in ('mervil@example.com','pia@example.com');
