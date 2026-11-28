import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Headphones,
  MessageSquare,
  Plus,
  RotateCcw,
  Search,
  Send,
  User,
  X,
} from 'lucide-react';
import {
  adminMarkSupportChatReadFirestore,
  adminReplySupportChatFirestore,
  adminUpdateSupportChatStatusFirestore,
  formatDateTime,
  subscribeSupportMessages,
} from '../lib/api';
import type { SupportChatMessage, SupportChatThread, UserProfile } from '../types';

const ADMIN_QUICK_REPLIES = [
  'Hello! How can we help you today?',
  'Please share your 12-digit UTR number so we can verify your deposit immediately.',
  'Your withdrawal request is being processed and will be credited shortly.',
  'Your issue has been resolved. Please check your wallet and let us know if you need anything else.',
];

export const AdminSupportChatSection: React.FC<{
  threads: SupportChatThread[];
  users?: UserProfile[];
  onFlashMessage: (msg: string) => void;
  onFlashError: (msg: string) => void;
}> = ({ threads, users = [], onFlashMessage, onFlashError }) => {
  const [selectedChatId, setSelectedChatId] = useState<string | null>(null);
  const [messages, setMessages] = useState<SupportChatMessage[]>([]);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'unread' | 'open' | 'resolved'>('all');
  const [showUserPicker, setShowUserPicker] = useState(false);
  const [userPickerSearch, setUserPickerSearch] = useState('');
  const [replyText, setReplyText] = useState('');
  const [sending, setSending] = useState(false);
  const [togglingStatus, setTogglingStatus] = useState(false);
  const endRef = useRef<HTMLDivElement | null>(null);

  const selectedThread = useMemo(
    () => threads.find((t) => t.id === selectedChatId) || null,
    [threads, selectedChatId]
  );

  // Allow messaging any registered user even before their first message
  const selectedUserFallback = useMemo(() => {
    if (selectedThread || !selectedChatId) return null;
    return users.find((u) => (u.uid || u.id) === selectedChatId) || null;
  }, [selectedThread, selectedChatId, users]);

  const activeRecipient = selectedThread
    ? {
        id: selectedThread.id,
        name: selectedThread.userName,
        mobile: selectedThread.userMobile,
        email: selectedThread.userEmail,
        topic: selectedThread.topic,
        status: selectedThread.status,
      }
    : selectedUserFallback
    ? {
        id: selectedUserFallback.uid || selectedUserFallback.id,
        name: selectedUserFallback.name,
        mobile: selectedUserFallback.mobile,
        email: selectedUserFallback.email,
        topic: 'Direct Admin Message',
        status: 'open' as const,
      }
    : null;

  // Auto-select first thread on desktop when threads load
  useEffect(() => {
    if (!selectedChatId && threads.length > 0 && typeof window !== 'undefined' && window.innerWidth >= 1024) {
      setSelectedChatId(threads[0].id);
    }
  }, [selectedChatId, threads]);

  // Subscribe to selected user's live messages and mark read by admin
  useEffect(() => {
    if (!selectedChatId) {
      setMessages([]);
      return;
    }
    const unsub = subscribeSupportMessages(selectedChatId, (nextMsgs) => {
      setMessages(nextMsgs);
    });
    void adminMarkSupportChatReadFirestore(selectedChatId);
    return () => unsub();
  }, [selectedChatId]);

  useEffect(() => {
    if (selectedThread && selectedThread.unreadByAdmin > 0) {
      void adminMarkSupportChatReadFirestore(selectedThread.id);
    }
  }, [selectedThread]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, selectedChatId]);

  const filteredThreads = useMemo(() => {
    const q = search.trim().toLowerCase();
    return threads.filter((t) => {
      if (filter === 'unread' && t.unreadByAdmin <= 0) return false;
      if (filter === 'open' && t.status !== 'open') return false;
      if (filter === 'resolved' && t.status !== 'resolved') return false;
      if (q) {
        return (
          t.userName.toLowerCase().includes(q) ||
          t.userMobile.toLowerCase().includes(q) ||
          t.userEmail.toLowerCase().includes(q) ||
          t.topic.toLowerCase().includes(q) ||
          t.lastMessage.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [threads, search, filter]);

  const filteredPickerUsers = useMemo(() => {
    const q = userPickerSearch.trim().toLowerCase();
    return users
      .filter((u) => u.role !== 'admin')
      .filter((u) => {
        if (!q) return true;
        return (
          u.name.toLowerCase().includes(q) ||
          u.mobile.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q)
        );
      })
      .slice(0, 30);
  }, [users, userPickerSearch]);

  const unreadThreadsCount = useMemo(
    () => threads.filter((t) => t.unreadByAdmin > 0).length,
    [threads]
  );
  const openThreadsCount = useMemo(
    () => threads.filter((t) => t.status === 'open').length,
    [threads]
  );

  const handleSendReply = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!selectedChatId || !replyText.trim() || sending) return;
    setSending(true);
    try {
      await adminReplySupportChatFirestore(selectedChatId, replyText.trim());
      setReplyText('');
    } catch (err) {
      onFlashError(err instanceof Error ? err.message : 'Failed to send reply.');
    } finally {
      setSending(false);
    }
  };

  const handleToggleStatus = async () => {
    if (!selectedThread || togglingStatus) return;
    setTogglingStatus(true);
    try {
      const nextStatus = selectedThread.status === 'resolved' ? 'open' : 'resolved';
      await adminUpdateSupportChatStatusFirestore(selectedThread.id, nextStatus);
      onFlashMessage(
        nextStatus === 'resolved'
          ? `Marked ${selectedThread.userName}'s support chat as Resolved.`
          : `Reopened ${selectedThread.userName}'s support chat.`
      );
    } catch (err) {
      onFlashError(err instanceof Error ? err.message : 'Failed to update chat status.');
    } finally {
      setTogglingStatus(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Top Summary Banner */}
      <div className="rounded-2xl bg-[#0D1B38] border border-blue-800/60 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-sky-500/20 border border-sky-400/35 text-sky-300 flex items-center justify-center shrink-0">
            <Headphones className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-white">
              Live User Help &amp; Support Inbox
            </h2>
            <p className="text-xs text-slate-400">
              Read user issues in real time and reply directly — users see replies instantly in their Help chat.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 font-mono-num text-xs">
          <span className="px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-400/40 text-amber-300 font-bold">
            {unreadThreadsCount} Unread
          </span>
          <span className="px-3 py-1.5 rounded-xl bg-sky-500/15 border border-sky-400/40 text-sky-300 font-bold">
            {openThreadsCount} Open
          </span>
          <button
            type="button"
            onClick={() => setShowUserPicker((prev) => !prev)}
            className="min-h-[34px] px-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-sans font-bold text-xs inline-flex items-center gap-1.5 transition-colors"
          >
            {showUserPicker ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            <span>{showUserPicker ? 'Close Picker' : 'Message User'}</span>
          </button>
        </div>
      </div>

      {/* Optional User Picker so Admin can proactively message any user */}
      {showUserPicker && (
        <div className="rounded-2xl bg-[#0D1B38] border border-sky-400/40 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-bold text-sky-300 uppercase tracking-wide">
              Start or Open Chat with Any Registered User
            </p>
            <input
              type="text"
              value={userPickerSearch}
              onChange={(e) => setUserPickerSearch(e.target.value)}
              placeholder="Search user..."
              className="min-h-[34px] px-3 rounded-lg bg-[#071126] border border-blue-800/70 text-xs text-white focus:outline-none focus:border-sky-400 w-52"
            />
          </div>
          {filteredPickerUsers.length === 0 ? (
            <p className="text-xs text-slate-400">No users found.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-48 overflow-y-auto">
              {filteredPickerUsers.map((u) => {
                const targetUid = u.uid || u.id;
                return (
                  <button
                    key={targetUid}
                    type="button"
                    onClick={() => {
                      setSelectedChatId(targetUid);
                      setShowUserPicker(false);
                    }}
                    className="text-left rounded-xl bg-[#071126] hover:bg-[#13264F] border border-blue-900/60 px-3 py-2 transition-colors"
                  >
                    <p className="text-xs font-bold text-white truncate">{u.name}</p>
                    <p className="text-[11px] text-slate-400 font-mono-num truncate">
                      {u.mobile ? `+91 ${u.mobile}` : u.email}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Split Pane Chat Inbox */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-[560px]">
        {/* Left: Conversation Threads List */}
        <div
          className={`lg:col-span-5 rounded-2xl bg-[#0D1B38] border border-blue-900/60 flex flex-col overflow-hidden ${
            selectedChatId ? 'hidden lg:flex' : 'flex'
          }`}
        >
          <div className="p-3 border-b border-blue-900/50 space-y-2.5 bg-[#0A1630]">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search user name, mobile, topic..."
                className="w-full min-h-[40px] pl-9 pr-3 rounded-xl bg-[#071126] border border-blue-800/70 text-xs text-white focus:outline-none focus:border-sky-400"
              />
            </div>
            <div className="flex items-center gap-1.5">
              {([
                ['all', 'All'],
                ['unread', 'Unread'],
                ['open', 'Open'],
                ['resolved', 'Resolved'],
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilter(key)}
                  className={`flex-1 min-h-[32px] rounded-lg text-[11px] font-bold transition-colors ${
                    filter === key
                      ? 'bg-blue-600 text-white'
                      : 'bg-[#071126] text-slate-400 hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-blue-900/40 max-h-[520px]">
            {filteredThreads.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <MessageSquare className="w-8 h-8 text-slate-600 mx-auto" />
                <p className="text-sm font-semibold text-slate-300">No support chats yet</p>
                <p className="text-xs text-slate-400">
                  When any user sends a message from the Help section, it will appear here immediately — or click &ldquo;Message User&rdquo; above to start one.
                </p>
              </div>
            ) : (
              filteredThreads.map((t) => {
                const active = t.id === selectedChatId;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelectedChatId(t.id)}
                    className={`w-full text-left p-3.5 transition-colors space-y-1.5 ${
                      active
                        ? 'bg-blue-600/20 border-l-4 border-l-sky-400'
                        : t.unreadByAdmin > 0
                        ? 'bg-amber-500/8 hover:bg-[#13264F]'
                        : 'hover:bg-[#13264F]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-white truncate flex items-center gap-1.5">
                          <span className="truncate">{t.userName}</span>
                          {t.unreadByAdmin > 0 && (
                            <span className="min-w-[20px] h-[20px] px-1.5 rounded-full bg-amber-400 text-[#071126] font-mono-num text-[10px] font-extrabold inline-flex items-center justify-center shrink-0">
                              {t.unreadByAdmin}
                            </span>
                          )}
                        </p>
                        <p className="text-[11px] text-slate-400 font-mono-num truncate">
                          {t.userMobile ? `+91 ${t.userMobile}` : t.userEmail || t.userId}
                        </p>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase shrink-0 ${
                          t.status === 'resolved'
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : 'bg-sky-500/15 text-sky-300'
                        }`}
                      >
                        {t.status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-200 line-clamp-2">
                      {t.lastSenderRole === 'admin' ? (
                        <span className="text-sky-300 font-semibold">Admin: </span>
                      ) : null}
                      {t.lastMessage}
                    </p>
                    <div className="flex items-center justify-between gap-2 text-[10px] text-slate-400">
                      <span className="px-2 py-0.5 rounded bg-[#071126] text-blue-200 font-medium">
                        {t.topic}
                      </span>
                      <span className="font-mono-num flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {formatDateTime(t.lastMessageAt)}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right: Active Conversation & Reply Box */}
        <div
          className={`lg:col-span-7 rounded-2xl bg-[#0D1B38] border border-blue-900/60 flex flex-col overflow-hidden ${
            selectedChatId ? 'flex' : 'hidden lg:flex'
          }`}
        >
          {!activeRecipient ? (
            <div className="flex-1 flex flex-col items-center justify-center p-10 text-center space-y-2">
              <Headphones className="w-10 h-10 text-slate-600" />
              <p className="text-sm font-bold text-slate-300">Select a user conversation</p>
              <p className="text-xs text-slate-400 max-w-xs">
                Click any user chat on the left to inspect their messages and send a live reply, or click &ldquo;Message User&rdquo; above.
              </p>
            </div>
          ) : (
            <>
              {/* Thread Header */}
              <div className="px-4 py-3 bg-[#0A1630] border-b border-blue-900/50 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => setSelectedChatId(null)}
                    className="lg:hidden min-h-[36px] min-w-[36px] rounded-xl bg-[#13264F] text-slate-200 flex items-center justify-center shrink-0"
                    aria-label="Back to chat list"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <div className="w-9 h-9 rounded-xl bg-blue-600/25 border border-blue-400/30 text-blue-200 flex items-center justify-center shrink-0">
                    <User className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-extrabold text-white truncate">
                      {activeRecipient.name}{' '}
                      <span className="text-[11px] font-medium text-sky-300 ml-1">
                        · {activeRecipient.topic}
                      </span>
                    </p>
                    <p className="text-[11px] text-slate-400 font-mono-num truncate">
                      {activeRecipient.mobile ? `+91 ${activeRecipient.mobile} · ` : ''}
                      {activeRecipient.email || activeRecipient.id}
                    </p>
                  </div>
                </div>

                {selectedThread && (
                  <button
                    type="button"
                    disabled={togglingStatus}
                    onClick={() => void handleToggleStatus()}
                    className={`min-h-[36px] px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                      selectedThread.status === 'resolved'
                        ? 'bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-400/40'
                        : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                    }`}
                  >
                    {selectedThread.status === 'resolved' ? (
                      <>
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Reopen</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Mark Resolved</span>
                      </>
                    )}
                  </button>
                )}
              </div>

              {/* Messages Stream */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#071126]/70 max-h-[380px]">
                {messages.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-8">
                    No messages yet. Type a reply below to start chatting with {activeRecipient.name}.
                  </p>
                ) : (
                  messages.map((m) => {
                    const isAdmin = m.senderRole === 'admin';
                    return (
                      <div
                        key={m.id}
                        className={`flex flex-col ${isAdmin ? 'items-end' : 'items-start'}`}
                      >
                        <div
                          className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 text-sm shadow-sm ${
                            isAdmin
                              ? 'bg-gradient-to-r from-blue-600 to-sky-600 text-white rounded-br-sm'
                              : 'bg-[#13264F] border border-blue-800/60 text-slate-100 rounded-bl-sm'
                          }`}
                        >
                          <p
                            className={`text-[10px] font-bold uppercase tracking-wider mb-1 ${
                              isAdmin ? 'text-sky-100' : 'text-amber-300'
                            }`}
                          >
                            {isAdmin ? `Admin (${m.senderName})` : m.senderName}
                          </p>
                          <p className="whitespace-pre-wrap break-words text-[13px] leading-relaxed">
                            {m.text}
                          </p>
                        </div>
                        <span className="text-[10px] text-slate-400 mt-1 px-1 font-mono-num">
                          {formatDateTime(m.createdAt)}
                        </span>
                      </div>
                    );
                  })
                )}
                <div ref={endRef} />
              </div>

              {/* Quick Replies */}
              <div className="px-3.5 pt-2.5 pb-1 bg-[#0A1630] border-t border-blue-900/50">
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                  {ADMIN_QUICK_REPLIES.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setReplyText(preset)}
                      className="px-2.5 py-1 rounded-lg bg-[#13264F] hover:bg-[#1B356B] border border-blue-800/60 text-[11px] text-blue-100 whitespace-nowrap shrink-0 transition-colors"
                    >
                      {preset.length > 48 ? `${preset.slice(0, 48)}…` : preset}
                    </button>
                  ))}
                </div>
              </div>

              {/* Admin Reply Composer */}
              <form
                onSubmit={(e) => void handleSendReply(e)}
                className="p-3.5 bg-[#0A1630] flex items-end gap-2"
              >
                <textarea
                  rows={2}
                  maxLength={1000}
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      void handleSendReply();
                    }
                  }}
                  placeholder={`Reply to ${activeRecipient.name}...`}
                  className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#071126] border border-blue-800/70 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-sky-400 resize-none"
                />
                <button
                  type="submit"
                  disabled={sending || !replyText.trim()}
                  className="min-h-[46px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-white font-bold text-xs inline-flex items-center gap-1.5 shrink-0 transition-colors"
                >
                  <Send className="w-4 h-4" />
                  <span>{sending ? 'Sending...' : 'Reply'}</span>
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
