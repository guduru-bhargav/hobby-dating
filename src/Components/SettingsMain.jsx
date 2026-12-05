import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import "./SettingsMain.css";
import Icon from "./Icon";
import { supabase } from "../lib/supabase";
import { deleteMyAccount } from "../api/account";
import { saveProfile } from "../api/profiles";
import { listBlocked, unblockUser } from "../api/safety";
import { errorMessage, photoOf } from "../lib/utils";

const DELETE_WORD = "DELETE";

// People the viewer has blocked, with a way to unblock
function BlockedList({ meId, onUnblocked }) {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    let cancelled = false;
    listBlocked(meId)
      .then((list) => !cancelled && setRows(list))
      .catch((err) => !cancelled && setError(errorMessage(err, "Couldn't load blocked members.")));
    return () => {
      cancelled = true;
    };
  }, [meId]);

  const unblock = async (id) => {
    setBusyId(id);
    setError("");
    try {
      await unblockUser(meId, id);
      setRows((prev) => prev.filter((r) => r.blocked !== id));
      onUnblocked?.(id);
    } catch (err) {
      setError(errorMessage(err, "Couldn't unblock. Try again."));
    } finally {
      setBusyId(null);
    }
  };

  if (error) return <div className="form-error" role="alert">{error}</div>;
  if (!rows) return <div className="spinner" />;
  if (!rows.length) return <p className="set-muted">You haven't blocked anyone.</p>;

  return (
    <ul className="blocked-list">
      {rows.map((r) => (
        <li key={r.blocked}>
          <img src={photoOf(r.profile, 1)} alt="" />
          <span>
            <strong>{r.profile?.first_name || "Former member"}</strong>
            {r.profile?.location_city && <small>{r.profile.location_city}</small>}
          </span>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => unblock(r.blocked)}
            disabled={busyId === r.blocked}>
            {busyId === r.blocked ? "Unblocking…" : "Unblock"}
          </button>
        </li>
      ))}
    </ul>
  );
}

function DeleteAccount({ me }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const handleDelete = async (e) => {
    e.preventDefault();
    if (typed !== DELETE_WORD) return;
    setBusy(true);
    setError("");
    try {
      await deleteMyAccount(me.id);
      navigate("/dashboard", { replace: true });
    } catch (err) {
      setBusy(false);
      setError(errorMessage(err, "Couldn't delete your account. Please try again or contact support."));
    }
  };

  return (
    <div className="set-row danger-zone">
      <div>
        <span className="set-label">Delete account</span>
        <p>
          Permanently removes your profile, photos, likes, matches and messages. This can't be undone.
        </p>
        {open && (
          <form className="delete-confirm" onSubmit={handleDelete}>
            <label htmlFor="set-delete">Type <strong>{DELETE_WORD}</strong> to confirm</label>
            <input id="set-delete" className="input" autoComplete="off" value={typed}
              onChange={(e) => setTyped(e.target.value)} autoFocus />
            {error && <div className="form-error" role="alert">{error}</div>}
            <div className="delete-actions">
              <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)} disabled={busy}>
                Cancel
              </button>
              <button type="submit" className="btn btn-danger-solid" disabled={busy || typed !== DELETE_WORD}>
                {busy ? "Deleting…" : "Delete my account"}
              </button>
            </div>
          </form>
        )}
      </div>
      {!open && (
        <button type="button" className="btn btn-danger" onClick={() => setOpen(true)}>
          <Icon name="trash" size={16} /> Delete account
        </button>
      )}
    </div>
  );
}

