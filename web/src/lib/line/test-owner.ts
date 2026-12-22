import { createClient, hasSupabaseConfig } from "@/lib/supabase/server";

export async function getTestOwner() {
  if (!hasSupabaseConfig() || !process.env.SUPER_ADMIN_EMAIL) return null;
  const db = await createClient();
  const { data, error } = await db.auth.getUser();
  if (error || !data.user || data.user.email?.trim().toLowerCase() !==
      process.env.SUPER_ADMIN_EMAIL.trim().toLowerCase() ||
      data.user.id !== process.env.SYNAPSE_LINE_TEST_OWNER_ID) return null;
  return { db, owner: data.user.id };
}
