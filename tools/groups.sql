-- Movie groups: shared watch list, past picks and the three at a time game. Everything goes through these functions
create table public.mg_groups(code text primary key, name text not null, game jsonb, shown jsonb not null default '{}', rev int not null default 1, created_at timestamptz not null default now(), active_at timestamptz not null default now());
create table public.mg_people(id uuid primary key default gen_random_uuid(), code text not null references public.mg_groups on delete cascade, token text not null, name text not null, data jsonb not null default '{}', dv int not null default 0, joined_at timestamptz not null default now(), seen_at timestamptz not null default now(), unique(code,token));
create index on public.mg_people(token);
create table public.mg_list(code text not null references public.mg_groups on delete cascade, movie bigint not null, by_id uuid references public.mg_people on delete set null, at timestamptz not null default now(), primary key(code,movie));
create index on public.mg_list(by_id);
create table public.mg_past(code text not null references public.mg_groups on delete cascade, movie bigint not null, at timestamptz not null default now(), primary key(code,movie));
create table public.mg_answers(code text not null references public.mg_groups on delete cascade, game text not null, round int not null, person uuid not null references public.mg_people on delete cascade, data jsonb not null, at timestamptz not null default now(), primary key(code,game,round,person));
create index on public.mg_answers(person);
alter table public.mg_groups enable row level security; alter table public.mg_people enable row level security; alter table public.mg_list enable row level security; alter table public.mg_past enable row level security; alter table public.mg_answers enable row level security;
revoke all on public.mg_groups,public.mg_people,public.mg_list,public.mg_past,public.mg_answers from anon,authenticated;

create function public.mg_who(p_code text,p_token text) returns uuid language sql stable security definer set search_path to '' as $$ select id from public.mg_people where code=upper(p_code) and token=p_token and length(p_token)>=24 $$;

create function public.mg_view(p_code text,p_me uuid) returns jsonb language sql volatile security definer set search_path to '' as $$
 select jsonb_build_object('code',g.code,'name',g.name,'rev',g.rev,'game',g.game,'shown',g.shown,'me',p_me,'now',floor(extract(epoch from clock_timestamp())*1000),
  'people',(select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'name',p.name,'dv',p.dv) order by p.joined_at,p.id),'[]') from public.mg_people p where p.code=g.code),
  'list',(select coalesce(jsonb_agg(jsonb_build_array(l.movie,l.by_id,floor(extract(epoch from l.at)*1000)) order by l.at desc),'[]') from public.mg_list l where l.code=g.code),
  'past',(select coalesce(jsonb_agg(jsonb_build_array(x.movie,floor(extract(epoch from x.at)*1000)) order by x.at desc),'[]') from public.mg_past x where x.code=g.code),
  'answers',(select coalesce(jsonb_agg(jsonb_build_array(a.round,a.person,a.data) order by a.round,a.at),'[]') from public.mg_answers a where a.code=g.code and a.game=g.game->>'id' and a.round>coalesce((g.game->>'round')::int,0)-60))
 from public.mg_groups g where g.code=p_code $$;

create function public.mg_peek(p_code text) returns jsonb language sql stable security definer set search_path to '' as $$
 select coalesce((select jsonb_build_object('code',g.code,'name',g.name,'people',(select jsonb_agg(p.name order by p.joined_at) from public.mg_people p where p.code=g.code)) from public.mg_groups g where g.code=upper(trim(p_code))),jsonb_build_object('error','no_group')) $$;

create function public.mg_mine(p_token text) returns jsonb language sql stable security definer set search_path to '' as $$
 select coalesce(jsonb_agg(jsonb_build_object('code',g.code,'name',g.name) order by g.active_at desc),'[]') from public.mg_people p join public.mg_groups g using(code) where p.token=p_token and length(p_token)>=24 $$;

create function public.mg_get(p_code text,p_token text,p_rev int default 0) returns jsonb language plpgsql volatile security definer set search_path to '' as $$
declare m uuid:=public.mg_who(p_code,p_token); r int; begin
 if m is null then return jsonb_build_object('error','not_in'); end if;
 select rev into r from public.mg_groups where code=upper(p_code);
 if r=p_rev then return jsonb_build_object('same',true); end if;
 return public.mg_view(upper(p_code),m); end $$;

create function public.mg_create(p_token text,p_name text,p_group text) returns jsonb language plpgsql security definer set search_path to '' as $$
declare c text; a text:='ABCDEFGHJKMNPQRSTUVWXYZ'; n int:=0; m uuid; begin
 if length(coalesce(p_token,'')) not between 24 and 80 or trim(coalesce(p_name,''))='' or trim(coalesce(p_group,''))='' then return jsonb_build_object('error','bad'); end if;
 if (select count(*) from public.mg_people where token=p_token)>=20 then return jsonb_build_object('error','many'); end if;
 if (select count(*) from public.mg_groups where created_at>now()-interval '1 minute')>=30 then return jsonb_build_object('error','busy'); end if;
 loop select string_agg(substr(a,1+floor(random()*23)::int,1),'') into c from generate_series(1,6);
  begin insert into public.mg_groups(code,name) values(c,left(trim(p_group),24)); exit; exception when unique_violation then n:=n+1; if n>20 then return jsonb_build_object('error','busy'); end if; end; end loop;
 insert into public.mg_people(code,token,name) values(c,p_token,left(trim(p_name),14)) returning id into m;
 return public.mg_view(c,m); end $$;

