create table public.launches(
 mint text primary key, serial bigint unique not null, symbol text unique not null,
 name text not null, description text not null, image_uri text not null, metadata_uri text not null,
 creator text not null, signature text unique not null, proof text not null, public_key text not null,
 created_at timestamptz not null default now(), creator_fees numeric check (creator_fees>=0)
);
create table public.intents(
 mint text primary key, symbol text unique not null, payload jsonb not null,
 expires timestamptz not null default now()+interval '10 minutes'
);
revoke all on public.intents, public.launches from public, anon, authenticated;
grant select on public.launches to anon, authenticated;
grant all on public.launches, public.intents to service_role;
alter table public.launches enable row level security;
alter table public.intents enable row level security;
create policy read_registry on public.launches for select to anon, authenticated using(true);
create function public.reserve_launch(m text,s text,p jsonb) returns void language plpgsql set search_path = public as $$
begin
 perform pg_advisory_xact_lock(3477158);
 delete from public.intents where symbol=s and expires<now();
 if exists(select from public.launches where symbol=s) then raise exception 'Taken'; end if;
 insert into public.intents(mint,symbol,payload) values(m,s,p);
end $$;
create function public.commit_launch(m text,n bigint,sig text,pq text,pk text) returns boolean language plpgsql set search_path = public as $$
declare r public.intents;
begin
 perform pg_advisory_xact_lock(3477158);
 if exists(select from public.launches where mint=m) then return true; end if;
 select * into strict r from public.intents where mint=m;
 if n<>(select coalesce(max(serial),0)+1 from public.launches) then return false; end if;
 insert into public.launches(mint,serial,symbol,name,description,image_uri,metadata_uri,creator,signature,proof,public_key)
 values(m,n,r.symbol,r.payload->>'name',r.payload->>'description',r.payload->>'image_uri',r.payload->>'metadata_uri',r.payload->>'creator',sig,pq,pk);
 delete from public.intents where mint=m;
 return true;
end $$;
revoke execute on function public.reserve_launch(text,text,jsonb), public.commit_launch(text,bigint,text,text,text) from public,anon,authenticated;
grant execute on function public.reserve_launch(text,text,jsonb), public.commit_launch(text,bigint,text,text,text) to service_role;