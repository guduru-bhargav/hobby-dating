import { supabase } from "../lib/supabase";
import { AGE_BANDS, PUBLIC_PROFILE_FIELDS } from "../lib/constants";
import { dobRangeForAges, parseHobbies } from "../lib/utils";

const FEED_SIZE = 60;

// Everything the viewer's swipes say about other people:
//   liked   - people the viewer liked
//   passed  - people the viewer passed on (hidden from the feed)
//   likedMe - people who liked the viewer
// A match is anyone in both liked and likedMe.
export const fetchSwipeState = async (meId) => {
  const [mine, toMe] = await Promise.all([
    supabase.from("swipes").select("to_user, action").eq("from_user", meId),
    supabase.from("swipes").select("from_user").eq("to_user", meId).eq("action", "like"),
  ]);
  if (mine.error) throw mine.error;
  if (toMe.error) throw toMe.error;

  const liked = new Set();
  const passed = new Set();
  for (const row of mine.data || []) (row.action === "like" ? liked : passed).add(row.to_user);
  const likedMe = new Set((toMe.data || []).map((r) => r.from_user));
  return { liked, passed, likedMe };
};

export const matchIdsFrom = ({ liked, likedMe }) => new Set([...liked].filter((id) => likedMe.has(id)));

// People who liked the viewer and are still waiting on an answer
export const pendingLikeIds = ({ liked, passed, likedMe }, hidden = []) =>
  [...likedMe].filter((id) => !liked.has(id) && !passed.has(id) && !hidden.includes(id));

// Number of hobbies two profiles have in common
export const sharedHobbies = (a, b) => {
  const mine = new Set(parseHobbies(a?.hobbies).map((h) => h.toLowerCase()));
  return parseHobbies(b?.hobbies).filter((h) => mine.has(h.toLowerCase()));
};

const excludeIds = (query, ids) =>
  ids.length ? query.not("user_id", "in", `(${ids.join(",")})`) : query;

// The Discover feed. Only shows people who:
//   * match the viewer's "interested in", and whose own preference includes the viewer
//   * the viewer hasn't passed on, and who aren't blocked in either direction
//   * fit the active filters
// Results are ranked by shared hobbies first, then newest members.
export const fetchProfiles = async (me, filters, { hidden = [], passed = [] } = {}) => {
  let query = supabase
    .from("profiles")
    .select(PUBLIC_PROFILE_FIELDS)
    .neq("user_id", me.user_id)
    .order("created_at", { ascending: false })
    .limit(FEED_SIZE);

  query = excludeIds(query, [...hidden, ...passed]).eq("is_paused", false);

  if (me.gender_preference && me.gender_preference !== "everyone") {
    query = query.eq("gender", me.gender_preference);
  }
  if (me.gender) {
    query = query.in("gender_preference", ["everyone", me.gender]);
  }

  if (filters.gender.length) query = query.in("gender", filters.gender);
  if (filters.city.length) query = query.in("location_city", filters.city);

  if (filters.age.length) {
    const bands = AGE_BANDS.filter((b) => filters.age.includes(b.value));
    const clauses = bands.map((b) => {
      const { from, to } = dobRangeForAges(b.min, b.max);
      return `and(date_of_birth.gte.${from},date_of_birth.lte.${to})`;
    });
    query = query.or(clauses.join(","));
  }

  if (filters.hobbies.length) {
    query = query.or(filters.hobbies.map((h) => `hobbies.ilike.%${h}%`).join(","));
  }

  const { data, error } = await query;
  if (error) throw error;

  // Shared hobbies first, then recently active, then closest; stable sort keeps "newest" last
  const recent = (p) => (p.last_active_at ? new Date(p.last_active_at).getTime() : 0);
  const DAY = 864e5;
  const list = (data || [])
    .map((p) => ({ ...p, _shared: sharedHobbies(me, p) }))
    .sort(
      (a, b) =>
        b._shared.length - a._shared.length ||
        Math.floor(recent(b) / DAY) - Math.floor(recent(a) / DAY)
    );
  return withDistances(list);
};

// Adds `_km` (whole kilometres, computed in the database) to each profile that has a location.
// Distance is a nice-to-have: if it fails, profiles come back unchanged.
export const withDistances = async (profiles) => {
  if (!profiles.length) return profiles;
  const { data, error } = await supabase.rpc("distances_to", { ids: profiles.map((p) => p.user_id) });
  if (error) {
    console.warn("Couldn't load distances:", error);
    return profiles;
  }
  const km = new Map((data || []).map((r) => [r.user_id, r.km]));
  return profiles.map((p) => (km.has(p.user_id) ? { ...p, _km: km.get(p.user_id) } : p));
};

// Public profiles for a list of user ids, minus anyone hidden by a block
export const fetchProfilesByIds = async (ids, hidden = []) => {
  const wanted = [...ids].filter((id) => !hidden.includes(id));
  if (!wanted.length) return [];
  const { data, error } = await supabase
    .from("profiles")
    .select(PUBLIC_PROFILE_FIELDS)
    .in("user_id", wanted);
  if (error) throw error;
  return withDistances(data || []);
};

// Like a profile (upsert, so liking twice or liking after a pass is harmless)
export const likeProfile = async (fromId, toId) => {
  const { error } = await supabase
    .from("swipes")
    .upsert({ from_user: fromId, to_user: toId, action: "like" }, { onConflict: "from_user,to_user" });
  if (error) throw error;
};

// Pass: hides the profile from the viewer's feed and from "Likes you"
export const passProfile = async (fromId, toId) => {
  const { error } = await supabase
    .from("swipes")
    .upsert({ from_user: fromId, to_user: toId, action: "pass" }, { onConflict: "from_user,to_user" });
  if (error) throw error;
};

// Undo a like (also unmatches, since a match needs both likes)
export const unlikeProfile = async (fromId, toId) => {
  const { error } = await supabase
    .from("swipes")
    .delete()
    .eq("from_user", fromId)
    .eq("to_user", toId)
    .eq("action", "like");
  if (error) throw error;
};

// True when the other person has already liked the viewer
export const hasLikedMe = async (meId, otherId) => {
  const { data, error } = await supabase
    .from("swipes")
    .select("id")
    .eq("from_user", otherId)
    .eq("to_user", meId)
    .eq("action", "like")
    .maybeSingle();
  if (error) throw error;
  return !!data;
};
