import { supabase } from "../lib/supabase";

// Everyone hidden from the viewer: people they blocked and people who blocked them.
// Returned as an array so it can go straight into a "not in" filter.
export const fetchHiddenIds = async () => {
  const { data, error } = await supabase.rpc("hidden_user_ids");
  if (error) {
    // Never block sign-in over this: without the block list, nobody is hidden.
    // PGRST202 = function not found (migration 20261205_market_standards.sql not applied yet)
    console.warn(
      error.code === "PGRST202"
        ? "hidden_user_ids() is missing. Run supabase/migrations/20261205_market_standards.sql."
        : "Couldn't load blocked members:",
      error
    );
    return [];
  }
  // setof uuid comes back either as plain strings or as { hidden_user_ids: id }
  return (data || []).map((row) => (typeof row === "string" ? row : row.hidden_user_ids));
};

export const blockUser = async (meId, otherId) => {
  const { error } = await supabase
    .from("blocks")
    .upsert({ blocker: meId, blocked: otherId }, { onConflict: "blocker,blocked", ignoreDuplicates: true });
  if (error) throw error;
};

export const unblockUser = async (meId, otherId) => {
  const { error } = await supabase.from("blocks").delete().eq("blocker", meId).eq("blocked", otherId);
  if (error) throw error;
};

// People the viewer has blocked, newest first, with just enough profile to recognise them
export const listBlocked = async (meId) => {
  const { data: rows, error } = await supabase
    .from("blocks")
    .select("blocked, created_at")
    .eq("blocker", meId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  if (!rows?.length) return [];

  const ids = rows.map((r) => r.blocked);
  const { data: profiles, error: profileError } = await supabase
    .from("profiles")
    .select("user_id, first_name, photo_1, location_city")
    .in("user_id", ids);
  if (profileError) throw profileError;

  return rows.map((r) => ({
    ...r,
    profile: profiles?.find((p) => p.user_id === r.blocked) || null,
  }));
};

export const reportUser = async (meId, otherId, reason, details) => {
  const { error } = await supabase.from("reports").insert({
    reporter: meId,
    reported: otherId,
    reason,
    details: details?.trim() || null,
  });
  if (error) throw error;
};
