import React from "react";
import { AppShell } from "@/components/layout/app-shell";
import { AuthClient } from "@/components/auth/auth-client";
import { getSessionContext } from "@/lib/supabase/session-data";

export const dynamic = "force-dynamic";

interface AuthPageProps {
  searchParams: Promise<{ next?: string }>;
}

export default async function AuthPage({ searchParams }: AuthPageProps) {
  const params = await searchParams;
  const ctx = await getSessionContext();
  const nextPath =
    params.next && params.next.startsWith("/") ? params.next : "/";

  return (
    <AppShell userEmail={ctx.userEmail} searchablePrompts={ctx.userPrompts}>
      <AuthClient
        supabaseConfigured={ctx.supabaseConfigured}
        nextPath={nextPath}
      />
    </AppShell>
  );
}
