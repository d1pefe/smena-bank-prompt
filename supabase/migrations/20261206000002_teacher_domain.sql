-- ============================================================================
-- Миграция 2: Доменная адаптация «ПромптХаб для учителя»
-- 5 педагогических направлений, рекомендованные ИИ-сервисы и категории
-- ============================================================================

-- 1. Снимаем старые CHECK-ограничения на prompts.type и prompts.target_model
do $$
declare
  v_constraint record;
begin
  for v_constraint in
    select conname
    from pg_constraint
    where conrelid = 'public.prompts'::regclass
      and contype = 'c'
      and (
        pg_get_constraintdef(oid) like '%type%'
        or pg_get_constraintdef(oid) like '%target_model%'
      )
  loop
    execute format('alter table public.prompts drop constraint if exists %I', v_constraint.conname);
  end loop;
end $$;

-- Мигрируем старое значение 'media' -> 'image' (если было в БД)
update public.prompts
set type = 'image'
where type = 'media';

-- Добавляем новое ограничение на 5 педагогических направлений
alter table public.prompts
  add constraint prompts_type_pedagogical_check
  check (type in ('text', 'image', 'video', 'mindmap', 'speech'));

-- 2. Добавляем колонки под рекомендованные ИИ-сервисы и педагогическую категорию
alter table public.prompts
  add column if not exists recommended_services text[] not null default '{}',
  add column if not exists pedagogical_category text not null default '';

create index if not exists idx_prompts_recommended_services
  on public.prompts using gin (recommended_services);

create index if not exists idx_prompts_pedagogical_category
  on public.prompts (pedagogical_category);

-- 3. Обновляем функцию сохранения публичного промпта к себе в копилку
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
    recommended_services,
    pedagogical_category,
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
    v_source.title || ' (моя копия)',
    v_source.description,
    v_source.type,
    v_source.target_model,
    v_source.recommended_services,
    v_source.pedagogical_category,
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
