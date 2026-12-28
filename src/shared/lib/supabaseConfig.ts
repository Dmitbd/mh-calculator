export type SupabaseConfig = {
  anonKey: string;
  url: string;
};

type SupabaseEnv = Record<string, string | undefined>;

const publicSupabaseEnv: SupabaseEnv = {
  EXPO_PUBLIC_SERVER_ENABLED: process.env.EXPO_PUBLIC_SERVER_ENABLED,
  EXPO_PUBLIC_SUPABASE_ANON_KEY: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
  EXPO_PUBLIC_SUPABASE_URL: process.env.EXPO_PUBLIC_SUPABASE_URL,
};

export function isServerEnabled(env: SupabaseEnv = publicSupabaseEnv): boolean {
  const enabled = env.EXPO_PUBLIC_SERVER_ENABLED?.trim().toLowerCase();
  return enabled !== "false" && enabled !== "off" && enabled !== "0";
}

export function readSupabaseConfig(
  env: SupabaseEnv = publicSupabaseEnv,
): SupabaseConfig | null {
  if (!isServerEnabled(env)) return null;

  const url = env.EXPO_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = env.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (!url || !anonKey) {
    return null;
  }

  return { anonKey, url };
}
