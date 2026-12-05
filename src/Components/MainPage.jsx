import React, { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import "./MainPage.css";
import { supabase } from "../lib/supabase";
import { getProfileByUserId } from "../api/profiles";
import { countUnreadNotifications } from "../api/chat";
import { fetchSwipeState, pendingLikeIds } from "../api/discover";
import { fetchHiddenIds } from "../api/safety";
import { errorMessage } from "../lib/utils";

import ProfileMenu from "./ProfileMenu";
import BottomNav from "./BottomNav";
import Discover from "./Discover";
import LikesYou from "./LikesYou";
import ChatList from "./ChatList";
import ChatBox from "./ChatBox";
import ProfileMain from "./ProfileMain";
import ProfileEdit from "./ProfileEdit";
import SettingsMain from "./SettingsMain";

// Views: discover | likes | messages | profile | settings
function MainPage() {
  const navigate = useNavigate();
  const [me, setMe] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [view, setView] = useState("discover");
  const [chatTarget, setChatTarget] = useState(null); // profile row of the person being messaged
  const [unread, setUnread] = useState(0);
  const [likesCount, setLikesCount] = useState(0);
  // Everyone blocked in either direction; hidden from every list in the app
  const [hiddenIds, setHiddenIds] = useState([]);

  // Who is logged in, and their profile row
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        const user = sessionData?.session?.user;
        if (!user) {
          navigate("/login", { replace: true });
          return;
        }
        const [{ data, error }, hidden] = await Promise.all([
          getProfileByUserId(user.id),
          fetchHiddenIds(),
        ]);
        if (error) throw error;
        if (!cancelled) {
          setMe(user);
          setProfile(data);
          setHiddenIds(hidden);
        }
      } catch (err) {
        if (!cancelled) setLoadError(errorMessage(err, "Couldn't load your account."));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [navigate]);

  // "Active today" for others: stamp last_active_at when the app opens or comes back into view
  useEffect(() => {
    if (!me?.id) return;
    const touch = () => {
      if (document.visibilityState === "visible") {
        supabase.rpc("touch_last_active").then(({ error }) => {
          if (error) console.warn("Couldn't update activity:", error);
        });
      }
    };
    touch();
    document.addEventListener("visibilitychange", touch);
    return () => document.removeEventListener("visibilitychange", touch);
  }, [me?.id]);

  // Unread count in the browser tab, like every messaging app
  useEffect(() => {
    document.title = unread > 0 ? `(${unread}) Cherish` : "Cherish — Hobby Dating";
  }, [unread]);

  // Unread message badge, kept live by notification inserts and updates
  const refreshUnread = useCallback(async () => {
    if (!me?.id) return;
    try {
      setUnread(await countUnreadNotifications(me.id));
    } catch {
      setUnread(0);
    }
  }, [me?.id]);

  useEffect(() => {
    if (!me?.id) return;
    refreshUnread();
    const channel = supabase
      .channel(`notifications_${me.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "notifications", filter: `user_id=eq.${me.id}` },
        refreshUnread
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [me?.id, refreshUnread]);

  // "Likes you" badge: people who liked the viewer and are still waiting on an answer
  const refreshLikes = useCallback(async () => {
    if (!me?.id) return;
    try {
      setLikesCount(pendingLikeIds(await fetchSwipeState(me.id), hiddenIds).length);
    } catch {
      setLikesCount(0);
    }
  }, [me?.id, hiddenIds]);

  useEffect(() => {
    if (!me?.id) return;
    refreshLikes();
    const channel = supabase
      .channel(`likes_${me.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "swipes", filter: `to_user=eq.${me.id}` },
        refreshLikes
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [me?.id, refreshLikes]);

  // After a block: hide that person everywhere and close their chat if it's open
  const handleBlocked = (userId) => {
    setHiddenIds((prev) => (prev.includes(userId) ? prev : [...prev, userId]));
    setChatTarget((current) => (current?.user_id === userId ? null : current));
  };

  const handleUnblocked = (userId) => setHiddenIds((prev) => prev.filter((id) => id !== userId));

  const openChat = (otherProfile) => {
    setChatTarget(otherProfile);
    setView("messages");
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate("/login", { replace: true });
  };

  if (loading) {
    return (
      <div className="app-loading">
        <div className="spinner" />
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="app-loading">
        <div className="form-error" role="alert">{loadError}</div>
      </div>
    );
  }

  // Signed in but no profile row (e.g. signup stopped halfway): finish it first
  if (!profile) {
    return (
      <div className="setup-screen">
        <ProfileEdit
          me={me}
          profile={null}
          onSaved={(row) => setProfile(row)}
          onCancel={handleLogout}
          cancelLabel="Log out"
        />
      </div>
    );
  }

  const isMessages = view === "messages";
  const badges = { messages: unread, likes: likesCount };

  let content;
  if (view === "discover") {
    content = (
      <Discover profile={profile} hiddenIds={hiddenIds} onMessage={openChat}
        onBlocked={handleBlocked} onSwipesChanged={refreshLikes} />
    );
  } else if (view === "likes") {
    content = (
      <LikesYou profile={profile} hiddenIds={hiddenIds} onMessage={openChat}
        onBlocked={handleBlocked} onSwipesChanged={refreshLikes} />
    );
  } else if (view === "messages") {
    content = (
      <div className={`messages-layout ${chatTarget ? "has-chat" : ""}`}>
        <aside className="messages-list">
          <header className="view-head compact">
            <h1>Messages</h1>
          </header>
          <ChatList
            meId={me.id}
            hiddenIds={hiddenIds}
            selectedId={chatTarget?.user_id}
            onSelect={(p) => setChatTarget(p)}
          />
        </aside>
        <div className="messages-chat">
          {chatTarget ? (
            <ChatBox
              key={chatTarget.user_id}
              meId={me.id}
              viewer={profile}
              profile={chatTarget}
              onBack={() => setChatTarget(null)}
              onRead={refreshUnread}
              onBlocked={handleBlocked}
            />
          ) : (
            <div className="chat-placeholder">
              <h3>Select a conversation</h3>
              <p>Pick a match or a conversation from the list.</p>
            </div>
          )}
        </div>
      </div>
    );
  } else if (view === "profile") {
    content = <ProfileMain me={me} profile={profile} onProfileUpdated={setProfile} />;
  } else {
    content = (
      <SettingsMain me={me} profile={profile} onProfileUpdated={setProfile}
        onLogout={handleLogout} onUnblocked={handleUnblocked} />
    );
  }

  return (
    <div className={`app-shell ${isMessages ? "is-messages" : ""}`}>
      <aside className="app-sidebar">
        <ProfileMenu
          profile={profile}
          badges={badges}
          activeView={view}
          onNavigate={setView}
          onLogout={handleLogout}
        />
      </aside>

      <main className="app-main">
        {content}
      </main>

      <BottomNav activeView={view} onNavigate={setView} badges={badges} />
    </div>
  );
}

export default MainPage;
