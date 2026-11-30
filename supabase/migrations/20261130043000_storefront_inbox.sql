-- Connect one private Telegram chat to the website inbox using an expiring, single-use invitation.
alter table store_private.telegram_limit_secret
  add column inbox_chat_id bigint check (inbox_chat_id > 0),
  add column inbox_pair_hash bytea check (octet_length(inbox_pair_hash) = 32),
  add column inbox_pair_expires timestamptz;

create function store_gateway.website_inbox(p_secret text, p_chat_id bigint, p_code text)
returns bigint language plpgsql security definer set search_path='' as $$
declare recipient bigint;
begin
  perform store_private.operational_secret('bot',p_secret);
  if p_chat_id is null and p_code is null then
    select inbox_chat_id into recipient from store_private.telegram_limit_secret where id;
  elsif p_chat_id > 0 and p_code ~ '^[a-f0-9]{48}$' then
    update store_private.telegram_limit_secret
    set inbox_chat_id=p_chat_id,inbox_pair_hash=null,inbox_pair_expires=null
    where id and inbox_chat_id is null and inbox_pair_expires > now()
      and inbox_pair_hash=sha256(convert_to(p_code,'UTF8'))
    returning inbox_chat_id into recipient;
  end if;
  return recipient;
end $$;

create function public.store_website_inbox(p_secret text,p_chat_id bigint default null,p_code text default null)
returns bigint language sql set search_path='' as $$
  select store_gateway.website_inbox(p_secret,p_chat_id,p_code)
$$;
revoke all on function store_gateway.website_inbox(text,bigint,text), public.store_website_inbox(text,bigint,text)
  from public, anon, authenticated, service_role;
grant execute on function store_gateway.website_inbox(text,bigint,text), public.store_website_inbox(text,bigint,text)
  to anon,service_role;
notify pgrst,'reload schema';

-- Hold encrypted enquiries until the owner's Telegram chat is connected.
create table store_private.website_enquiries(
  id bigint primary key,
  client_hash text not null,
  envelope text not null,
  created_at timestamptz not null default now()
);
alter table store_private.website_enquiries enable row level security;
revoke all on store_private.website_enquiries from public,anon,authenticated,service_role;
create function store_gateway.website_enquiries(p_secret text,p_action text,p_id bigint,p_client text,p_envelope text)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
  perform store_private.operational_secret('bot',p_secret);
  delete from store_private.website_enquiries where created_at < now()-interval '30 days';
  if p_action='submit' then
    if p_id is null or p_id not between 281474976710656 and 562949953421311
       or p_client is null or p_client !~ '^[a-f0-9]{64}$'
       or p_envelope is null or length(p_envelope) not between 40 and 20000 then
      raise exception 'Invalid request' using errcode='22023';
    end if;
    if exists(select 1 from store_private.website_enquiries where id=p_id) then return 'true'::jsonb;end if;
    if not store_private.operational_rate('inbox:ip:'||p_client,4)
       or not store_private.operational_rate('inbox:daily:'||p_client,30,'day')
       or not store_private.operational_rate('inbox:site',600,'day') then return 'false'::jsonb;end if;
    insert into store_private.website_enquiries(id,client_hash,envelope) values(p_id,p_client,p_envelope) on conflict do nothing;
    return 'true'::jsonb;
  elsif p_action='pending' then
    return (select coalesce(jsonb_agg(to_jsonb(q)),'[]'::jsonb)
      from (select id,client_hash,envelope from store_private.website_enquiries
            where p_id is null or id=p_id order by created_at,id limit 5) q);
  elsif p_action='transferred' and p_id is not null then
    delete from store_private.website_enquiries where id=p_id;
    return 'true'::jsonb;
  end if;
  raise exception 'Invalid operation' using errcode='22023';
end $$;
create function public.store_website_enquiries(p_secret text,p_action text,p_id bigint default null,p_client text default null,p_envelope text default null)
returns jsonb language sql set search_path='' as $$
  select store_gateway.website_enquiries(p_secret,p_action,p_id,p_client,p_envelope)
$$;
revoke all on function store_gateway.website_enquiries(text,text,bigint,text,text),public.store_website_enquiries(text,text,bigint,text,text) from public,anon,authenticated,service_role;
grant execute on function store_gateway.website_enquiries(text,text,bigint,text,text),public.store_website_enquiries(text,text,bigint,text,text) to anon,service_role;
notify pgrst,'reload schema';
