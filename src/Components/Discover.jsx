import React, { useCallback, useEffect, useState } from "react";
import Icon from "./Icon";
import FiltersSheet from "./FiltersSheet";
import SafetySheet from "./SafetySheet";
import { MatchModal, ProfileCard, ProfileDetail } from "./ProfileDetail";
import { EMPTY_FILTERS, countActiveFilters } from "../lib/filters";
import { fetchProfiles, fetchSwipeState } from "../api/discover";
import { useSwipeActions } from "../lib/useSwipeActions";
import { errorMessage } from "../lib/utils";
import "./Discover.css";

// `profile` is the viewer's own profile row; its user_id is the auth id
function Discover({ profile: me, hiddenIds, onMessage, onBlocked, onSwipesChanged }) {
  const [profiles, setProfiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [showFilters, setShowFilters] = useState(false);
  const [viewing, setViewing] = useState(null);
  const [safetyFor, setSafetyFor] = useState(null);

  const { swipes, setSwipes, busyId, match, setMatch, isMatch, toggleLike, pass, actionError } =
    useSwipeActions(me, onSwipesChanged);

  const loadFeed = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const state = await fetchSwipeState(me.user_id);
      const list = await fetchProfiles(me, filters, { hidden: hiddenIds, passed: [...state.passed] });
      setSwipes(state);
      setProfiles(list);
    } catch (err) {
      setError(errorMessage(err, "Couldn't load profiles."));
    } finally {
      setLoading(false);
    }
  }, [me, filters, hiddenIds, setSwipes]);

  useEffect(() => {
    loadFeed();
  }, [loadFeed]);

  const handlePass = (p) =>
    pass(p, () => {
      setProfiles((prev) => prev.filter((x) => x.user_id !== p.user_id));
      setViewing(null);
    });

  const message = (p) => {
    setViewing(null);
    setMatch(null);
    onMessage(p);
  };

  const activeCount = countActiveFilters(filters);
  const shown = error || actionError;

  return (
    <section className="discover">
      <header className="view-head">
        <div>
          <p className="eyebrow">Discover</p>
          <h1>People you'll click with</h1>
        </div>
        <div className="view-head-actions">
          <button type="button" className="icon-btn" onClick={loadFeed} disabled={loading}
            aria-label="Refresh profiles">
            <Icon name="refresh" size={18} className={loading ? "spin" : ""} />
          </button>
          <button type="button" className="btn btn-ghost filter-btn" onClick={() => setShowFilters(true)}>
            <Icon name="filter" size={16} /> Filters
            {activeCount > 0 && <span className="count-badge">{activeCount}</span>}
          </button>
        </div>
      </header>

      {me.is_paused && (
        <div className="form-success" role="status">
          Your profile is paused, so others can't find you in Discover. Turn it back on in Settings.
        </div>
      )}

      {shown && <div className="form-error" role="alert">{shown}</div>}

      {loading && <div className="deck-state"><div className="spinner" /><p>Finding people…</p></div>}

      {!loading && profiles.length === 0 && !error && (
        <div className="deck-state empty">
          <div className="empty-icon"><Icon name="sparkle" size={28} /></div>
          <h3>You're all caught up</h3>
          <p>
            {activeCount > 0
              ? "Nobody matches these filters. Try widening them."
              : "New people join every day. Check back soon, or tap refresh."}
          </p>
          <div className="deck-state-actions">
            {activeCount > 0 && (
              <button type="button" className="btn btn-ghost" onClick={() => setFilters(EMPTY_FILTERS)}>
                Clear filters
              </button>
            )}
            <button type="button" className="btn btn-primary" onClick={loadFeed}>Refresh</button>
          </div>
        </div>
      )}

      {!loading && profiles.length > 0 && (
        <div className="feed-grid">
          {profiles.map((p) => (
            <ProfileCard
              key={p.user_id}
              profile={p}
              viewer={me}
              matched={isMatch(p.user_id)}
              liked={swipes.liked.has(p.user_id)}
              busy={busyId === p.user_id}
              onToggleLike={() => toggleLike(p)}
              onPass={() => handlePass(p)}
              onMessage={() => message(p)}
              onOpen={() => setViewing(p)}
            />
          ))}
        </div>
      )}

      {showFilters && (
        <FiltersSheet
          filters={filters}
          onChange={setFilters}
          onReset={() => setFilters(EMPTY_FILTERS)}
          onClose={() => setShowFilters(false)}
        />
      )}

      {match && (
        <MatchModal me={me} profile={match} onMessage={() => message(match)} onKeepBrowsing={() => setMatch(null)} />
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
            setProfiles((prev) => prev.filter((x) => x.user_id !== id));
            onBlocked?.(id);
          }}
        />
      )}
    </section>
  );
}

export default Discover;
