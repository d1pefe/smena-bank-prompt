import type { CollectionRecord, PromptRecord } from "@/types/prompt";
import { createSupabaseServerClient } from "./server";
import { isSupabaseConfigured } from "./env";
import {
  fetchPublicPrompts,
  fetchUserCollections,
  fetchUserPrompts,
} from "./queries";
import { DEMO_COLLECTIONS, DEMO_PROMPTS } from "@/lib/demo-data";

export function formatSupabaseError(err: unknown): string {
  const raw =
    err instanceof Error
      ? err.message
      : typeof err === "object" && err !== null && "message" in err
        ? String((err as { message: unknown }).message)
        : String(err);

  if (raw.includes("Invalid API key")) {
    return "Supabase отклонил ключ (Invalid API key). Проверьте NEXT_PUBLIC_SUPABASE_ANON_KEY в .env.local — возьмите Legacy anon (eyJ...) или корректный Publishable key от этого же проекта.";
  }
  if (raw.includes("does not exist")) {
    return `В базе данных Supabase не применены SQL-миграции (${raw}). Выполните 20261206000001_init_schema.sql, 20261206000002_teacher_domain.sql и seed.sql в SQL Editor.`;
  }
  return `Ошибка подключения к Supabase: ${raw}`;
}

export async function getSessionContext(): Promise<{
  supabaseConfigured: boolean;
  userId: string | null;
  userEmail: string | null;
  userPrompts: PromptRecord[];
  collections: CollectionRecord[];
  dbError: string | null;
}> {
  const supabaseConfigured = isSupabaseConfigured();
  if (!supabaseConfigured) {
    return {
      supabaseConfigured: false,
      userId: null,
      userEmail: null,
      userPrompts: DEMO_PROMPTS,
      collections: DEMO_COLLECTIONS,
      dbError: null,
    };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return {
      supabaseConfigured: false,
      userId: null,
      userEmail: null,
      userPrompts: DEMO_PROMPTS,
      collections: DEMO_COLLECTIONS,
      dbError: null,
    };
  }

  let dbError: string | null = null;

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  // AuthSessionMissingError для неавторизованного гостя — это норма
  if (authError && !authError.message.toLowerCase().includes("session missing")) {
    dbError = formatSupabaseError(authError);
  }

  if (!user) {
    let publicPrompts: PromptRecord[] = [];
    try {
      publicPrompts = await fetchPublicPrompts(supabase);
    } catch (err) {
      dbError = formatSupabaseError(err);
      publicPrompts = DEMO_PROMPTS;
    }

    return {
      supabaseConfigured: true,
      userId: null,
      userEmail: null,
      userPrompts: publicPrompts,
      collections: [],
      dbError,
    };
  }

  let userPrompts: PromptRecord[] = [];
  let collections: CollectionRecord[] = [];

  try {
    [userPrompts, collections] = await Promise.all([
      fetchUserPrompts(supabase, user.id),
      fetchUserCollections(supabase, user.id),
    ]);
  } catch (err) {
    dbError = formatSupabaseError(err);
  }

  return {
    supabaseConfigured: true,
    userId: user.id,
    userEmail: user.email ?? null,
    userPrompts,
    collections,
    dbError,
  };
}
