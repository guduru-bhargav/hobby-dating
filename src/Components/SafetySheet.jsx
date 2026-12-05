import React, { useState } from "react";
import Icon from "./Icon";
import { REPORT_REASONS } from "../lib/constants";
import { blockUser, reportUser } from "../api/safety";
import { errorMessage } from "../lib/utils";
import "./SafetySheet.css";

// Report and/or block someone. Reached from any profile and from the chat header.
// `onBlocked(userId)` lets the parent drop that person from its lists straight away.
function SafetySheet({ meId, profile, onClose, onBlocked }) {
  const [mode, setMode] = useState("menu"); // menu | report | done
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  const [alsoBlock, setAlsoBlock] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [doneText, setDoneText] = useState("");
  const name = profile.first_name || "this member";

  const finish = (text, blocked) => {
    setDoneText(text);
    setMode("done");
    if (blocked) onBlocked?.(profile.user_id);
  };

  const handleBlock = async () => {
    setBusy(true);
    setError("");
    try {
      await blockUser(meId, profile.user_id);
      finish(`${name} is blocked. You won't see each other on Cherish, and they can't message you.`, true);
    } catch (err) {
      setError(errorMessage(err, "Couldn't block. Try again."));
    } finally {
      setBusy(false);
    }
  };

  const handleReport = async (e) => {
    e.preventDefault();
    if (!reason) {
      setError("Choose a reason.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await reportUser(meId, profile.user_id, reason, details);
      if (alsoBlock) await blockUser(meId, profile.user_id);
      finish(
        "Thanks for telling us. Our team reviews every report, and the person isn't told who reported them." +
          (alsoBlock ? ` ${name} is also blocked.` : ""),
        alsoBlock
      );
    } catch (err) {
      setError(errorMessage(err, "Couldn't send the report. Try again."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-backdrop safety-backdrop" onClick={onClose}>
      <div className="safety-sheet" role="dialog" aria-modal="true" aria-label={`Safety options for ${name}`}
        onClick={(e) => e.stopPropagation()}>
        <header className="safety-head">
          <h3>{mode === "report" ? `Report ${name}` : mode === "done" ? "Done" : `${name}`}</h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <Icon name="x" size={18} />
          </button>
        </header>

        {mode === "menu" && (
          <div className="safety-menu">
            <button type="button" className="safety-option" onClick={() => setMode("report")}>
              <Icon name="flag" size={20} />
              <span>
                <strong>Report</strong>
                <small>Fake profile, harassment, scams or anything else. It's anonymous.</small>
              </span>
            </button>
            <button type="button" className="safety-option danger" onClick={handleBlock} disabled={busy}>
              <Icon name="ban" size={20} />
              <span>
                <strong>{busy ? "Blocking…" : "Block"}</strong>
                <small>Hide each other everywhere and end the conversation.</small>
              </span>
            </button>
            {error && <div className="form-error" role="alert">{error}</div>}
          </div>
        )}

        {mode === "report" && (
          <form className="safety-form" onSubmit={handleReport}>
            <fieldset className="safety-reasons">
              <legend className="field-label">What's wrong?</legend>
              {REPORT_REASONS.map((r) => (
                <label key={r.value} className={`safety-reason ${reason === r.value ? "active" : ""}`}>
                  <input type="radio" name="reason" value={r.value} checked={reason === r.value}
                    onChange={() => setReason(r.value)} />
                  {r.label}
                </label>
              ))}
            </fieldset>
            <div className="field">
              <label htmlFor="report-details">Anything else we should know? (optional)</label>
              <textarea id="report-details" className="input" rows={3} maxLength={1000}
                value={details} onChange={(e) => setDetails(e.target.value)} />
            </div>
            <label className="safety-check">
              <input type="checkbox" checked={alsoBlock} onChange={(e) => setAlsoBlock(e.target.checked)} />
              Also block {name}
            </label>
            {error && <div className="form-error" role="alert">{error}</div>}
            <div className="safety-actions">
              <button type="button" className="btn btn-ghost" onClick={() => setMode("menu")} disabled={busy}>
                Back
              </button>
              <button type="submit" className="btn btn-primary" disabled={busy}>
                {busy ? "Sending…" : "Send report"}
              </button>
            </div>
          </form>
        )}

        {mode === "done" && (
          <div className="safety-done">
            <div className="safety-done-icon"><Icon name="shield" size={26} /></div>
            <p>{doneText}</p>
            <button type="button" className="btn btn-primary btn-block" onClick={onClose}>OK</button>
          </div>
        )}
      </div>
    </div>
  );
}

export default SafetySheet;
