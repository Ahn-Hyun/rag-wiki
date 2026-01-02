-- =====================================================================
-- Supabase schema for block-ID wiki (owner-only access by default)
-- =====================================================================

-- Extensions
create extension if not exists "pgcrypto";
create extension if not exists "uuid-ossp";
create extension if not exists "vector";

-- Utility: updated_at trigger
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Profiles (one-to-one with auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  display_name text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Wikis (owner only by default)
create table if not exists public.wikis (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  description text,
  doc jsonb not null default '{}'::jsonb,
  visibility text not null default 'private' check (visibility in ('private','shared')),
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- add doc column if missing (idempotent safety)
do $$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = 'wikis'
      and column_name = 'doc'
  ) then
    alter table public.wikis
      add column doc jsonb not null default '{}'::jsonb;
  end if;
end$$;

-- Utility: check wiki ownership (위키 테이블 생성 후 정의)
create or replace function public.is_wiki_owner(target_wiki uuid)
returns boolean
language sql
stable
as $$
  select exists (
    select 1
    from public.wikis w
    where w.id = target_wiki
      and w.owner_id = auth.uid()
  );
$$;

-- Blocks (stable blockId from Tiptap)
create table if not exists public.blocks (
  id uuid primary key default gen_random_uuid(),
  wiki_id uuid not null references public.wikis(id) on delete cascade,
  parent_id uuid references public.blocks(id) on delete set null,
  block_order integer default 0,
  block_type text not null,
  block_id text not null, -- stable key from editor attrs
  content jsonb not null,
  text_content text not null default '',
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  unique (wiki_id, block_id)
);

-- Graph edges between blocks
create table if not exists public.edges (
  id bigserial primary key,
  wiki_id uuid not null references public.wikis(id) on delete cascade,
  src_block_id uuid not null references public.blocks(id) on delete cascade,
  dst_block_id uuid not null references public.blocks(id) on delete cascade,
  edge_type text default 'ref',
  metadata jsonb default '{}'::jsonb
);

-- Embeddings (per block)
create table if not exists public.embeddings (
  block_id uuid primary key references public.blocks(id) on delete cascade,
  wiki_id uuid not null references public.wikis(id) on delete cascade,
  embedding vector(1536),
  metadata jsonb default '{}'::jsonb,
  updated_at timestamptz default now()
);

-- Triggers
do $$
begin
  if not exists (select 1 from pg_trigger where tgname = 'set_timestamp_wikis') then
    create trigger set_timestamp_wikis
      before update on public.wikis
      for each row execute function public.set_updated_at();
  end if;
  if not exists (select 1 from pg_trigger where tgname = 'set_timestamp_blocks') then
    create trigger set_timestamp_blocks
      before update on public.blocks
      for each row execute function public.set_updated_at();
  end if;
end$$;

-- RLS
alter table public.profiles enable row level security;
alter table public.wikis enable row level security;
alter table public.blocks enable row level security;
alter table public.edges enable row level security;
alter table public.embeddings enable row level security;

-- Profiles policies
drop policy if exists "profiles_select_own" on public.profiles;
drop policy if exists "profiles_insert_own" on public.profiles;
drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_select_own" on public.profiles
  for select using (auth.uid() = id);
create policy "profiles_insert_own" on public.profiles
  for insert with check (auth.uid() = id);
create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id);

-- Wikis policies (owner only)
drop policy if exists "wikis_select_owner" on public.wikis;
drop policy if exists "wikis_modify_owner" on public.wikis;
create policy "wikis_select_owner" on public.wikis
  for select using (auth.uid() = owner_id);
create policy "wikis_modify_owner" on public.wikis
  for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

-- Blocks policies (inherit wiki ownership)
drop policy if exists "blocks_select_owner" on public.blocks;
drop policy if exists "blocks_modify_owner" on public.blocks;
create policy "blocks_select_owner" on public.blocks
  for select using (public.is_wiki_owner(wiki_id));
create policy "blocks_modify_owner" on public.blocks
  for all using (public.is_wiki_owner(wiki_id)) with check (public.is_wiki_owner(wiki_id));

-- Edges policies
drop policy if exists "edges_select_owner" on public.edges;
drop policy if exists "edges_modify_owner" on public.edges;
create policy "edges_select_owner" on public.edges
  for select using (public.is_wiki_owner(wiki_id));
create policy "edges_modify_owner" on public.edges
  for all using (public.is_wiki_owner(wiki_id)) with check (public.is_wiki_owner(wiki_id));

-- Embeddings policies
drop policy if exists "embeddings_select_owner" on public.embeddings;
drop policy if exists "embeddings_modify_owner" on public.embeddings;
create policy "embeddings_select_owner" on public.embeddings
  for select using (public.is_wiki_owner(wiki_id));
create policy "embeddings_modify_owner" on public.embeddings
  for all using (public.is_wiki_owner(wiki_id)) with check (public.is_wiki_owner(wiki_id));

-- Indexes
create index if not exists idx_blocks_wiki_order on public.blocks (wiki_id, block_order);
create index if not exists idx_blocks_block_id on public.blocks (wiki_id, block_id);
create index if not exists idx_embeddings_wiki on public.embeddings (wiki_id);
create index if not exists idx_edges_src_dst on public.edges (wiki_id, src_block_id, dst_block_id);
