import { createClient } from "@supabase/supabase-js";

const runtime = typeof window !== "undefined" ? window.__CHESSGOATED_CONFIG__ || {} : {};
const url = runtime.url || import.meta.env.VITE_SUPABASE_URL;
const key = runtime.publishableKey || import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

export const supabase = url && key ? createClient(url, key) : null;
