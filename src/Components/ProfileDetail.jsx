import React, { useState } from "react";
import Icon from "./Icon";
import {
  activityLabel,
  calculateAge,
  distanceLabel,
  intentLabel,
  parseHobbies,
  photoList,
  photoOf,
  promptsOf,
} from "../lib/utils";

// "Bangalore · 4 km away"
const placeLine = (profile) =>
  [profile.location_city, distanceLabel(profile._km)].filter(Boolean).join(" · ");

// Green dot for members active in the last day
function ActiveDot({ profile }) {
  const label = activityLabel(profile.last_active_at);
  if (label !== "Active now" && label !== "Active today") return null;
  return <span className={`active-dot ${label === "Active now" ? "now" : ""}`} title={label} aria-label={label} />;
}
import { sharedHobbies } from "../api/discover";
import "./Discover.css";

// The main action for a profile: Message once matched, otherwise Like / Liked
function PrimaryAction({ name, matched, liked, busy, onToggleLike, onMessage, block = false, size = "" }) {
  const cls = `btn ${size} ${block ? "btn-block" : ""}`;
  if (matched && onMessage) {
    return (
      <button type="button" className={`${cls} btn-primary`} onClick={onMessage}>
        <Icon name="chat" size={16} /> Message
      </button>
    );
  }
  if (!onToggleLike) return null;
  return (
    <button type="button" className={`${cls} ${liked ? "btn-ghost liked-btn" : "btn-primary"}`}
      onClick={onToggleLike} disabled={busy} aria-pressed={liked}
      aria-label={liked ? `Unlike ${name}` : `Like ${name}`}>
      <Icon name="heart" size={16} strokeWidth={liked ? 0 : 2.2} /> {liked ? "Liked" : "Like"}
    </button>
  );
}

// A grid card for Discover and "Likes you"
export function ProfileCard({ profile, viewer, matched, liked, busy, onToggleLike, onPass, onMessage, onOpen, note }) {
  const age = calculateAge(profile.date_of_birth);
  const hobbies = parseHobbies(profile.hobbies);
  const shared = profile._shared || sharedHobbies(viewer, profile);
  const name = profile.first_name || "Member";

  return (
    <article className="feed-card">
      <div className="feed-photo-wrap">
        <button type="button" className="feed-photo" onClick={onOpen} aria-label={`View ${name}'s profile`}>
          <img src={photoOf(profile, 1)} alt={name} loading="lazy" />
        </button>
        {matched ? (
          <span className="feed-badge match"><Icon name="heart" size={12} strokeWidth={0} /> Match</span>
        ) : shared.length > 0 ? (
          <span className="feed-badge">
            <Icon name="sparkle" size={12} /> {shared.length} shared
          </span>
        ) : null}
      </div>

      <button type="button" className="feed-body" onClick={onOpen} aria-label={`View ${name}'s profile`}>
        <h3>{name}{age !== null ? `, ${age}` : ""} <ActiveDot profile={profile} /></h3>
        {note ? <p className="feed-note">{note}</p> : placeLine(profile) && <p>{placeLine(profile)}</p>}
        {hobbies.length > 0 && (
          <div className="chip-row">
            {hobbies.slice(0, 3).map((h) => (
              <span key={h} className={`chip ${shared.includes(h) ? "chip-shared" : ""}`}>{h}</span>
            ))}
          </div>
        )}
      </button>

      <div className="feed-actions">
        {onPass && !matched && (
          <button type="button" className="icon-btn feed-pass" onClick={onPass} disabled={busy}
            aria-label={`Pass on ${name}`} title="Pass">
            <Icon name="x" size={18} />
          </button>
        )}
        <PrimaryAction name={name} matched={matched} liked={liked} busy={busy}
          onToggleLike={onToggleLike} onMessage={onMessage} size="btn-sm" block />
      </div>
    </article>
  );
}

