import { useState } from "react";
import { hasLikedMe, likeProfile, passProfile, unlikeProfile } from "../api/discover";
import { errorMessage } from "./utils";

const EMPTY_SWIPES = { liked: new Set(), passed: new Set(), likedMe: new Set() };

// Shared by Discover and "Likes you": like / unlike / pass with match detection.
// `onChange` runs after every successful change so badges elsewhere can refresh.
export function useSwipeActions(me, onChange) {
  const [swipes, setSwipes] = useState(EMPTY_SWIPES);
  const [busyId, setBusyId] = useState(null);
  const [match, setMatch] = useState(null);
  const [actionError, setActionError] = useState("");

  const isMatch = (id) => swipes.liked.has(id) && swipes.likedMe.has(id);

  const withSet = (key, id, add) =>
    setSwipes((prev) => {
      const next = new Set(prev[key]);
      if (add) next.add(id);
      else next.delete(id);
      return { ...prev, [key]: next };
    });

  const run = async (id, work) => {
    if (busyId) return;
    setBusyId(id);
    setActionError("");
    try {
      await work();
      onChange?.();
    } catch (err) {
      setActionError(errorMessage(err, "Couldn't save that. Try again."));
    } finally {
      setBusyId(null);
    }
  };

  const toggleLike = (profile) =>
    run(profile.user_id, async () => {
      const id = profile.user_id;
      if (swipes.liked.has(id)) {
        await unlikeProfile(me.user_id, id);
        withSet("liked", id, false);
        return;
      }
      await likeProfile(me.user_id, id);
      withSet("liked", id, true);
      withSet("passed", id, false);
      // Ask the database rather than trusting local state: they may have liked us a second ago
      if (await hasLikedMe(me.user_id, id)) {
        withSet("likedMe", id, true);
        setMatch(profile);
      }
    });

  const pass = (profile, after) =>
    run(profile.user_id, async () => {
      await passProfile(me.user_id, profile.user_id);
      withSet("liked", profile.user_id, false);
      withSet("passed", profile.user_id, true);
      after?.();
    });

  return { swipes, setSwipes, busyId, match, setMatch, isMatch, toggleLike, pass, actionError };
}
