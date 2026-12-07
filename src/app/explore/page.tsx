import React from "react";
import { AppShell } from "@/components/layout/app-shell";
import { ExploreClient } from "@/components/library/explore-client";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { fetchPublicPrompts } from "@/lib/supabase/queries";
import { formatSupabaseError } from "@/lib/supabase/session-data";
import { DEMO_PROMPTS } from "@/lib/demo-data";

export const dynamic = "force-dynamic";

interface ExplorePageProps {
  searchParams: Promise<{ service?: string }>;
}

export default async function ExplorePage({ searchParams }: ExplorePageProps) {
  const params = await searchParams;
  const supabaseConfigured = isSupabaseConfigured();
  let userEmail: string | null = null;
  let publicPrompts = DEMO_PROMPTS;
  let dbError: string | null = null;

  if (supabaseConfigured) {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      userEmail = user?.email ?? null;
      try {
        publicPrompts = await fetchPublicPrompts(supabase);
      } catch (err) {
        dbError = formatSupabaseError(err);
        publicPrompts = DEMO_PROMPTS;
      }
    }
  }

  return (
    <AppShell
      userEmail={userEmail}
      searchablePrompts={publicPrompts}
      dbError={dbError}
    >
      <ExploreClient
        prompts={publicPrompts}
        initialServiceFilter={params.service}
      />
    </AppShell>
  );
}
