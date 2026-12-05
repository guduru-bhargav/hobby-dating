import React, { useCallback, useEffect, useRef, useState } from "react";
import Icon from "./Icon";
import SafetySheet from "./SafetySheet";
import { ProfileDetail } from "./ProfileDetail";
import {
  fetchMessages,
  getOrCreateConversation,
  markConversationRead,
  markNotificationsRead,
  sendMessage,
} from "../api/chat";
import { supabase } from "../lib/supabase";
import { MESSAGE_MAX } from "../lib/constants";
import { sharedHobbies } from "../api/discover";
import { activityLabel, clockTime, errorMessage, photoOf, promptsOf } from "../lib/utils";

const TYPING_SEND_EVERY = 2500; // ms between "typing" pings while the viewer types
const TYPING_SHOW_FOR = 4000; // ms a received "typing" ping stays visible

// Up to three openers built from what the two people actually share
const icebreakers = (viewer, other) => {
  const ideas = sharedHobbies(viewer, other).map((h) => `You're into ${h} too! What got you started?`);
  const prompt = promptsOf(other)[0];
  if (prompt) ideas.push(`I liked your answer to "${prompt.q}" — tell me more!`);
  ideas.push("What does a perfect weekend look like for you?");
  return ideas.slice(0, 3);
};
import "./ChatBox.css";

