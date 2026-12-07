export function getSupabaseEnv(): {
  url: string;
  anonKey: string;
  configured: boolean;
} {
  const rawUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
  const anonKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    "";

  let url = rawUrl;
  if (rawUrl.startsWith("https://") || rawUrl.startsWith("http://")) {
    try {
      url = new URL(rawUrl).origin;
    } catch {
      url = rawUrl.replace(/\/+$/, "");
    }
  }

  const isPlaceholder =
    url.includes("your-project-ref") ||
    anonKey.includes("your-supabase-anon-key");

  const configured =
    url.length > 0 &&
    anonKey.length > 0 &&
    !isPlaceholder &&
    (url.startsWith("https://") || url.startsWith("http://"));

  return {
    url,
    anonKey,
    configured,
  };
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseEnv().configured;
}
