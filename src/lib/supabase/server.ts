import {
  createClient,
  type SupabaseClient,
  type SupabaseClientOptions,
} from "@supabase/supabase-js";
import ws from "ws";

type RealtimeTransport = NonNullable<
  SupabaseClientOptions<"public">["realtime"]
>["transport"];

let cachedAdminClient: SupabaseClient | null = null;

/**
 * Returns a server-only Supabase admin client using the service role key.
 * Returns null if Supabase env vars are not configured yet so manual mode
 * and unit tests continue running cleanly without external credentials.
 */
export function getSupabaseAdmin(): SupabaseClient | null {
  if (cachedAdminClient) {
    return cachedAdminClient;
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey) {
    return null;
  }

  cachedAdminClient = createClient(url, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
    ...(typeof globalThis.WebSocket === "undefined"
      ? { realtime: { transport: ws as unknown as RealtimeTransport } }
      : {}),
  });

  return cachedAdminClient;
}