// Full profile view. Used by Discover, "Likes you" and the chat header.
// Every action prop is optional; leave one out to hide that button.
export function ProfileDetail({ profile, viewer, matched, liked, busy, onToggleLike, onPass, onMessage, onSafety, onClose }) {
  const [photoIndex, setPhotoIndex] = useState(0);
  const photos = photoList(profile);
  const age = calculateAge(profile.date_of_birth);
  const hobbies = parseHobbies(profile.hobbies);
  const shared = viewer ? sharedHobbies(viewer, profile) : [];
  const prompts = promptsOf(profile);
  const name = profile.first_name || "Member";

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="detail-sheet" role="dialog" aria-modal="true" aria-label={`${name}'s profile`}
        onClick={(e) => e.stopPropagation()}>
        <button type="button" className="icon-btn detail-close" onClick={onClose} aria-label="Close">
          <Icon name="x" size={18} />
        </button>

        <button type="button" className="detail-photo"
          onClick={() => setPhotoIndex((i) => (i + 1) % photos.length)}
          aria-label={photos.length > 1 ? "Show the next photo" : name}>
          <img src={photos[photoIndex]} alt={`${name}, photo ${photoIndex + 1}`} />
          {photos.length > 1 && (
            <span className="deck-dots" aria-hidden="true">
              {photos.map((_, i) => <i key={i} className={i === photoIndex ? "on" : ""} />)}
            </span>
          )}
        </button>

        <div className="detail-body">
          <div>
            <h2>{name}{age !== null ? `, ${age}` : ""} <ActiveDot profile={profile} /></h2>
            {placeLine(profile) && (
              <p className="pp-meta"><Icon name="pin" size={13} /> {placeLine(profile)}</p>
            )}
            {activityLabel(profile.last_active_at) && (
              <p className="pp-meta"><Icon name="clock" size={13} /> {activityLabel(profile.last_active_at)}</p>
            )}
          </div>

          <div className="detail-tags">
            {matched && <span className="pill-soft match"><Icon name="heart" size={12} strokeWidth={0} /> You matched</span>}
            {profile.dating_intent && <span className="pill-soft">{intentLabel(profile.dating_intent)}</span>}
          </div>

          {shared.length > 0 && (
            <p className="detail-shared">
              <Icon name="sparkle" size={14} /> You both like {shared.join(", ")}
            </p>
          )}

          {profile.bio?.trim() && <p className="detail-bio">{profile.bio}</p>}

          {prompts.map((p) => (
            <div key={p.q} className="prompt-card">
              <span>{p.q}</span>
              <p>{p.a}</p>
            </div>
          ))}

          {hobbies.length > 0 && (
            <div className="chip-row">
              {hobbies.map((h) => (
                <span key={h} className={`chip ${shared.includes(h) ? "chip-shared" : ""}`}>{h}</span>
              ))}
            </div>
          )}

          <div className="detail-actions">
            <PrimaryAction name={name} matched={matched} liked={liked} busy={busy}
              onToggleLike={onToggleLike} onMessage={onMessage} block />
            {matched && onToggleLike && (
              <button type="button" className="btn btn-ghost btn-block" onClick={onToggleLike} disabled={busy}>
                Unmatch
              </button>
            )}
            {onPass && !matched && (
              <button type="button" className="btn btn-ghost btn-block" onClick={onPass} disabled={busy}>
                <Icon name="x" size={16} /> Pass
              </button>
            )}
          </div>

          {onSafety && (
            <button type="button" className="detail-safety" onClick={onSafety}>
              <Icon name="flag" size={14} /> Report or block {name}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function MatchModal({ me, profile, onMessage, onKeepBrowsing }) {
  return (
    <div className="modal-backdrop" onClick={onKeepBrowsing}>
      <div className="match-modal" role="dialog" aria-modal="true" aria-label="It's a match"
        onClick={(e) => e.stopPropagation()}>
        <div className="match-avatars" aria-hidden="true">
          <img src={photoOf(me, 1)} alt="" />
          <span className="match-hearts"><Icon name="heart" size={26} strokeWidth={0} /></span>
          <img src={photoOf(profile, 1)} alt="" />
        </div>
        <p className="eyebrow">It's a match</p>
        <h2>You and {profile.first_name} liked each other</h2>
        <div className="match-actions">
          <button type="button" className="btn btn-primary" onClick={onMessage}>
            <Icon name="chat" size={18} /> Send a message
          </button>
          <button type="button" className="btn btn-ghost" onClick={onKeepBrowsing}>
            Keep browsing
          </button>
        </div>
      </div>
    </div>
  );
}
