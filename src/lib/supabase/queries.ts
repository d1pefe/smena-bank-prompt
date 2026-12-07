import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  CollectionRecord,
  PromptRecord,
  PromptType,
  PromptVisibility,
  TargetServiceId,
  TeacherTextBlocks,
  TeacherVisualBlocks,
} from "@/types/prompt";
import { generatePromptSlug } from "@/lib/prompt-engine";

interface RawPromptRow {
  id: string;
  user_id: string;
  collection_id: string | null;
  slug: string;
  title: string;
  description: string;
  type: PromptType;
  target_model: TargetServiceId;
  recommended_services?: TargetServiceId[] | null;
  pedagogical_category?: string | null;
  visibility: PromptVisibility;
  is_favorite: boolean;
  blocks: TeacherTextBlocks | TeacherVisualBlocks;
  compiled_prompt: string;
  variables: string[] | null;
  quality_score: number;
  forked_from_id: string | null;
  forks_count: number;
  created_at: string;
  updated_at: string;
  collections?: { name: string } | { name: string }[] | null;
  prompt_tags?: Array<{ tags: { name: string } | { name: string }[] | null }> | null;
}

const PROMPT_SELECT = `
  id,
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
  forked_from_id,
  forks_count,
  created_at,
  updated_at,
  collections(name),
  prompt_tags(tags(name))
`;

function mapPromptRow(row: RawPromptRow): PromptRecord {
  const collectionObj = Array.isArray(row.collections)
    ? row.collections[0]
    : row.collections;

  const tags: string[] = [];
  for (const pt of row.prompt_tags ?? []) {
    const tagData = Array.isArray(pt.tags) ? pt.tags[0] : pt.tags;
    if (tagData?.name) {
      tags.push(tagData.name);
    }
  }

  const services =
    row.recommended_services && row.recommended_services.length > 0
      ? row.recommended_services
      : [row.target_model];

  return {
    id: row.id,
    user_id: row.user_id,
    collection_id: row.collection_id,
    collection_name: collectionObj?.name ?? null,
    slug: row.slug,
    title: row.title,
    description: row.description ?? "",
    type: row.type,
    target_model: row.target_model,
    recommended_services: services,
    pedagogical_category: row.pedagogical_category ?? collectionObj?.name ?? "",
    visibility: row.visibility,
    is_favorite: row.is_favorite,
    blocks: row.blocks,
    compiled_prompt: row.compiled_prompt,
    variables: row.variables ?? [],
    quality_score: row.quality_score,
    forked_from_id: row.forked_from_id,
    forks_count: row.forks_count,
    created_at: row.created_at,
    updated_at: row.updated_at,
    tags,
  };
}

export async function fetchUserPrompts(
  supabase: SupabaseClient,
  userId: string,
): Promise<PromptRecord[]> {
  const { data, error } = await supabase
    .from("prompts")
    .select(PROMPT_SELECT)
    .eq("user_id", userId)
    .order("updated_at", { ascending: false });

  if (error) throw error;
  return (data as unknown as RawPromptRow[]).map(mapPromptRow);
}

export async function fetchPublicPrompts(
  supabase: SupabaseClient,
): Promise<PromptRecord[]> {
  const { data, error } = await supabase
    .from("prompts")
    .select(PROMPT_SELECT)
    .eq("visibility", "public")
    .order("forks_count", { ascending: false })
    .order("updated_at", { ascending: false });

  if (error) throw error;
  return (data as unknown as RawPromptRow[]).map(mapPromptRow);
}

export async function fetchPromptBySlug(
  supabase: SupabaseClient,
  slug: string,
): Promise<PromptRecord | null> {
  const { data, error } = await supabase
    .from("prompts")
    .select(PROMPT_SELECT)
    .eq("slug", slug)
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;
  return mapPromptRow(data as unknown as RawPromptRow);
}

export async function fetchPromptById(
  supabase: SupabaseClient,
  id: string,
): Promise<PromptRecord | null> {
  const { data, error } = await supabase
    .from("prompts")
    .select(PROMPT_SELECT)
    .eq("id", id)
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;
  return mapPromptRow(data as unknown as RawPromptRow);
}

export async function fetchUserCollections(
  supabase: SupabaseClient,
  userId: string,
): Promise<CollectionRecord[]> {
  const { data, error } = await supabase
    .from("collections")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: true });

  if (error) throw error;
  return (data ?? []) as CollectionRecord[];
}

export async function createCollection(
  supabase: SupabaseClient,
  userId: string,
  payload: { name: string; description?: string; color?: string },
): Promise<CollectionRecord> {
  const { data, error } = await supabase
    .from("collections")
    .insert({
      user_id: userId,
      name: payload.name.trim(),
      description: payload.description?.trim() ?? "",
      color: payload.color ?? "#4f46e5",
    })
    .select("*")
    .single();

  if (error) throw error;
  return data as CollectionRecord;
}

export async function renameCollection(
  supabase: SupabaseClient,
  collectionId: string,
  name: string,
): Promise<CollectionRecord> {
  const { data, error } = await supabase
    .from("collections")
    .update({ name: name.trim() })
    .eq("id", collectionId)
    .select("*")
    .single();

  if (error) throw error;
  return data as CollectionRecord;
}

