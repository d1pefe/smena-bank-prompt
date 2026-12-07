import React from "react";
import { AppShell } from "@/components/layout/app-shell";
import { ServicesCatalogClient } from "@/components/services/services-catalog-client";
import { getSessionContext } from "@/lib/supabase/session-data";

export const dynamic = "force-dynamic";

export default async function ServicesPage() {
  const ctx = await getSessionContext();

  return (
    <AppShell userEmail={ctx.userEmail} searchablePrompts={ctx.userPrompts}>
      <ServicesCatalogClient />
    </AppShell>
  );
}
