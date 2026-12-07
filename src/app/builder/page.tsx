import React from "react";
import { AppShell } from "@/components/layout/app-shell";
import { PromptBuilderClient } from "@/components/builder/prompt-builder-client";
import { getSessionContext } from "@/lib/supabase/session-data";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { fetchPromptById, fetchPromptBySlug } from "@/lib/supabase/queries";
import { DEMO_PROMPTS } from "@/lib/demo-data";
import type { PromptRecord } from "@/types/prompt";

export const dynamic = "force-dynamic";

interface BuilderPageProps {
  searchParams: Promise<{ id?: string; fork?: string }>;
}

export default async function BuilderPage({ searchParams }: BuilderPageProps) {
  const params = await searchParams;
  const ctx = await getSessionContext();

  let initialPrompt: PromptRecord | null = null;
  let isFork = false;

  if (params.id) {
    if (ctx.supabaseConfigured) {
      const supabase = await createSupabaseServerClient();
      if (supabase) {
        initialPrompt = await fetchPromptById(supabase, params.id).catch(
          () => null,
        );
      }
    } else {
      initialPrompt = DEMO_PROMPTS.find((p) => p.id === params.id) ?? null;
    }
  } else if (params.fork) {
    isFork = true;
    if (ctx.supabaseConfigured) {
      const supabase = await createSupabaseServerClient();
      if (supabase) {
        initialPrompt = await fetchPromptBySlug(supabase, params.fork).catch(
          () => null,
        );
      }
    }
    if (!initialPrompt) {
      initialPrompt = DEMO_PROMPTS.find((p) => p.slug === params.fork) ?? null;
    }
  }

  return (
    <AppShell
      userEmail={ctx.userEmail}
      searchablePrompts={ctx.userPrompts}
    >
      <PromptBuilderClient
        initialPrompt={initialPrompt}
        isFork={isFork}
        collections={ctx.collections}
        userId={ctx.userId}
        supabaseConfigured={ctx.supabaseConfigured}
      />
    </AppShell>
  );
}