// One-to-one chat with `profile` (the other person). `meId` is the viewer's auth id.
// `onRead` (optional) is called right after notifications for this conversation are marked
// read, so a parent badge count can refresh immediately instead of waiting on realtime.
// `onBlocked(userId)` runs after the viewer blocks this person from the chat menu.
// `viewer` is the viewer's own profile row, used to suggest openers.
function ChatBox({ meId, viewer, profile, onBack, onRead, onBlocked }) {
  const [conversation, setConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [viewingProfile, setViewingProfile] = useState(false);
  const [showSafety, setShowSafety] = useState(false);
  const [otherTyping, setOtherTyping] = useState(false);
  const listRef = useRef(null);
  const channelRef = useRef(null);
  const lastTypingSent = useRef(0);
  const typingTimer = useRef(null);

  // Open (or create) the conversation for this pair and load its history
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    setConversation(null);
    setMessages([]);

    (async () => {
      try {
        const conv = await getOrCreateConversation(meId, profile.user_id);
        if (cancelled) return;
        const history = await fetchMessages(conv.id);
        if (cancelled) return;
        setConversation(conv);
        setMessages(history);
        await Promise.all([markNotificationsRead(meId, conv.id), markConversationRead(conv.id)]);
        onRead?.();
      } catch (err) {
        if (!cancelled) setError(errorMessage(err, "Couldn't open this chat."));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [meId, profile.user_id, onRead]);

  // Live messages, read receipts and typing for this conversation
  useEffect(() => {
    if (!conversation?.id) return;

    const channel = supabase
      .channel(`chat_${conversation.id}`)
      // Read receipts arrive as updates to read_at on the viewer's own messages
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "messages",
          filter: `conversation_id=eq.${conversation.id}`,
        },
        (payload) => {
          const row = payload.new;
          setMessages((prev) => prev.map((m) => (m.id === row.id ? { ...m, ...row } : m)));
        }
      )
      .on("broadcast", { event: "typing" }, ({ payload }) => {
        if (payload?.user === meId) return;
        setOtherTyping(true);
        clearTimeout(typingTimer.current);
        typingTimer.current = setTimeout(() => setOtherTyping(false), TYPING_SHOW_FOR);
      })
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `conversation_id=eq.${conversation.id}`,
        },
        (payload) => {
          const incoming = payload.new;
          setMessages((prev) => (prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming]));
          if (incoming.sender_id !== meId) {
            setOtherTyping(false);
            markConversationRead(conversation.id);
            markNotificationsRead(meId, conversation.id).then(() => onRead?.());
          }
        }
      )
      .subscribe();
    channelRef.current = channel;

    return () => {
      channelRef.current = null;
      clearTimeout(typingTimer.current);
      supabase.removeChannel(channel);
    };
  }, [conversation?.id, meId, onRead]);

  // Keep the latest message in view
  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages.length, otherTyping]);

  // Tell the other person we're typing, at most once every few seconds
  const changeDraft = (value) => {
    setDraft(value);
    const now = Date.now();
    if (value.trim() && channelRef.current && now - lastTypingSent.current > TYPING_SEND_EVERY) {
      lastTypingSent.current = now;
      channelRef.current.send({ type: "broadcast", event: "typing", payload: { user: meId } });
    }
  };

  const dispatch = useCallback(
    async (text, tempId) => {
      try {
        const saved = await sendMessage(conversation.id, meId, text);
        setMessages((prev) => {
          // Realtime may already have delivered the saved row; never show it twice
          const withoutTemp = prev.filter((m) => m.id !== tempId);
          return withoutTemp.some((m) => m.id === saved.id) ? withoutTemp : [...withoutTemp, saved];
        });
      } catch {
        setMessages((prev) =>
          prev.map((m) => (m.id === tempId ? { ...m, status: "failed" } : m))
        );
      }
    },
    [conversation?.id, meId]
  );

  const handleSend = (e) => {
    e?.preventDefault();
    const text = draft.trim();
    if (!text || !conversation) return;

    const tempId = `tmp-${Date.now()}`;
    setDraft("");
    setMessages((prev) => [
      ...prev,
      {
        id: tempId,
        conversation_id: conversation.id,
        sender_id: meId,
        message: text,
        created_at: new Date().toISOString(),
        status: "sending",
      },
    ]);
    dispatch(text, tempId);
  };

  const retry = (msg) => {
    setMessages((prev) =>
      prev.map((m) => (m.id === msg.id ? { ...m, status: "sending" } : m))
    );
    dispatch(msg.message, msg.id);
  };

  const onKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const name = profile.first_name || "Member";
  const activity = activityLabel(profile.last_active_at);
  // "Seen" goes under the viewer's latest message once the other person has read it
  const lastMine = [...messages].reverse().find((m) => m.sender_id === meId && !m.status);
  const seenId = lastMine?.read_at ? lastMine.id : null;

  return (
    <section className="chat-panel" aria-label={`Chat with ${name}`}>
      <header className="chat-head">
        {onBack && (
          <button type="button" className="icon-btn chat-back" onClick={onBack} aria-label="Back to messages">
            <Icon name="back" size={20} />
          </button>
        )}
        {/* Tap the person's name/photo to see their full profile again, any time */}
        <button type="button" className="chat-head-id" onClick={() => setViewingProfile(true)}
          aria-label={`View ${name}'s profile`}>
          <img className="chat-avatar" src={photoOf(profile, 1)} alt="" />
          <div className="chat-head-text">
            <h3>{name}</h3>
            {otherTyping ? <p className="chat-typing-label">typing…</p>
              : (activity || profile.location_city) && <p>{activity || profile.location_city}</p>}
          </div>
          <Icon name="arrowRight" size={16} className="chat-head-chevron" />
        </button>
        <button type="button" className="icon-btn chat-more" onClick={() => setShowSafety(true)}
          aria-label={`Report or block ${name}`} title="Report or block">
          <Icon name="more" size={20} />
        </button>
      </header>

      {viewingProfile && (
        <ProfileDetail
          profile={profile}
          onClose={() => setViewingProfile(false)}
          onSafety={() => {
            setViewingProfile(false);
            setShowSafety(true);
          }}
        />
      )}

      {showSafety && (
        <SafetySheet
          meId={meId}
          profile={profile}
          onClose={() => setShowSafety(false)}
          onBlocked={(id) => onBlocked?.(id)}
        />
      )}

      <div className="chat-messages" ref={listRef}>
        {loading && <div className="chat-state"><div className="spinner" /></div>}
        {error && <div className="form-error chat-state" role="alert">{error}</div>}

        {!loading && !error && messages.length === 0 && (
          <div className="chat-state chat-intro">
            <img className="chat-avatar lg" src={photoOf(profile, 1)} alt="" />
            <p>You and {name} liked each other. Break the ice:</p>
            {conversation && (
              <div className="icebreakers">
                {icebreakers(viewer, profile).map((idea) => (
                  <button key={idea} type="button" className="icebreaker" onClick={() => setDraft(idea)}>
                    {idea}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {messages.map((msg) => {
          const mine = msg.sender_id === meId;
          return (
            <div key={msg.id} className={`bubble-row ${mine ? "mine" : "theirs"}`}>
              <div className={`bubble ${msg.status === "failed" ? "failed" : ""}`}>
                <p>{msg.message}</p>
                <span className="bubble-meta">
                  {msg.status === "sending" && "Sending…"}
                  {msg.status === "failed" && (
                    <button type="button" className="retry" onClick={() => retry(msg)}>
                      Not sent · Retry
                    </button>
                  )}
                  {!msg.status && clockTime(msg.created_at)}
                  {msg.id === seenId && " · Seen"}
                </span>
              </div>
            </div>
          );
        })}
        {otherTyping && (
          <div className="bubble-row theirs" aria-live="polite">
            <div className="bubble typing-bubble" aria-label={`${name} is typing`}>
              <i /><i /><i />
            </div>
          </div>
        )}
      </div>

      <form className="chat-compose" onSubmit={handleSend}>
        <textarea
          className="input"
          rows={1}
          placeholder={conversation ? "Write a message…" : "Opening chat…"}
          value={draft}
          onChange={(e) => changeDraft(e.target.value)}
          onKeyDown={onKeyDown}
          maxLength={MESSAGE_MAX}
          disabled={!conversation}
          aria-label="Message"
        />
        <button type="submit" className="btn btn-primary send-btn"
          disabled={!conversation || !draft.trim()} aria-label="Send message">
          <Icon name="send" size={18} />
        </button>
      </form>
    </section>
  );
}

export default ChatBox;
