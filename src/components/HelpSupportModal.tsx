import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Headphones,
  MessageCircle,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  auth,
  formatDateTime,
  markSupportChatReadByUserFirestore,
  sendUserSupportMessageFirestore,
  subscribeSupportMessages,
  subscribeUserSupportChat,
} from '../lib/api';
import type { SupportChatMessage, SupportChatThread, UserProfile } from '../types';

const HELP_TOPICS = [
  'Deposit Issue',
  'Withdrawal Issue',
  'Game Issue',
  'Account / KYC',
  'General Help',
] as const;

const QUICK_STARTERS = [
  'My deposit UTR is submitted, please verify and credit my wallet.',
  'Please check my withdrawal request status.',
  'I have a question about a game round.',
  'I need help with my account details.',
];

export const HelpSupportModal: React.FC<{
  user: UserProfile;
  onClose: () => void;
}> = ({ user, onClose }) => {
  const chatUid = auth.currentUser?.uid || user.uid || user.id;
  const [thread, setThread] = useState<SupportChatThread | null>(null);
  const [messages, setMessages] = useState<SupportChatMessage[]>([]);
  const [topic, setTopic] = useState<string>('General Help');
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!chatUid) return;
    const unsubThread = subscribeUserSupportChat(chatUid, (nextThread) => {
      setThread(nextThread);
      if (nextThread?.topic) {
        setTopic((prev) => (prev === 'General Help' ? nextThread.topic : prev));
      }
      if (nextThread && nextThread.unreadByUser > 0) {
        void markSupportChatReadByUserFirestore();
      }
    });
    const unsubMsgs = subscribeSupportMessages(chatUid, (nextMsgs) => {
      setMessages(nextMsgs);
    });
    void markSupportChatReadByUserFirestore();
    return () => {
      unsubThread();
      unsubMsgs();
    };
  }, [chatUid]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleSend = async (customText?: string) => {
    const body = (customText ?? input).trim();
    if (!body || sending) return;
    setError('');
    setSending(true);
    try {
      await sendUserSupportMessageFirestore(body, topic);
      if (customText === undefined) {
        setInput('');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send message right now.');
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void handleSend();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm sm:p-4">
      <div className="w-full sm:max-w-lg h-[92vh] sm:h-[85vh] rounded-t-3xl sm:rounded-3xl bg-[#0D1B38] border border-blue-800/70 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 bg-gradient-to-r from-[#13295A] to-[#0D1B38] border-b border-blue-900/60 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-sky-500 to-blue-600 flex items-center justify-center text-white shadow-lg shadow-blue-600/30 shrink-0">
              <Headphones className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-extrabold text-white truncate">
                Help &amp; Live Support
              </h2>
              <p className="text-[11px] text-emerald-300 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span>Direct Admin Support Chat</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close help support chat"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Topic Selector */}
        <div className="px-4 py-2.5 bg-[#09152E] border-b border-blue-900/50 shrink-0">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
            {HELP_TOPICS.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setTopic(item)}
                className={`px-3 py-1.5 rounded-xl text-[11px] font-semibold whitespace-nowrap transition-colors shrink-0 ${
                  topic === item
                    ? 'bg-blue-600 text-white shadow-sm shadow-blue-600/30'
                    : 'bg-[#12244A] text-slate-300 hover:text-white border border-blue-900/50'
                }`}
              >
                {item}
              </button>
            ))}
          </div>
        </div>

        {/* Status Bar if resolved */}
        {thread?.status === 'resolved' && (
          <div className="px-4 py-2 bg-emerald-500/12 border-b border-emerald-500/30 flex items-center justify-between gap-2 text-xs text-emerald-200 shrink-0">
            <span className="flex items-center gap-1.5 font-medium">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              Admin marked your previous ticket as resolved. Send a message anytime to reopen.
            </span>
          </div>
        )}

        {/* Messages Feed */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#071126]/60">
          {/* Welcome Intro Bubble */}
          <div className="rounded-2xl bg-[#112248] border border-blue-800/50 p-3.5 text-xs text-slate-200 space-y-1.5">
            <p className="font-bold text-sky-300 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-sky-400" />
              Welcome to Support, {user.name.split(' ')[0]}!
            </p>
            <p className="text-slate-300 leading-relaxed">
              Ask any question or share your deposit, withdrawal, or game issue here. Your message goes directly to the Admin panel and replies appear here in real time.
            </p>
          </div>

          {messages.length === 0 && (
            <div className="space-y-2 pt-1">
              <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider px-1">
                Quick Questions
              </p>
              <div className="grid grid-cols-1 gap-2">
                {QUICK_STARTERS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={sending}
                    onClick={() => void handleSend(q)}
                    className="text-left rounded-2xl bg-[#0E1E40] hover:bg-[#152B5C] border border-blue-800/50 px-3.5 py-2.5 text-xs text-blue-100 transition-colors flex items-center justify-between gap-2"
                  >
                    <span>{q}</span>
                    <MessageCircle className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((msg) => {
            const isUser = msg.senderRole === 'user';
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[84%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed shadow-sm ${
                    isUser
                      ? 'bg-blue-600 text-white rounded-br-sm'
                      : 'bg-[#142957] border border-sky-400/35 text-slate-100 rounded-bl-sm'
                  }`}
                >
                  {!isUser && (
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-sky-300 mb-1">
                      Admin Support · {msg.senderName}
                    </p>
                  )}
                  <p className="whitespace-pre-wrap break-words text-[13px]">{msg.text}</p>
                </div>
                <span className="text-[10px] text-slate-400 mt-1 px-1 font-mono-num">
                  {formatDateTime(msg.createdAt)}
                </span>
              </div>
            );
          })}
          <div ref={endRef} />
        </div>

        {/* Error Banner */}
        {error && (
          <div className="px-4 py-2 bg-rose-500/15 border-t border-rose-500/40 text-xs text-rose-200 shrink-0">
            {error}
          </div>
        )}

        {/* Composer */}
        <form
          onSubmit={handleSubmit}
          className="p-3.5 bg-[#0A1630] border-t border-blue-900/60 flex items-end gap-2 shrink-0 pb-safe"
        >
          <textarea
            rows={1}
            maxLength={1200}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void handleSend();
              }
            }}
            placeholder={`Describe your ${topic.toLowerCase()}...`}
            className="flex-1 min-h-[44px] max-h-28 px-3.5 py-2.5 rounded-2xl bg-[#071126] border border-blue-800/70 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-sky-400 resize-none"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            aria-label="Send support message"
            className="min-h-[44px] px-4 rounded-2xl bg-gradient-to-r from-blue-600 to-sky-500 hover:brightness-110 disabled:opacity-45 text-white font-bold text-xs flex items-center justify-center gap-1.5 shrink-0 shadow-lg shadow-blue-600/25 transition"
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">{sending ? 'Sending...' : 'Send'}</span>
          </button>
        </form>
      </div>
    </div>
  );
};
