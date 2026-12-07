import React from "react";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { PublicPromptClient } from "@/components/public/public-prompt-client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { fetchPromptBySlug } from "@/lib/supabase/queries";
import { DEMO_PROMPTS } from "@/lib/demo-data";
import type { PromptRecord } from "@/types/prompt";

export const dynamic = "force-dynamic";

interface PublicPromptPageProps {
  params: Promise<{ slug: string }>;
}

export default async function PublicPromptPage({
  params,
}: PublicPromptPageProps) {
  const { slug } = await params;
  const supabaseConfigured = isSupabaseConfigured();

  let userId: string | null = null;
  let userEmail: string | null = null;
  let prompt: PromptRecord | null = null;

  if (supabaseConfigured) {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      userId = user?.id ?? null;
      userEmail = user?.email ?? null;
      prompt = await fetchPromptBySlug(supabase, slug).catch(() => null);
    }
  }

  // Fallback к демо-промптам, если Supabase не настроен или slug из базового набора демо
  if (!prompt && !supabaseConfigured) {
    prompt = DEMO_PROMPTS.find((p) => p.slug === slug) ?? null;
  }

  if (!prompt) {
    notFound();
  }

  return (
    <AppShell userEmail={userEmail} searchablePrompts={[prompt, ...DEMO_PROMPTS]}>
      <PublicPromptClient
        prompt={prompt}
        userId={userId}
        supabaseConfigured={supabaseConfigured}
      />
    </AppShell>
  );
}
