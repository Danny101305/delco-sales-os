-- Delco OS: core CRM + operations schema (Supabase / Postgres 15+)
-- Every row belongs to a company. Row Level Security enforces who sees what:
--   owner      everything, manages team and settings
--   manager    everything except changing owners
--   sales      leads assigned to them or unassigned, customers, quotes, activities
--   crew       jobs they are assigned to (read + update status)
--   bookkeeper invoices, payments, jobs, customers (read)
-- Money columns are numeric(12,2). Quotes, jobs, invoices and payments stay separate records.

create extension if not exists pgcrypto;

do $$ begin
  create type public.member_role as enum ('owner','manager','sales','crew','bookkeeper');
exception when duplicate_object then null; end $$;

-- ---------- tables ----------
create table if not exists public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 1 and 120),
  phone text, email text, service_area text,
  created_at timestamptz not null default now()
);

create table if not exists public.members (
  company_id uuid not null references public.companies(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.member_role not null default 'sales',
  display_name text not null default '',
  color text not null default '#2563eb',
  active boolean not null default true,
  created_at timestamptz not null default now(),
  primary key (company_id, user_id)
);

create table if not exists public.services (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  category text not null default 'General',
  name text not null,
  unit text not null default 'each',
  price numeric(12,2) not null default 0 check (price >= 0),
  active boolean not null default true
);

create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  name text not null,
  phone text, email text, notes text,
  source text,
  created_at timestamptz not null default now()
);

create table if not exists public.properties (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete cascade,
  address text not null, town text, notes text
);

create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  customer_id uuid references public.customers(id) on delete set null,
  name text not null, phone text, email text, address text, town text,
  service text, message text, source text not null default 'manual',
  stage text not null default 'new' check (stage in ('new','contacted','quoted','won','lost')),
  value numeric(12,2) not null default 0,
  owner_id uuid references auth.users(id) on delete set null,
  first_reply_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.quotes (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  lead_id uuid references public.leads(id) on delete set null,
  customer_id uuid references public.customers(id) on delete set null,
  status text not null default 'draft' check (status in ('draft','sent','approved','declined')),
  total numeric(12,2) not null default 0,
  notes text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  approved_at timestamptz
);

create table if not exists public.quote_items (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  quote_id uuid not null references public.quotes(id) on delete cascade,
  description text not null,
  qty numeric(12,2) not null default 1 check (qty >= 0),
  unit_price numeric(12,2) not null default 0 check (unit_price >= 0),
  line_total numeric(12,2) generated always as (round(qty * unit_price, 2)) stored
);

create table if not exists public.jobs (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  customer_id uuid references public.customers(id) on delete set null,
  property_id uuid references public.properties(id) on delete set null,
  quote_id uuid references public.quotes(id) on delete set null,
  title text not null,
  status text not null default 'unscheduled' check (status in ('unscheduled','scheduled','in_progress','done','cancelled')),
  scheduled_date date, start_time time,
  value numeric(12,2) not null default 0,
  notes text,
  completed_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.job_crew (
  company_id uuid not null references public.companies(id) on delete cascade,
  job_id uuid not null references public.jobs(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  primary key (job_id, user_id)
);

create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  job_id uuid references public.jobs(id) on delete set null,
  customer_id uuid references public.customers(id) on delete set null,
  number bigint generated always as identity,
  amount numeric(12,2) not null check (amount >= 0),
  status text not null default 'sent' check (status in ('draft','sent','paid','void')),
  due_date date,
  issued_at timestamptz not null default now()
);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  amount numeric(12,2) not null check (amount > 0),
  method text not null default 'check' check (method in ('cash','check','card','ach','venmo','zelle','other')),
  received_at timestamptz not null default now(),
  recorded_by uuid references auth.users(id) on delete set null
);

