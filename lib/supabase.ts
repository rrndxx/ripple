import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

function getMissingEnvMessage(name: string) {
  return `${name} is missing. Add it in your .env.local file.`;
}

export function getBrowserSupabaseClient() {
  if (!supabaseUrl) {
    throw new Error(getMissingEnvMessage("NEXT_PUBLIC_SUPABASE_URL"));
  }

  if (!supabaseAnonKey) {
    throw new Error(getMissingEnvMessage("NEXT_PUBLIC_SUPABASE_ANON_KEY"));
  }

  return createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

export function getServerSupabaseClient() {
  if (!supabaseUrl) {
    throw new Error(getMissingEnvMessage("NEXT_PUBLIC_SUPABASE_URL"));
  }

  if (!supabaseServiceRoleKey) {
    throw new Error(getMissingEnvMessage("SUPABASE_SERVICE_ROLE_KEY"));
  }

  return createClient(supabaseUrl, supabaseServiceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
