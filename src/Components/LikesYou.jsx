import React, { useCallback, useEffect, useState } from "react";
import Icon from "./Icon";
import SafetySheet from "./SafetySheet";
import { MatchModal, ProfileCard, ProfileDetail } from "./ProfileDetail";
import { fetchProfilesByIds, fetchSwipeState, pendingLikeIds } from "../api/discover";
import { useSwipeActions } from "../lib/useSwipeActions";
import { errorMessage } from "../lib/utils";
import "./Discover.css";

// "Likes you": like back to match instantly, or pass
function LikesYou({ profile: me, hiddenIds, onMessage, onBlocked, onSwipesChanged }) {
  const [people, setPeople] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [viewing, setViewing] = useState(null);
  const [safetyFor, setSafetyFor] = useState(null);

  const { swipes, setSwipes, busyId, match, setMatch, isMatch, toggleLike, pass, actionError } =
    useSwipeActions(me, onSwipesChanged);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const state = await fetchSwipeState(me.user_id);
      const list = await fetchProfilesByIds(pendingLikeIds(state, hiddenIds), hiddenIds);
      setSwipes(state);
      setPeople(list);
    } catch (err) {
      setError(errorMessage(err, "Couldn't load your likes."));
    } finally {
      setLoading(false);
    }
  }, [me.user_id, hiddenIds, setSwipes]);

  useEffect(() => {
    load();
  }, [load]);

  const remove = (id) => setPeople((prev) => prev.filter((p) => p.user_id !== id));

  const handlePass = (p) =>
    pass(p, () => {
      remove(p.user_id);
      setViewing(null);
    });

  const message = (p) => {
    setViewing(null);
    setMatch(null);
    remove(p.user_id);
    onMessage(p);
  };

  const shown = error || actionError;

  return (
    <section className="discover">
      <header className="view-head">
        <div>
          <p className="eyebrow">Likes you</p>
          <h1>{people.length ? `${people.length} ${people.length === 1 ? "person likes" : "people like"} you` : "Likes"}</h1>
        </div>
        <div className="view-head-actions">
          <button type="button" className="icon-btn" onClick={load} disabled={loading} aria-label="Refresh likes">
            <Icon name="refresh" size={18} className={loading ? "spin" : ""} />
          </button>
        </div>
      </header>

      {shown && <div className="form-error" role="alert">{shown}</div>}

      {loading && <div className="deck-state"><div className="spinner" /></div>}

      {!loading && !error && people.length === 0 && (
        <div className="deck-state empty">
          <div className="empty-icon"><Icon name="heart" size={28} /></div>
          <h3>No new likes yet</h3>
          <p>A complete profile with a bio and prompts gets noticed more. Likes will show up here.</p>
        </div>
      )}

      {!loading && people.length > 0 && (
        <div className="feed-grid">
          {people.map((p) => (
            <ProfileCard
              key={p.user_id}
              profile={p}
              viewer={me}
              matched={isMatch(p.user_id)}
              liked={swipes.liked.has(p.user_id)}
              busy={busyId === p.user_id}
              note="Liked you"
              onToggleLike={() => toggleLike(p)}
              onPass={() => handlePass(p)}
              onMessage={() => message(p)}
              onOpen={() => setViewing(p)}
            />
          ))}
        </div>
      )}

      {match && (
        <MatchModal
          me={me}
          profile={match}
          onMessage={() => message(match)}
          onKeepBrowsing={() => {
            remove(match.user_id);
            setMatch(null);
          }}
        />
      )}

      {viewing && (
        <ProfileDetail
          profile={viewing}
          viewer={me}
          matched={isMatch(viewing.user_id)}
          liked={swipes.liked.has(viewing.user_id)}
          busy={busyId === viewing.user_id}
          onToggleLike={() => toggleLike(viewing)}
          onPass={() => handlePass(viewing)}
          onMessage={() => message(viewing)}
          onSafety={() => setSafetyFor(viewing)}
          onClose={() => setViewing(null)}
        />
      )}

      {safetyFor && (
        <SafetySheet
          meId={me.user_id}
          profile={safetyFor}
          onClose={() => setSafetyFor(null)}
          onBlocked={(id) => {
            setViewing(null);
            remove(id);
            onBlocked?.(id);
          }}
        />
      )}
    </section>
  );
}

export default LikesYou;