create table if not exists public.activities (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  lead_id uuid references public.leads(id) on delete cascade,
  customer_id uuid references public.customers(id) on delete cascade,
  job_id uuid references public.jobs(id) on delete cascade,
  kind text not null check (kind in ('note','call','text','email','task','system')),
  body text not null default '',
  due_at timestamptz, done_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

-- XP is a ledger, separate from pay. The unique key makes each award happen once.
create table if not exists public.xp_events (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  reason text not null,
  source_id uuid not null,
  points int not null,
  created_at timestamptz not null default now(),
  unique (company_id, user_id, reason, source_id)
);

create index if not exists leads_company_stage on public.leads(company_id, stage);
create index if not exists jobs_company_date on public.jobs(company_id, scheduled_date);
create index if not exists invoices_company_status on public.invoices(company_id, status);
create index if not exists activities_lead on public.activities(lead_id);

-- ---------- helpers ----------
create or replace function public.my_role(c uuid) returns public.member_role
language sql stable security definer set search_path = public as $$
  select role from public.members where company_id = c and user_id = auth.uid() and active
$$;

create or replace function public.has_role(c uuid, roles public.member_role[]) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.my_role(c) = any(roles), false)
$$;

create or replace function public.award_xp(c uuid, u uuid, r text, src uuid, pts int) returns void
language sql security definer set search_path = public as $$
  insert into public.xp_events(company_id, user_id, reason, source_id, points)
  select c, u, r, src, pts where u is not null
  on conflict do nothing
$$;

-- ---------- triggers ----------
-- Lead stage changes award XP to the lead owner, once per lead per stage.
create or replace function public.trg_lead_stage() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.stage is distinct from old.stage then
    if new.stage = 'contacted' then perform public.award_xp(new.company_id, new.owner_id, 'lead_contacted', new.id, 25); end if;
    if new.stage = 'quoted'    then perform public.award_xp(new.company_id, new.owner_id, 'lead_quoted', new.id, 50); end if;
    if new.stage = 'won'       then perform public.award_xp(new.company_id, new.owner_id, 'lead_won', new.id, 150); end if;
  end if;
  return new;
end $$;
drop trigger if exists lead_stage on public.leads;
create trigger lead_stage after update of stage on public.leads
for each row execute function public.trg_lead_stage();

-- First call/text/email on a new lead stamps first_reply_at and moves it to contacted.
create or replace function public.trg_activity_reply() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.lead_id is not null and new.kind in ('call','text','email') then
    update public.leads set first_reply_at = coalesce(first_reply_at, new.created_at),
      stage = case when stage = 'new' then 'contacted' else stage end
    where id = new.lead_id;
  end if;
  return new;
end $$;
drop trigger if exists activity_reply on public.activities;
create trigger activity_reply after insert on public.activities
for each row execute function public.trg_activity_reply();

-- Finishing a task awards 10 XP once.
create or replace function public.trg_task_done() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.kind = 'task' and new.done_at is not null and old.done_at is null then
    perform public.award_xp(new.company_id, new.created_by, 'task_done', new.id, 10);
  end if;
  return new;
end $$;
drop trigger if exists task_done on public.activities;
create trigger task_done after update of done_at on public.activities
for each row execute function public.trg_task_done();

-- Payments that cover the invoice mark it paid.
create or replace function public.trg_payment() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.invoices i set status = 'paid'
  where i.id = new.invoice_id and i.status <> 'void'
    and (select coalesce(sum(amount),0) from public.payments p where p.invoice_id = i.id) >= i.amount;
  return new;
end $$;
drop trigger if exists payment_paid on public.payments;
create trigger payment_paid after insert on public.payments
for each row execute function public.trg_payment();

-- Every child row must use the same company as its parent.
create or replace function public.trg_same_company() returns trigger
language plpgsql as $$
declare parent_company uuid;
begin
  if tg_table_name = 'quote_items' then select company_id into parent_company from public.quotes where id = new.quote_id;
  elsif tg_table_name = 'job_crew' then select company_id into parent_company from public.jobs where id = new.job_id;
  elsif tg_table_name = 'payments' then select company_id into parent_company from public.invoices where id = new.invoice_id;
  elsif tg_table_name = 'properties' then select company_id into parent_company from public.customers where id = new.customer_id;
  end if;
  if parent_company is distinct from new.company_id then raise exception 'company mismatch'; end if;
  return new;