create function public.mg_join(p_code text,p_token text,p_name text) returns jsonb language plpgsql security definer set search_path to '' as $$
declare c text:=upper(trim(p_code)); m uuid; begin
 perform 1 from public.mg_groups where code=c for update; if not found then return jsonb_build_object('error','no_group'); end if;
 if length(coalesce(p_token,'')) not between 24 and 80 or trim(coalesce(p_name,''))='' then return jsonb_build_object('error','bad'); end if;
 select id into m from public.mg_people where code=c and token=p_token;
 if m is null then
  if (select count(*) from public.mg_people where code=c)>=15 then return jsonb_build_object('error','full'); end if;
  insert into public.mg_people(code,token,name) values(c,p_token,left(trim(p_name),14)) returning id into m;
  update public.mg_groups set rev=rev+1,active_at=now() where code=c; end if;
 return public.mg_view(c,m); end $$;

create function public.mg_leave(p_code text,p_token text) returns jsonb language plpgsql security definer set search_path to '' as $$
declare c text:=upper(p_code); m uuid:=public.mg_who(p_code,p_token); begin
 if m is null then return jsonb_build_object('error','not_in'); end if;
 perform 1 from public.mg_groups where code=c for update;
 delete from public.mg_people where id=m;
 update public.mg_groups set rev=rev+1, game=case when game is null then null else jsonb_set(game,'{players}',coalesce(game->'players','[]')-m::text) end where code=c;
 return jsonb_build_object('ok',true); end $$;

create function public.mg_taste(p_code text,p_token text,p_data jsonb) returns jsonb language plpgsql security definer set search_path to '' as $$
declare m uuid:=public.mg_who(p_code,p_token); begin
 if m is null then return jsonb_build_object('error','not_in'); end if;
 if jsonb_typeof(p_data) is distinct from 'object' or pg_column_size(p_data)>30000 then return jsonb_build_object('error','bad'); end if;
 update public.mg_people set data=p_data,dv=dv+1,seen_at=now() where id=m and data is distinct from p_data;
 if found then update public.mg_groups set rev=rev+1 where code=upper(p_code); end if;
 return jsonb_build_object('ok',true); end $$;

create function public.mg_tastes(p_code text,p_token text) returns jsonb language plpgsql stable security definer set search_path to '' as $$
begin if public.mg_who(p_code,p_token) is null then return jsonb_build_object('error','not_in'); end if;
 return (select jsonb_object_agg(id,jsonb_build_array(dv,data)) from public.mg_people where code=upper(p_code)); end $$;

create function public.mg_add(p_code text,p_token text,p_movie bigint,p_on boolean) returns jsonb language plpgsql security definer set search_path to '' as $$
declare c text:=upper(p_code); m uuid:=public.mg_who(p_code,p_token); begin
 if m is null then return jsonb_build_object('error','not_in'); end if;
 if p_on then
  if (select count(*) from public.mg_list where code=c)>=500 then return jsonb_build_object('error','full'); end if;
  insert into public.mg_list(code,movie,by_id) values(c,p_movie,m) on conflict do nothing;
 else delete from public.mg_list where code=c and movie=p_movie; end if;
 if found then update public.mg_groups set rev=rev+1,active_at=now() where code=c; end if;
 return public.mg_view(c,m); end $$;

create function public.mg_watched(p_code text,p_token text,p_movie bigint,p_on boolean) returns jsonb language plpgsql security definer set search_path to '' as $$
declare c text:=upper(p_code); m uuid:=public.mg_who(p_code,p_token); begin
 if m is null then return jsonb_build_object('error','not_in'); end if;
 if p_on then insert into public.mg_past(code,movie) values(c,p_movie) on conflict(code,movie) do update set at=now(); else delete from public.mg_past where code=c and movie=p_movie; end if;
 update public.mg_groups set rev=rev+1,active_at=now() where code=c; return public.mg_view(c,m); end $$;

