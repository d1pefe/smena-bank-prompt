import React from "react";
import { AppShell } from "@/components/layout/app-shell";
import { VaultClient } from "@/components/library/vault-client";
import { getSessionContext } from "@/lib/supabase/session-data";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const ctx = await getSessionContext();

  return (
    <AppShell
      userEmail={ctx.userEmail}
      searchablePrompts={ctx.userPrompts}
      dbError={ctx.dbError}
    >
      <VaultClient
        initialPrompts={ctx.userPrompts}
        initialCollections={ctx.collections}
        userId={ctx.userId}
        supabaseConfigured={ctx.supabaseConfigured}
      />
    </AppShell>
  );
}