end $$;
do $$ declare t text; begin
  foreach t in array array['quote_items','job_crew','payments','properties'] loop
    execute format('drop trigger if exists same_company on public.%I', t);
    execute format('create trigger same_company before insert or update on public.%I for each row execute function public.trg_same_company()', t);
  end loop;
end $$;

-- ---------- RPCs ----------
-- Any signed-in user can start a company; they become its owner.
create or replace function public.create_company(company_name text, your_name text default '') returns uuid
language plpgsql security definer set search_path = public as $$
declare cid uuid;
begin
  if auth.uid() is null then raise exception 'sign in first'; end if;
  insert into public.companies(name) values (company_name) returning id into cid;
  insert into public.members(company_id, user_id, role, display_name) values (cid, auth.uid(), 'owner', your_name);
  return cid;
end $$;

-- Owners add anyone; managers add sales, crew or bookkeeper. The person must have signed in once.
create or replace function public.add_member(c uuid, member_email text, new_role public.member_role, name text default '') returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid;
begin
  if not public.has_role(c, array['owner','manager']::public.member_role[]) then raise exception 'not allowed'; end if;
  if new_role in ('owner','manager') and public.my_role(c) <> 'owner' then raise exception 'only the owner can add owners or managers'; end if;
  select id into uid from auth.users where lower(email) = lower(member_email);
  if uid is null then raise exception 'that person needs to sign in once before they can be added'; end if;
  insert into public.members(company_id, user_id, role, display_name) values (c, uid, new_role, coalesce(nullif(name,''), member_email))
  on conflict (company_id, user_id) do update set role = excluded.role, active = true;
end $$;

-- Public website form. Anyone can call it; it only inserts a lead.
create or replace function public.submit_lead(c uuid, p_name text, p_phone text, p_email text, p_address text, p_town text, p_service text, p_message text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.companies where id = c) then raise exception 'unknown company'; end if;
  if length(coalesce(p_name,'')) not between 1 and 120 or length(coalesce(p_phone,'')) > 40
     or length(coalesce(p_email,'')) > 200 or length(coalesce(p_message,'')) > 2000 then raise exception 'invalid input'; end if;
  if (select count(*) from public.leads where company_id = c and source = 'website'
      and created_at > now() - interval '1 hour' and (phone = p_phone or email = p_email)) >= 3 then
    raise exception 'too many requests';
  end if;
  insert into public.leads(company_id, name, phone, email, address, town, service, message, source)
  values (c, p_name, p_phone, p_email, p_address, p_town, p_service, p_message, 'website');
end $$;

revoke all on function public.submit_lead(uuid,text,text,text,text,text,text,text) from public;
grant execute on function public.submit_lead(uuid,text,text,text,text,text,text,text) to anon, authenticated;
revoke all on function public.award_xp(uuid,uuid,text,uuid,int) from public, anon, authenticated;

-- ---------- row level security ----------
alter table public.companies enable row level security;
alter table public.members enable row level security;
alter table public.services enable row level security;
alter table public.customers enable row level security;
alter table public.properties enable row level security;
alter table public.leads enable row level security;
alter table public.quotes enable row level security;
alter table public.quote_items enable row level security;
alter table public.jobs enable row level security;
alter table public.job_crew enable row level security;
alter table public.invoices enable row level security;
alter table public.payments enable row level security;
alter table public.activities enable row level security;
alter table public.xp_events enable row level security;

create policy companies_read on public.companies for select using (public.my_role(id) is not null);
create policy companies_edit on public.companies for update using (public.has_role(id, '{owner}'));

create policy members_read on public.members for select using (public.my_role(company_id) is not null);
create policy members_edit on public.members for update using (public.has_role(company_id, '{owner}'));
create policy members_remove on public.members for delete using (public.has_role(company_id, '{owner}') and user_id <> auth.uid());