-- a new game. Only replaces one that is over or that nobody touched for 6 hours
create function public.mg_start(p_code text,p_token text,p_game jsonb) returns jsonb language plpgsql security definer set search_path to '' as $$
declare c text:=upper(p_code); m uuid:=public.mg_who(p_code,p_token); g public.mg_groups; begin
 if m is null then return jsonb_build_object('error','not_in'); end if;
 if jsonb_typeof(p_game) is distinct from 'object' or pg_column_size(p_game)>10000 or coalesce(p_game->>'id','') !~ '^[a-z0-9]{6,16}$' then return jsonb_build_object('error','bad'); end if;
 select * into g from public.mg_groups where code=c for update;
 if g.game->>'step' in('lobby','play','match') and jsonb_array_length(g.game->'players')>0 and g.active_at>now()-interval '6 hours' then return public.mg_view(c,m)||jsonb_build_object('note','busy'); end if;
 update public.mg_groups set game=p_game||jsonb_build_object('n',1,'round',0,'step','lobby','by',m,'players',jsonb_build_array(m)),rev=rev+1,active_at=now() where code=c;
 return public.mg_view(c,m); end $$;

create function public.mg_in(p_code text,p_token text,p_game text,p_person uuid,p_on boolean) returns jsonb language plpgsql security definer set search_path to '' as $$
declare c text:=upper(p_code); m uuid:=public.mg_who(p_code,p_token); t uuid:=coalesce(p_person,m); g jsonb; begin
 if m is null then return jsonb_build_object('error','not_in'); end if;
 select game into g from public.mg_groups where code=c for update;
 if g->>'id'=p_game and exists(select 1 from public.mg_people where id=t and code=c) and (t=m or not p_on) and ((g->'players') ? t::text)<>p_on then
  update public.mg_groups set game=jsonb_set(g,'{players}',case when p_on then (g->'players')||to_jsonb(t::text) else (g->'players')-t::text end),rev=rev+1,active_at=now() where code=c; end if;
 return public.mg_view(c,m); end $$;

create function public.mg_answer(p_code text,p_token text,p_game text,p_round int,p_data jsonb) returns jsonb language plpgsql security definer set search_path to '' as $$
declare c text:=upper(p_code); m uuid:=public.mg_who(p_code,p_token); g jsonb; begin
 if m is null then return jsonb_build_object('error','not_in'); end if;
 if jsonb_typeof(p_data) is distinct from 'object' or pg_column_size(p_data)>2000 then return jsonb_build_object('error','bad'); end if;
 select game into g from public.mg_groups where code=c for update;
 if g->>'id'=p_game and (g->>'round')::int=p_round and g->>'step'='play' and (g->'players') ? m::text then
  insert into public.mg_answers(code,game,round,person,data) values(c,p_game,p_round,m,p_data) on conflict(code,game,round,person) do update set data=excluded.data,at=now();
  update public.mg_groups set rev=rev+1,active_at=now() where code=c; end if;
 return public.mg_view(c,m); end $$;

-- move the game on. The first phone to ask wins, the rest just get the new state. The clock is kept here so every phone counts down together
create function public.mg_step(p_code text,p_token text,p_game text,p_n int,p_patch jsonb,p_all boolean,p_shown jsonb default null) returns jsonb language plpgsql security definer set search_path to '' as $$
declare c text:=upper(p_code); m uuid:=public.mg_who(p_code,p_token); g jsonb; w int; t bigint:=floor(extract(epoch from clock_timestamp())*1000); e bigint; begin
 if m is null then return jsonb_build_object('error','not_in'); end if;
 if jsonb_typeof(p_patch) is distinct from 'object' or pg_column_size(p_patch)>12000 or pg_column_size(p_shown)>60000 then return jsonb_build_object('error','bad'); end if;
 select game into g from public.mg_groups where code=c for update;
 if g->>'id'=p_game and (g->>'n')::int=p_n then
  if p_all then select count(*) into w from jsonb_array_elements_text(g->'players') x where not exists(select 1 from public.mg_answers a where a.code=c and a.game=p_game and a.round=(g->>'round')::int and a.person::text=x);
   if (w>0 and t<coalesce((g->>'ends')::bigint,t+1)) or jsonb_array_length(g->'players')=0 then return public.mg_view(c,m); end if; end if;
  e:=case when p_patch->>'step'='play' then t+1000*least(120,greatest(10,coalesce((g->>'secs')::int,30))) when p_patch->>'step'='match' then t+15000 when p_patch ? 'more' then greatest(t,coalesce((g->>'ends')::bigint,t))+30000 else (g->>'ends')::bigint end;
  update public.mg_groups set game=g||(p_patch-'players'-'id'-'n'-'by'-'ends'-'more'-'secs')||jsonb_build_object('n',p_n+1,'ends',e),shown=coalesce(p_shown,shown),rev=rev+1,active_at=now() where code=c; end if;
 return public.mg_view(c,m); end $$;

do $$ declare f text; begin
 for f in select oid::regprocedure::text from pg_proc where pronamespace='public'::regnamespace and proname like 'mg\_%' loop
  execute 'revoke all on function '||f||' from public,anon,authenticated';
  if f !~ 'mg_who|mg_view' then execute 'grant execute on function '||f||' to anon,authenticated'; end if; end loop; end $$;
