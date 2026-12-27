begin;
create schema discussion;
revoke all on schema discussion from public, anon, authenticated, service_role;
create table discussion.articles (
  id text primary key check (id ~ '^[a-z0-9][a-z0-9_-]{0,95}$'),
  url text unique not null check (url like 'https://%'),
  enabled boolean not null default true
);
insert into discussion.articles(id,url) values
 ('emergency-notice','https://ibrahimkhalils.github.io/stream/blog/emergency-notice/');

create table discussion.comments (
  id uuid primary key default gen_random_uuid(),
  article text not null references discussion.articles,
  parent uuid references discussion.comments on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 80),
  email text check (length(email)<=254 and email ~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$'),
  mobile text check (mobile ~ '^[+]?[0-9 ()-]{7,24}$'),
  body text not null check (length(btrim(body)) between 1 and 3000),
  submitted timestamptz not null default now(),
  published timestamptz,
  status text not null default 'pending' check(status in ('pending','approved','rejected','spam')),
  author boolean not null default false,
  acknowledged timestamptz,
  notice text,
  ticket uuid unique,
  check (author or (email is not null and acknowledged is not null and notice is not null and ticket is not null))
);
create index on discussion.comments(article, status, published);
create index on discussion.comments(submitted);
create index on discussion.comments(parent);
alter table discussion.articles enable row level security;
alter table discussion.comments enable row level security;
revoke all on all tables in schema discussion from public, anon, authenticated, service_role;

create function discussion.stamp() returns trigger language plpgsql set search_path='' as $$
begin
  if new.parent is not null and not exists (
    select from discussion.comments where id=new.parent and article=new.article
    and parent is null and status='approved' and submitted>now()-interval '365 days'
  ) and (tg_op='INSERT' or new.status='approved') then
    raise exception 'Parent unavailable';
  end if;
  if new.status<>'approved' then new.published=null;
  elsif tg_op='INSERT' or old.status<>'approved' then new.published=now();
  end if;
  return new;
end $$;
create trigger stamp before insert or update on discussion.comments
for each row execute function discussion.stamp();

-- Only the database owner can moderate or create an author response.
create function discussion.reply(target uuid, message text) returns void language sql set search_path='' as $$
  insert into discussion.comments(article,parent,name,body,author)
  values ((select article from discussion.comments where id=target),target,'Ibrahim Khalil',message,true)
$$;
create function discussion.purge() returns void language sql set search_path='' as $$
  delete from discussion.comments where submitted<=now()-interval '365 days'
    or (status<>'approved' and submitted<=now()-interval '30 days')
$$;
revoke execute on all functions in schema discussion from public, anon, authenticated, service_role;

create function public.discussion_read(article_id text, start_at int)
returns jsonb language sql stable security definer set search_path='' as $$
  with visible as (
    select c.id,c.name,c.body,c.published,c.author,c.parent,p.name as replying_to,
           coalesce(p.published,c.published) as thread_date
    from discussion.comments c left join discussion.comments p on c.parent=p.id
    where c.article=article_id and c.status='approved' and c.submitted>now()-interval '365 days'
    and (c.parent is null or (p.status='approved' and p.article=c.article
         and p.parent is null and p.submitted>now()-interval '365 days'))
  ), page as (
    select * from visible order by thread_date desc,coalesce(parent,id),parent nulls first,published,id
    limit 10 offset greatest(0,start_at)
  )
  select jsonb_build_object('total',(select count(*) from visible),
    'items',coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',name,'body',body,
      'published',published,'author',author,'parent',parent,'replying_to',replying_to)
      order by thread_date desc,coalesce(parent,id),parent nulls first,published,id) from page),'[]'::jsonb))
  from discussion.articles where id=article_id and enabled
$$;

create function public.discussion_submit(article_id text, reader text, address text, phone text,
  message text, target uuid, nonce uuid, consent boolean)
returns text language plpgsql security definer set search_path='' as $$
begin
  if consent is not true or not exists(select from discussion.articles where id=article_id and enabled)
    then return 'invalid'; end if;
  -- Serialize the quota check and insert, including simultaneous requests.
  perform pg_advisory_xact_lock(9173564);
  if exists(select from discussion.comments where ticket=nonce) then return 'spent'; end if;
  if target is not null and not exists(select from discussion.comments where id=target
    and article=article_id and parent is null and status='approved' and submitted>now()-interval '365 days')
    then return 'invalid'; end if;
  if (select count(*) from discussion.comments where submitted>now()-interval '24 hours')>=100
    or (select count(*) from discussion.comments where submitted>now()-interval '1 minute')>=8
    or (select count(*) from discussion.comments where email=lower(address) and submitted>now()-interval '1 hour')>=3
    or exists(select from discussion.comments where article=article_id and body=message
       and email=lower(address) and submitted>now()-interval '24 hours')
    or (select count(*) from discussion.comments)>=5000 then return 'limited'; end if;
  insert into discussion.comments(article,name,email,mobile,body,parent,acknowledged,notice,ticket)
    values(article_id,reader,lower(address),phone,message,target,now(),'v1',nonce);
  return 'pending';
end $$;
revoke execute on function public.discussion_read(text,int),
 public.discussion_submit(text,text,text,text,text,uuid,uuid,boolean) from public,anon,authenticated;
grant execute on function public.discussion_read(text,int),
 public.discussion_submit(text,text,text,text,text,uuid,uuid,boolean) to service_role;
commit;