// Pause: hide from Discover without deleting anything (Hinge / Bumble "snooze")
function PauseProfile({ me, profile, onProfileUpdated }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const paused = !!profile?.is_paused;

  const toggle = async () => {
    setBusy(true);
    setError("");
    try {
      onProfileUpdated(await saveProfile(me.id, { is_paused: !paused }));
    } catch (err) {
      setError(errorMessage(err, "Couldn't change that. Try again."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="set-row">
      <div>
        <span className="set-label">Pause my profile</span>
        <p>
          {paused
            ? "You're hidden from Discover. Your matches and chats still work."
            : "Take a break: hide from Discover while keeping your matches and chats."}
        </p>
        {error && <div className="form-error" role="alert">{error}</div>}
      </div>
      <button type="button" role="switch" aria-checked={paused} aria-label="Pause my profile"
        className={`switch ${paused ? "on" : ""}`} onClick={toggle} disabled={busy || !profile}>
        <span />
      </button>
    </div>
  );
}

function SettingsMain({ me, profile, onProfileUpdated, onLogout, onUnblocked }) {
  const [form, setForm] = useState({ current: "", next: "", confirm: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const update = (name, value) => setForm((prev) => ({ ...prev, [name]: value }));

  // Re-check the current password before changing it, so a left-open session can't change it silently
  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (form.next.length < 8) {
      setError("New password must be at least 8 characters.");
      return;
    }
    if (form.next !== form.confirm) {
      setError("New passwords don't match.");
      return;
    }
    if (form.next === form.current) {
      setError("Choose a password you haven't used here before.");
      return;
    }

    setBusy(true);
    const { error: verifyError } = await supabase.auth.signInWithPassword({
      email: me.email,
      password: form.current,
    });
    if (verifyError) {
      setBusy(false);
      setError("Your current password is incorrect.");
      return;
    }

    const { error: updateError } = await supabase.auth.updateUser({ password: form.next });
    setBusy(false);

    if (updateError) {
      setError(errorMessage(updateError));
      return;
    }
    setForm({ current: "", next: "", confirm: "" });
    setSuccess("Password updated.");
  };

  return (
    <div className="settings-page">
      <header className="view-head">
        <div>
          <p className="eyebrow">Settings</p>
          <h1>Account & security</h1>
        </div>
      </header>

      <section className="set-card">
        <h3>Account</h3>
        <div className="set-row">
          <div>
            <span className="set-label">Email</span>
            <strong>{me.email}</strong>
          </div>
        </div>
        <PauseProfile me={me} profile={profile} onProfileUpdated={onProfileUpdated} />
        <DeleteAccount me={me} />
      </section>

      <section className="set-card">
        <h3>Blocked members</h3>
        <BlockedList meId={me.id} onUnblocked={onUnblocked} />
      </section>

      <section className="set-card">
        <h3>Change password</h3>
        <form className="set-form" onSubmit={handlePasswordChange}>
          <div className="field">
            <label htmlFor="set-current">Current password</label>
            <input id="set-current" className="input" type="password" autoComplete="current-password"
              value={form.current} onChange={(e) => update("current", e.target.value)} required />
          </div>
          <div className="set-grid">
            <div className="field">
              <label htmlFor="set-new">New password</label>
              <input id="set-new" className="input" type="password" autoComplete="new-password"
                value={form.next} onChange={(e) => update("next", e.target.value)} required />
            </div>
            <div className="field">
              <label htmlFor="set-confirm">Confirm new password</label>
              <input id="set-confirm" className="input" type="password" autoComplete="new-password"
                value={form.confirm} onChange={(e) => update("confirm", e.target.value)} required />
            </div>
          </div>
          {error && <div className="form-error" role="alert">{error}</div>}
          {success && <div className="form-success" role="status">{success}</div>}
          <div>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? "Updating…" : "Update password"}
            </button>
          </div>
        </form>
      </section>

      <section className="set-card">
        <h3>Help & safety</h3>
        <ul className="set-links">
          <li><Link to="/contact"><Icon name="mail" size={18} /> Contact support</Link></li>
          <li><Link to="/guidelines"><Icon name="shield" size={18} /> Community guidelines & safety tips</Link></li>
          <li><Link to="/privacy"><Icon name="lock" size={18} /> Privacy policy</Link></li>
          <li><Link to="/terms"><Icon name="flag" size={18} /> Terms of service</Link></li>
        </ul>
      </section>

      <section className="set-card">
        <button type="button" className="btn btn-ghost set-logout" onClick={onLogout}>
          <Icon name="logout" size={18} /> Log out
        </button>
      </section>
    </div>
  );
}

export default SettingsMain;
