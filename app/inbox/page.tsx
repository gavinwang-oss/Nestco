"use client";
import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { fetchPeople, type Person } from "@/lib/people";
import SafetyActions from "@/components/SafetyActions";

// ─── Types ────────────────────────────────────────────────────────────────────

type DbMessage = {
  id: number;
  sender_id: string;
  recipient_id: string | null;
  listing_id: number;
  content: string;
  created_at: string;
  listing?: { id: number; title?: string | null; address: string; type: string; user_id: string } | null;
};

type Notification = {
  id: number;
  type: string;
  listing_id: number;
  request_id: number;
  score: number;
  reason: string;
  read: boolean;
  created_at: string;
  listing?: { title?: string | null; address: string; type: string; price: number };
};

type Conversation = {
  key: string;
  listing_id: number;
  listing_address: string;
  listing_type: string;
  listing_user_id: string;
  other_user_id: string;
  messages: DbMessage[];
};

type Tab = "messages" | "alerts";

// ─── Utils ────────────────────────────────────────────────────────────────────

function formatTimestamp(ts: string): string {
  const date = new Date(ts);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHours / 24);
  if (diffMins < 1) return "just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleString("en-US", { month: "short", day: "numeric" });
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function Inbox() {
  const router = useRouter();
  const { user, loading } = useAuth();

  const [tab, setTab] = useState<Tab>("messages");
  const [allMessages, setAllMessages] = useState<DbMessage[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [people, setPeople] = useState<Record<string, Person>>({}); // userId → first name and school
  const [fetching, setFetching] = useState(true);
  const [selectedConvKey, setSelectedConvKey] = useState<string | null>(null);
  const [mobileShowThread, setMobileShowThread] = useState(false);
  const [replyText, setReplyText] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState(false);
  const [blockedIds, setBlockedIds] = useState<Set<string>>(new Set());
  const bottomRef = useRef<HTMLDivElement>(null);

  // ── Data fetching ──────────────────────────────────────────────────────────

  // Our own messages arrive twice: from the insert and from the live subscription
  const addMessage = useCallback((msg: DbMessage) => {
    setAllMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
  }, []);

  const fetchData = useCallback(async () => {
    if (!user) return;

    const [msgsResult, notifsResult, blocksResult] = await Promise.all([
      supabase
        .from("messages")
        .select("*, listing:listings(id, title, address, type, user_id)")
        .order("created_at", { ascending: true }),
      supabase
        .from("notifications")
        .select("*, listing:listings(title, address, type, price)")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),
      supabase.from("blocks").select("blocked_id"),
    ]);

    if (msgsResult.data) setAllMessages(msgsResult.data as DbMessage[]);
    if (blocksResult.data) setBlockedIds(new Set(blocksResult.data.map((b) => b.blocked_id)));
    if (notifsResult.data) setNotifications(notifsResult.data as Notification[]);

    setFetching(false);
  }, [user]);

  useEffect(() => {
    if (loading) return;
    if (!user) { router.replace("/"); return; }
    fetchData();

    // Messages subscription
    const msgChannel = supabase
      .channel("inbox_messages")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, async (payload) => {
        const raw = payload.new as DbMessage;
        if (raw.sender_id !== user.id && raw.recipient_id !== user.id) return;
        const { data } = await supabase
          .from("messages")
          .select("*, listing:listings(id, title, address, type, user_id)")
          .eq("id", raw.id)
          .single();
        if (data) addMessage(data as DbMessage);
      })
      .subscribe();

    return () => {
      supabase.removeChannel(msgChannel);
    };
  }, [user, loading, router, fetchData, addMessage]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [selectedConvKey, allMessages]);

  // ── Conversation grouping ─────────────────────────────────────────────────

  const conversations: Conversation[] = useMemo(() => {
    if (!user) return [];
    const map = new Map<string, Conversation>();

    for (const msg of allMessages) {
      const otherId = msg.sender_id === user.id ? msg.recipient_id : msg.sender_id;
      if (!otherId || blockedIds.has(otherId)) continue;
      const key = `${msg.listing_id}__${otherId}`;
      const listing = msg.listing as { id: number; title?: string | null; address: string; type: string; user_id: string } | null;

      if (!map.has(key)) {
        map.set(key, {
          key,
          listing_id: msg.listing_id,
          listing_address: listing?.title ?? listing?.address ?? "Listing unavailable",
          listing_type: listing?.type ?? "",
          listing_user_id: listing?.user_id ?? "",
          other_user_id: otherId,
          messages: [],
        });
      }
      map.get(key)!.messages.push(msg);
    }

    return Array.from(map.values()).sort((a, b) => {
      const aLast = a.messages[a.messages.length - 1]?.created_at ?? "";
      const bLast = b.messages[b.messages.length - 1]?.created_at ?? "";
      return bLast.localeCompare(aLast);
    });
  }, [allMessages, user, blockedIds]);

  const selectedConv = conversations.find((c) => c.key === selectedConvKey) ?? null;
  const firstConversationKey = conversations[0]?.key;

  useEffect(() => {
    if (!selectedConvKey && firstConversationKey) {
      setSelectedConvKey(firstConversationKey);
    }
  }, [firstConversationKey, selectedConvKey]);

  const otherIds = [...new Set(conversations.map((c) => c.other_user_id))].sort().join(",");
  useEffect(() => {
    if (otherIds) fetchPeople(otherIds.split(",")).then((found) => setPeople((prev) => ({ ...prev, ...found })));
  }, [otherIds]);

  // ── Reply ─────────────────────────────────────────────────────────────────

  const sendReply = async () => {
    if (!replyText.trim() || !selectedConv || !user || sending) return;
    setSending(true);
    const content = replyText.trim();
    setReplyText("");
    setSendError(false);
    const { data, error } = await supabase
      .from("messages")
      .insert({
        sender_id: user.id,
        recipient_id: selectedConv.other_user_id,
        listing_id: selectedConv.listing_id,
        content,
      })
      .select("*, listing:listings(id, title, address, type, user_id)")
      .single();
    setSending(false);
    if (error || !data) {
      setReplyText(content);
      setSendError(true);
      return;
    }
    addMessage(data as DbMessage);

    // Fire-and-forget email notification to recipient
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session?.access_token) return;
      fetch("/api/notify/message", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          recipient_id: selectedConv.other_user_id,
          listing_id: selectedConv.listing_id,
        }),
      }).catch(() => {});
    });
  };

  // ── Notifications ─────────────────────────────────────────────────────────

  const markAllRead = async () => {
    const unreadIds = notifications.filter((n) => !n.read).map((n) => n.id);
    if (unreadIds.length === 0) return;
    await supabase.from("notifications").update({ read: true }).in("id", unreadIds);
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const unreadAlerts = notifications.filter((n) => !n.read).length;

  // ── Render ────────────────────────────────────────────────────────────────

  const bgStyle = {
  backgroundColor: "#F4F2EC",
};

  if (loading || fetching) {
    return (
      <div className="min-h-screen flex flex-col" style={bgStyle}>
        <Navbar />
        <div className="flex-1 flex items-center justify-center">
          <p className="text-sm text-gray-400">Loading…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col" style={bgStyle}>
      <Navbar />

      <div className="flex-1 flex flex-col max-w-5xl mx-auto w-full px-4 py-6 sm:py-8">
        <div className="mb-4 sm:mb-5">
          <h1 className="text-xl sm:text-2xl font-bold text-gray-950 tracking-tight">Inbox</h1>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 p-1 bg-black/[0.04] rounded-xl mb-5 w-fit">
          <button
            onClick={() => setTab("messages")}
            className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-all cursor-pointer ${
              tab === "messages" ? "bg-white shadow-sm text-gray-900" : "text-gray-500 hover:text-gray-700"
            }`}
          >
            Messages
            {conversations.length > 0 && (
              <span className="ml-1.5 px-1.5 py-0.5 bg-gray-100 text-gray-600 rounded-full text-xs">
                {conversations.length}
              </span>
            )}
          </button>
          <button
            onClick={() => { setTab("alerts"); markAllRead(); }}
            className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-all cursor-pointer flex items-center gap-1.5 ${
              tab === "alerts" ? "bg-white shadow-sm text-gray-900" : "text-gray-500 hover:text-gray-700"
            }`}
          >
            Listing alerts
            {unreadAlerts > 0 && (
              <span className="px-1.5 py-0.5 bg-black text-white rounded-full text-xs">{unreadAlerts}</span>
            )}
          </button>
        </div>

        {/* Messages tab */}
        {tab === "messages" && (
          conversations.length === 0 ? (
            <div className="bg-white rounded-2xl border border-black/[0.06] shadow-sm p-10 text-center">
              <p className="text-gray-400 text-sm">No messages yet.</p>
              <p className="text-gray-300 text-xs mt-1">Send a message to a listing or wait for someone to contact yours.</p>
            </div>
          ) : (
            <div
              className="flex bg-white rounded-2xl border border-black/[0.06] shadow-sm overflow-hidden"
              style={{ height: "calc(100dvh - 220px)", minHeight: "420px" }}
            >
              {/* Left: conversation list — hidden on mobile when thread is open */}
              <div className={`${mobileShowThread ? "hidden sm:flex" : "flex"} w-full sm:w-72 flex-shrink-0 border-r border-black/[0.06] flex-col`}>
                <div className="overflow-y-auto flex-1">
                  {conversations.map((conv) => {
                    const lastMsg = conv.messages[conv.messages.length - 1];
                    const isSelected = conv.key === selectedConvKey;
                    const isMine = lastMsg.sender_id === user?.id;
                    const otherName = people[conv.other_user_id]?.name ?? "A student";

                    return (
                      <button
                        key={conv.key}
                        onClick={() => { setSelectedConvKey(conv.key); setMobileShowThread(true); setSendError(false); }}
                        className={`w-full text-left px-4 py-3.5 border-b border-black/[0.04] transition-colors cursor-pointer ${
                          isSelected ? "bg-gray-50" : "hover:bg-gray-50/70"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-0.5">
                          <span className="text-xs font-semibold text-gray-900 truncate">
                            {otherName}
                          </span>
                          <span className="text-[10px] text-gray-400 flex-shrink-0">
                            {formatTimestamp(lastMsg.created_at)}
                          </span>
                        </div>
                        <p className="text-xs text-gray-700 truncate">{conv.listing_address}</p>
                        <p className="text-xs text-gray-500 truncate">
                          {isMine ? "You: " : ""}{lastMsg.content}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Right: conversation thread */}
              {selectedConv ? (() => {
                const other = people[selectedConv.other_user_id];
                const otherName = other?.name ?? "A student";

                return (
                  <div className={`${mobileShowThread ? "flex" : "hidden sm:flex"} flex-1 flex-col min-w-0`}>
                    {/* Thread header */}
                    <div className="px-3 sm:px-5 py-3 sm:py-3.5 border-b border-black/[0.06] flex items-center justify-between flex-shrink-0 gap-2">
                      {/* Mobile back button */}
                      <button
                        onClick={() => setMobileShowThread(false)}
                        className="sm:hidden w-8 h-8 flex items-center justify-center rounded-lg hover:bg-gray-100 transition-colors cursor-pointer flex-shrink-0"
                      >
                        <svg width="16" height="16" viewBox="0 0 14 14" fill="none">
                          <path d="M9 11L5 7L9 3" stroke="#374151" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/>
                        </svg>
                      </button>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-gray-900 truncate">
                          {otherName}
                          {other?.school && <span className="font-normal text-gray-500">, verified {other.school} student</span>}
                        </p>
                        <p className="text-xs text-gray-500 mt-0.5 truncate">
                          {selectedConv.listing_address}{selectedConv.listing_type && ` · ${selectedConv.listing_type}`}
                        </p>
                        <SafetyActions
                          key={selectedConv.key}
                          userId={selectedConv.other_user_id}
                          name={other?.name ?? null}
                          kind="conversation"
                          targetId={selectedConv.listing_id}
                          onBlocked={() => {
                            setBlockedIds((prev) => new Set(prev).add(selectedConv.other_user_id));
                            setSelectedConvKey(null);
                            setMobileShowThread(false);
                          }}
                        />
                      </div>
                      <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
                        <Link
                          href={`/?listing=${selectedConv.listing_id}`}
                          className="text-xs text-gray-500 hover:text-gray-900 transition-colors whitespace-nowrap"
                        >
                          View listing →
                        </Link>
                      </div>
                    </div>

                    {/* Messages */}
                    <div className="flex-1 overflow-y-auto px-5 py-4 flex flex-col gap-2 min-h-0">
                      {selectedConv.messages.map((msg) => {
                        const isMe = msg.sender_id === user?.id;
                        return (
                          <div key={msg.id} className={`flex ${isMe ? "justify-end" : "justify-start"}`}>
                            <div
                              className={`max-w-[72%] px-3.5 py-2.5 rounded-2xl text-sm leading-relaxed ${
                                isMe
                                  ? "bg-black text-white rounded-br-sm"
                                  : "bg-gray-100 text-gray-800 rounded-bl-sm"
                              }`}
                            >
                              <p>{msg.content}</p>
                              <p className={`text-[10px] mt-1 ${isMe ? "text-white/40" : "text-gray-400"}`}>
                                {isMe ? "You" : otherName} · {formatTimestamp(msg.created_at)}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                      <div ref={bottomRef} />
                    </div>

                    {/* Reply box */}
                    {sendError && <p role="alert" className="px-5 pb-2 text-xs text-red-500">Your message couldn&apos;t be sent.</p>}
                    <div className="px-4 py-3 border-t border-black/[0.06] flex gap-2 flex-shrink-0">
                      <input
                        type="text"
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendReply(); } }}
                        placeholder="Message…"
                        className="flex-1 px-4 py-2 bg-gray-50 border border-black/[0.08] rounded-full text-sm outline-none focus:border-black/20 transition-colors"
                      />
                      <button
                        onClick={sendReply}
                        disabled={!replyText.trim() || sending}
                        className="px-4 py-2 bg-black text-white text-sm font-medium rounded-full hover:bg-gray-800 disabled:opacity-40 transition-colors cursor-pointer disabled:cursor-not-allowed"
                      >
                        Send
                      </button>
                    </div>
                  </div>
                );
              })() : (
                <div className="flex-1 flex items-center justify-center">
                  <p className="text-sm text-gray-400">Select a conversation</p>
                </div>
              )}
            </div>
          )
        )}

        {/* Alerts tab */}
        {tab === "alerts" && (
          notifications.length === 0 ? (
            <div className="bg-white rounded-2xl border border-black/[0.06] shadow-sm p-10 text-center">
              <p className="text-gray-400 text-sm">No alerts yet.</p>
              <p className="text-gray-300 text-xs mt-1">Post a request and we&apos;ll notify you here when a matching listing is added.</p>
              <Link href="/requests" className="inline-block mt-4 px-4 py-2 bg-black text-white text-sm font-medium rounded-full hover:bg-gray-800 transition-colors">
                Post a request →
              </Link>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {notifications.map((notif) => {
                const isRequestMatch = notif.type === "request_match";
                return (
                  <Link
                    key={notif.id}
                    href={isRequestMatch ? "/requests" : `/?listing=${notif.listing_id}`}
                    className={`block bg-white rounded-2xl border shadow-sm p-5 hover:shadow-md transition-all ${notif.read ? "border-black/[0.06]" : "border-black/[0.12]"}`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          {!notif.read && <span className="w-2 h-2 rounded-full bg-black flex-shrink-0" />}
                          <span className="text-xs text-gray-400 uppercase tracking-wide font-medium">
                            {isRequestMatch ? "Student looking for a place like yours" : "New match for your request"}
                          </span>
                        </div>
                        <p className="text-base font-semibold text-gray-900 truncate">
                          {notif.listing?.title ?? notif.listing?.address ?? "Listing unavailable"}
                        </p>
                        {notif.listing && (
                          <p className="text-sm text-gray-500 mt-0.5 capitalize">
                            {notif.listing.type} · ${notif.listing.price?.toLocaleString()}/mo
                          </p>
                        )}
                        {notif.reason && <p className="text-sm text-gray-500 mt-2 leading-relaxed">{notif.reason}</p>}
                      </div>
                      <div className="flex flex-col items-end gap-1 flex-shrink-0">
                        <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${notif.score >= 80 ? "bg-green-100 text-green-700" : notif.score >= 65 ? "bg-amber-100 text-amber-700" : "bg-gray-100 text-gray-600"}`}>
                          {notif.score}% match
                        </span>
                        <span className="text-xs text-gray-400">{formatTimestamp(notif.created_at)}</span>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )
        )}
      </div>
    </div>
  );
}
