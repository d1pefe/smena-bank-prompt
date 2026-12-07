-- ============================================================================
-- Онлайн-копилка промптов: базовая схема БД и строгие RLS-политики
-- ============================================================================

create extension if not exists "pgcrypto";

-- 1. Таблица профилей (синхронизируется с auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Коллекции (папки) пользователя
create table if not exists public.collections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (char_length(trim(name)) > 0),
  description text not null default '',
  color text not null default '#6366f1',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_collections_user_id on public.collections(user_id);

-- 3. Промпты
create table if not exists public.prompts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  collection_id uuid references public.collections(id) on delete set null,
  slug text not null unique,
  title text not null check (char_length(trim(title)) > 0),
  description text not null default '',
  type text not null check (type in ('text', 'media')),
  target_model text not null check (
    target_model in ('chatgpt', 'claude', 'gemini', 'midjourney', 'flux', 'kling', 'sora')
  ),
  visibility text not null default 'private' check (visibility in ('private', 'public')),
  is_favorite boolean not null default false,
  blocks jsonb not null default '{}'::jsonb,
  compiled_prompt text not null default '',
  variables text[] not null default '{}',
  quality_score integer not null default 0 check (quality_score >= 0 and quality_score <= 100),
  forked_from_id uuid references public.prompts(id) on delete set null,
  forks_count integer not null default 0 check (forks_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_prompts_user_id on public.prompts(user_id);
create index if not exists idx_prompts_collection_id on public.prompts(collection_id);
create index if not exists idx_prompts_visibility on public.prompts(visibility);
create index if not exists idx_prompts_slug on public.prompts(slug);
create index if not exists idx_prompts_type_model on public.prompts(type, target_model);

-- 4. Теги и связь many-to-many
create table if not exists public.tags (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(trim(name)) > 0),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.prompt_tags (
  prompt_id uuid not null references public.prompts(id) on delete cascade,
  tag_id uuid not null references public.tags(id) on delete cascade,
  primary key (prompt_id, tag_id)
);

create index if not exists idx_prompt_tags_tag_id on public.prompt_tags(tag_id);

-- ============================================================================
-- Триггеры updated_at и автоматическое создание профиля
-- ============================================================================

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists trg_collections_updated_at on public.collections;
create trigger trg_collections_updated_at
  before update on public.collections
  for each row execute function public.set_updated_at();

drop trigger if exists trg_prompts_updated_at on public.prompts;
create trigger trg_prompts_updated_at
  before update on public.prompts
  for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(coalesce(new.email, ''), '@', 1)),
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============================================================================
-- Безопасный форк публичного промпта (с проверкой visibility = 'public')
-- ============================================================================

create or replace function public.fork_public_prompt(
  source_prompt_id uuid,
  new_slug text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_source public.prompts%rowtype;
  v_new_id uuid;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  select * into v_source
  from public.prompts
  where id = source_prompt_id
    and (visibility = 'public' or user_id = v_user_id);

  if not found then
    raise exception 'Prompt not found or access denied';
  end if;

  insert into public.prompts (
    user_id,
    collection_id,
    slug,
    title,
    description,
    type,
    target_model,
    visibility,
    is_favorite,
    blocks,
    compiled_prompt,
    variables,
    quality_score,
    forked_from_id
  )
  values (
    v_user_id,
    null,
    new_slug,
    v_source.title || ' (копия)',
    v_source.description,
    v_source.type,
    v_source.target_model,
    'private',
    false,
    v_source.blocks,
    v_source.compiled_prompt,
    v_source.variables,
    v_source.quality_score,
    v_source.id
  )
  returning id into v_new_id;

  insert into public.prompt_tags (prompt_id, tag_id)
  select v_new_id, pt.tag_id
  from public.prompt_tags pt
  where pt.prompt_id = v_source.id
  on conflict do nothing;

  if v_source.user_id <> v_user_id then
    update public.prompts
    set forks_count = forks_count + 1
    where id = v_source.id;
  end if;

  return v_new_id;
end;
$$;

-- ============================================================================
-- Row Level Security (RLS)
-- ============================================================================

alter table public.profiles enable row level security;
alter table public.collections enable row level security;
alter table public.prompts enable row level security;
alter table public.tags enable row level security;
alter table public.prompt_tags enable row level security;

-- profiles: строго только свой профиль
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles for select
  using (auth.uid() = id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles for insert
  with check (auth.uid() = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- collections: строго только владелец
drop policy if exists "collections_select_own" on public.collections;
create policy "collections_select_own"
  on public.collections for select
  using (auth.uid() = user_id);

drop policy if exists "collections_insert_own" on public.collections;
create policy "collections_insert_own"
  on public.collections for insert
  with check (auth.uid() = user_id);

drop policy if exists "collections_update_own" on public.collections;
create policy "collections_update_own"
  on public.collections for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "collections_delete_own" on public.collections;
create policy "collections_delete_own"
  on public.collections for delete
  using (auth.uid() = user_id);

-- prompts: публичные доступны всем на чтение, приватные — строго владельцу
drop policy if exists "prompts_select_public_or_own" on public.prompts;
create policy "prompts_select_public_or_own"
  on public.prompts for select
  using (visibility = 'public' or auth.uid() = user_id);

drop policy if exists "prompts_insert_own" on public.prompts;
create policy "prompts_insert_own"
  on public.prompts for insert
  with check (
    auth.uid() = user_id
    and (
      collection_id is null
      or exists (
        select 1 from public.collections c
        where c.id = collection_id and c.user_id = auth.uid()
      )
    )
  );

drop policy if exists "prompts_update_own" on public.prompts;
create policy "prompts_update_own"
  on public.prompts for update
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and (
      collection_id is null
      or exists (
        select 1 from public.collections c
        where c.id = collection_id and c.user_id = auth.uid()
      )
    )
  );

drop policy if exists "prompts_delete_own" on public.prompts;
create policy "prompts_delete_own"
  on public.prompts for delete
  using (auth.uid() = user_id);

-- tags: чтение тегов, привязанных к публичным/своим промптам или созданных собой
drop policy if exists "tags_select_accessible" on public.tags;
create policy "tags_select_accessible"
  on public.tags for select
  using (
    created_by = auth.uid()
    or exists (
      select 1
      from public.prompt_tags pt
      join public.prompts p on p.id = pt.prompt_id
      where pt.tag_id = tags.id
        and (p.visibility = 'public' or p.user_id = auth.uid())
    )
  );

drop policy if exists "tags_insert_authenticated" on public.tags;
create policy "tags_insert_authenticated"
  on public.tags for insert
  with check (auth.uid() is not null and (created_by is null or created_by = auth.uid()));

-- prompt_tags: чтение для доступных промптов, изменение — строго владельцем промпта
drop policy if exists "prompt_tags_select_accessible" on public.prompt_tags;
create policy "prompt_tags_select_accessible"
  on public.prompt_tags for select
  using (
    exists (
      select 1 from public.prompts p
      where p.id = prompt_id
        and (p.visibility = 'public' or p.user_id = auth.uid())
    )
  );

drop policy if exists "prompt_tags_insert_own_prompt" on public.prompt_tags;
create policy "prompt_tags_insert_own_prompt"
  on public.prompt_tags for insert
  with check (
    exists (
      select 1 from public.prompts p
      where p.id = prompt_id and p.user_id = auth.uid()
    )
  );

drop policy if exists "prompt_tags_delete_own_prompt" on public.prompt_tags;
create policy "prompt_tags_delete_own_prompt"
  on public.prompt_tags for delete
  using (
    exists (
      select 1 from public.prompts p
      where p.id = prompt_id and p.user_id = auth.uid()
    )
  );
