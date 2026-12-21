// The Supabase project used for sync. Both values are public by design: the
// publishable key can only do what the row-level security in
// supabase/schema.sql allows (each user reads and writes only their own rows).
// Never put the project's secret key (or service_role key) here.
// Empty values turn sync off.
export const SUPABASE_URL = "https://gpmbucvljyzrweaalnma.supabase.co";
export const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_B4T5jlynC1lj-WyCHVjNeQ_OlmRENIp";
