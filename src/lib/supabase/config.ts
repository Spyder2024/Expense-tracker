/**
 * Helper utility to validate and extract Supabase environment variables safely.
 * Prevents network timeouts and server crashes when credentials are dummy placeholders.
 */

export function getSupabaseEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || "";
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() || "";

  // Check if credentials are missing, malformed, or example placeholders
  const isPlaceholder =
    !url ||
    !key ||
    url.includes("your-supabase-project-id") ||
    url.includes("placeholder.supabase.co") ||
    key.includes("your-supabase-anon-key") ||
    key === "placeholder-key" ||
    !url.startsWith("https://");

  return {
    url: isPlaceholder ? "https://placeholder.supabase.co" : url,
    key: isPlaceholder ? "placeholder-key" : key,
    isConfigured: !isPlaceholder,
  };
}