create policy services_read on public.services for select using (public.my_role(company_id) is not null);
create policy services_write on public.services for all using (public.has_role(company_id, '{owner,manager}')) with check (public.has_role(company_id, '{owner,manager}'));

create policy customers_read on public.customers for select using (public.has_role(company_id, '{owner,manager,sales,bookkeeper}'));
create policy customers_write on public.customers for all using (public.has_role(company_id, '{owner,manager,sales}')) with check (public.has_role(company_id, '{owner,manager,sales}'));
create policy properties_read on public.properties for select using (public.my_role(company_id) is not null);
create policy properties_write on public.properties for all using (public.has_role(company_id, '{owner,manager,sales}')) with check (public.has_role(company_id, '{owner,manager,sales}'));

create policy leads_read on public.leads for select using (
  public.has_role(company_id, '{owner,manager}') or (public.has_role(company_id, '{sales}') and (owner_id = auth.uid() or owner_id is null)));
create policy leads_insert on public.leads for insert with check (public.has_role(company_id, '{owner,manager,sales}'));
create policy leads_update on public.leads for update using (
  public.has_role(company_id, '{owner,manager}') or (public.has_role(company_id, '{sales}') and (owner_id = auth.uid() or owner_id is null)))
  with check (public.has_role(company_id, '{owner,manager}') or (public.has_role(company_id, '{sales}') and owner_id = auth.uid()));
create policy leads_delete on public.leads for delete using (public.has_role(company_id, '{owner,manager}'));

create policy quotes_read on public.quotes for select using (public.has_role(company_id, '{owner,manager,sales,bookkeeper}'));
create policy quotes_write on public.quotes for all using (public.has_role(company_id, '{owner,manager,sales}')) with check (public.has_role(company_id, '{owner,manager,sales}'));
create policy qi_read on public.quote_items for select using (public.has_role(company_id, '{owner,manager,sales,bookkeeper}'));
create policy qi_write on public.quote_items for all using (public.has_role(company_id, '{owner,manager,sales}')) with check (public.has_role(company_id, '{owner,manager,sales}'));

create policy jobs_read on public.jobs for select using (
  public.has_role(company_id, '{owner,manager,sales,bookkeeper}')
  or exists (select 1 from public.job_crew jc where jc.job_id = jobs.id and jc.user_id = auth.uid()));
create policy jobs_write on public.jobs for all using (public.has_role(company_id, '{owner,manager,sales}')) with check (public.has_role(company_id, '{owner,manager,sales}'));
create policy jobs_crew_update on public.jobs for update using (
  public.has_role(company_id, '{crew}') and exists (select 1 from public.job_crew jc where jc.job_id = jobs.id and jc.user_id = auth.uid()))
  with check (public.has_role(company_id, '{crew}'));
create policy crew_read on public.job_crew for select using (public.my_role(company_id) is not null);
create policy crew_write on public.job_crew for all using (public.has_role(company_id, '{owner,manager}')) with check (public.has_role(company_id, '{owner,manager}'));

create policy invoices_read on public.invoices for select using (public.has_role(company_id, '{owner,manager,bookkeeper,sales}'));
create policy invoices_write on public.invoices for all using (public.has_role(company_id, '{owner,manager,bookkeeper}')) with check (public.has_role(company_id, '{owner,manager,bookkeeper}'));
create policy payments_read on public.payments for select using (public.has_role(company_id, '{owner,manager,bookkeeper}'));
create policy payments_insert on public.payments for insert with check (public.has_role(company_id, '{owner,manager,bookkeeper}'));

create policy activities_read on public.activities for select using (
  public.has_role(company_id, '{owner,manager,sales}') or created_by = auth.uid());
create policy activities_insert on public.activities for insert with check (public.my_role(company_id) is not null and created_by = auth.uid());
create policy activities_update on public.activities for update using (
  public.has_role(company_id, '{owner,manager}') or created_by = auth.uid());

create policy xp_read on public.xp_events for select using (public.my_role(company_id) is not null);
-- no insert/update/delete policies on xp_events: only the triggers above can write XP.