export async function deleteCollection(
  supabase: SupabaseClient,
  collectionId: string,
): Promise<void> {
  const { error } = await supabase
    .from("collections")
    .delete()
    .eq("id", collectionId);

  if (error) throw error;
}

export interface SavePromptInput {
  id?: string;
  title: string;
  description: string;
  type: PromptType;
  targetModel: TargetServiceId;
  recommendedServices: TargetServiceId[];
  pedagogicalCategory: string;
  visibility: PromptVisibility;
  collectionId: string | null;
  isFavorite?: boolean;
  blocks: TeacherTextBlocks | TeacherVisualBlocks;
  compiledPrompt: string;
  variables: string[];
  qualityScore: number;
  tags: string[];
}

async function syncPromptTags(
  supabase: SupabaseClient,
  userId: string,
  promptId: string,
  rawTags: string[],
): Promise<void> {
  const normalizedTags = Array.from(
    new Set(
      rawTags
        .map((t) => t.trim().toLowerCase())
        .filter((t) => t.length > 0),
    ),
  ).slice(0, 12);

  await supabase.from("prompt_tags").delete().eq("prompt_id", promptId);

  if (normalizedTags.length === 0) return;

  const { data: existingTags } = await supabase
    .from("tags")
    .select("id, name")
    .in("name", normalizedTags);

  const existingMap = new Map<string, string>();
  for (const row of existingTags ?? []) {
    existingMap.set(row.name as string, row.id as string);
  }

  const missingNames = normalizedTags.filter((name) => !existingMap.has(name));
  if (missingNames.length > 0) {
    const { data: insertedTags, error: insertError } = await supabase
      .from("tags")
      .upsert(
        missingNames.map((name) => ({ name, created_by: userId })),
        { onConflict: "name" },
      )
      .select("id, name");

    if (insertError) throw insertError;
    for (const row of insertedTags ?? []) {
      existingMap.set(row.name as string, row.id as string);
    }
  }

  const links = normalizedTags
    .map((name) => existingMap.get(name))
    .filter((tagId): tagId is string => Boolean(tagId))
    .map((tagId) => ({ prompt_id: promptId, tag_id: tagId }));

  if (links.length > 0) {
    const { error: linkError } = await supabase
      .from("prompt_tags")
      .insert(links);
    if (linkError) throw linkError;
  }
}

export async function savePrompt(
  supabase: SupabaseClient,
  userId: string,
  input: SavePromptInput,
): Promise<PromptRecord> {
  let promptId = input.id;

  const services =
    input.recommendedServices.length > 0
      ? input.recommendedServices
      : [input.targetModel];

  if (promptId) {
    const { error } = await supabase
      .from("prompts")
      .update({
        title: input.title.trim(),
        description: input.description.trim(),
        type: input.type,
        target_model: input.targetModel,
        recommended_services: services,
        pedagogical_category: input.pedagogicalCategory,
        visibility: input.visibility,
        collection_id: input.collectionId,
        blocks: input.blocks,
        compiled_prompt: input.compiledPrompt,
        variables: input.variables,
        quality_score: input.qualityScore,
      })
      .eq("id", promptId)
      .eq("user_id", userId);

    if (error) throw error;
  } else {
    const slug = generatePromptSlug(input.title);
    const { data, error } = await supabase
      .from("prompts")
      .insert({
        user_id: userId,
        slug,
        title: input.title.trim(),
        description: input.description.trim(),
        type: input.type,
        target_model: input.targetModel,
        recommended_services: services,
        pedagogical_category: input.pedagogicalCategory,
        visibility: input.visibility,
        collection_id: input.collectionId,
        is_favorite: input.isFavorite ?? false,
        blocks: input.blocks,
        compiled_prompt: input.compiledPrompt,
        variables: input.variables,
        quality_score: input.qualityScore,
      })
      .select("id")
      .single();

    if (error) throw error;
    promptId = data.id as string;
  }

  await syncPromptTags(supabase, userId, promptId, input.tags);

  const saved = await fetchPromptById(supabase, promptId);
  if (!saved) {
    throw new Error("Не удалось загрузить сохранённый запрос");
  }
  return saved;
}

export async function togglePromptFavorite(
  supabase: SupabaseClient,
  promptId: string,
  nextFavorite: boolean,
): Promise<void> {
  const { error } = await supabase
    .from("prompts")
    .update({ is_favorite: nextFavorite })
    .eq("id", promptId);

  if (error) throw error;
}

export async function togglePromptVisibility(
  supabase: SupabaseClient,
  promptId: string,
  nextVisibility: PromptVisibility,
): Promise<void> {
  const { error } = await supabase
    .from("prompts")
    .update({ visibility: nextVisibility })
    .eq("id", promptId);

  if (error) throw error;
}

export async function deletePrompt(
  supabase: SupabaseClient,
  promptId: string,
): Promise<void> {
  const { error } = await supabase.from("prompts").delete().eq("id", promptId);
  if (error) throw error;
}

export async function forkPublicPrompt(
  supabase: SupabaseClient,
  sourcePromptId: string,
  sourceTitle: string,
): Promise<string> {
  const newSlug = generatePromptSlug(`${sourceTitle}-kopiya`);
  const { data, error } = await supabase.rpc("fork_public_prompt", {
    source_prompt_id: sourcePromptId,
    new_slug: newSlug,
  });

  if (error) throw error;
  return data as string;
}
