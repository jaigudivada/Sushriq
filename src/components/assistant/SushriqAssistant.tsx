import React, { useState, useRef, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BotAvatar } from 'bot-avatars';
import { useAuth } from '../../context/AuthContext';
import { AssistantMessage, sendAssistantMessage } from '../../lib/aiAssistant';

export const SushriqAssistant: React.FC = () => {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<AssistantMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const { user, role } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [inCall, setInCall] = useState(
    () => typeof document !== 'undefined' && document.body.dataset.inCall === 'true'
  );
  const [modalOpen, setModalOpen] = useState(
    () => typeof document !== 'undefined' && document.body.dataset.modalOpen === 'true'
  );

  useEffect(() => {
    const syncCallState = () => {
      setInCall(document.body.dataset.inCall === 'true');
    };
    const syncModalState = () => {
      setModalOpen(document.body.dataset.modalOpen === 'true');
    };
    window.addEventListener('sushriq-call-state', syncCallState);
    window.addEventListener('sushriq-modal-state', syncModalState);
    return () => {
      window.removeEventListener('sushriq-call-state', syncCallState);
      window.removeEventListener('sushriq-modal-state', syncModalState);
    };
  }, []);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isOpen]);

  // Prevent background page scrolling on mobile when the AI Assistant drawer is open
  useEffect(() => {
    if (!isOpen || typeof window === 'undefined') return;
    const isMobileViewport = window.innerWidth < 640;
    if (!isMobileViewport) return;

    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';

    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
    };
  }, [isOpen]);

  if (inCall || modalOpen || location.pathname.startsWith('/teleconsult')) {
    return null;
  }

  const handleSend = async (customText?: string) => {
    const text = (customText ?? input).trim();
    if (!text || loading) return;

    const userMsg: AssistantMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: text,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    if (!customText) setInput('');
    setLoading(true);

    try {
      const reply = await sendAssistantMessage(nextHistory, text, role);
      setMessages((prev) => [...prev, reply]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          content: 'Unable to process your request right now. Please try again.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleNewChat = () => {
    setMessages([]);
    setInput('');
  };

  const quickPrompts =
    role === 'patient'
      ? [
          'Analyze my medical history and records',
          'Check my active medicines and allergies',
          'How do I compare medicine prices?',
        ]
      : [
          'Explore Sushriq features',
          'How does procedure pricing work?',
          'How do Blood Bank and Ambulance services work?',
        ];

  return (
    <div className="font-sans">
      {!isOpen ? (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label={t('assistant.buttonLabel')}
          className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-50 w-12 h-12 p-0 sm:w-auto sm:h-11 sm:pl-2.5 sm:pr-5 rounded-full bg-[#0A0A0C] hover:bg-[#1E293B] text-white text-[13px] font-medium border border-white/15 cursor-pointer shadow-lg shadow-black/15 inline-flex items-center justify-center sm:gap-2 transition-transform hover:scale-[1.02]"
        >
          <span className="pointer-events-none inline-flex items-center justify-center">
            <BotAvatar type="hexagon" state="working" size={32} shading="plastic" theme="dark" />
          </span>
          <span className="hidden sm:inline">{t('assistant.buttonLabel')}</span>
        </button>
      ) : (
        <div className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-50 w-[calc(100vw-2rem)] sm:w-[380px] h-[72dvh] sm:h-[72vh] max-h-[520px] bg-white border border-[#E5E7EB] rounded-2xl flex flex-col overflow-hidden shadow-xl overscroll-contain">
          <div className="px-4 py-3 border-b border-[#E5E7EB] flex items-center justify-between bg-white touch-none">
            <div className="flex items-center gap-2.5">
              <BotAvatar
                type="hexagon"
                state={loading ? 'working' : 'default'}
                size={36}
                shading="plastic"
                theme="light"
              />
              <div>
                <div className="text-[14px] font-semibold text-[#0A0A0C]">{t('assistant.title')}</div>
                <div className="text-[12px] text-[#64748B]">
                  {t('assistant.subtitle')}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-3">
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={handleNewChat}
                  className="text-[12px] font-medium text-[#1E293B] hover:text-[#0A0A0C] bg-transparent border-0 p-0 cursor-pointer"
                >
                  {t('assistant.newChat')}
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="text-[16px] leading-none font-medium text-[#1E293B] hover:text-[#0A0A0C] bg-transparent border-0 px-1 cursor-pointer"
                aria-label={t('common.close')}
              >
                &times;
              </button>
            </div>
          </div>

          {/* Messages */}
          <div ref={scrollRef} className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y p-4 space-y-3 bg-[#FAFAFA]">
            {messages.length === 0 ? (
              <div className="space-y-3">
                <div className="flex justify-center pt-3 overflow-visible">
                  <BotAvatar type="hexagon" state="working" size={80} shading="plastic" theme="light" />
                </div>
                <p className="text-[13px] text-[#1E293B] leading-relaxed">
                  {user
                    ? `Hello ${user.name}. Ask me to review your medical history, explain records, or navigate Sushriq. This chat clears automatically when you leave.`
                    : 'Ask me how to navigate Sushriq, compare procedure or medicine prices, or check Blood Bank and Ambulance availability. This chat is private and never saved.'}
                </p>
                <div className="space-y-1.5 pt-1">
                  {quickPrompts.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => handleSend(prompt)}
                      className="w-full text-left px-3 py-2 rounded-lg bg-white border border-[#E5E7EB] hover:border-[#FF5C00] text-[12px] text-[#0A0A0C] cursor-pointer transition-colors"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${
                    msg.role === 'user' ? 'items-end' : 'items-start'
                  }`}
                >
                  <div
                    className={`max-w-[85%] px-3 py-2 rounded-lg text-[13px] leading-relaxed whitespace-pre-wrap ${
                      msg.role === 'user'
                        ? 'bg-[#0A0A0C] text-white'
                        : 'bg-white border border-[#E5E7EB] text-[#0A0A0C]'
                    }`}
                  >
                    {msg.content}
                  </div>
                  {msg.suggestedLinks && msg.suggestedLinks.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-1.5">
                      {msg.suggestedLinks.map((link) => (
                        <button
                          key={link.to}
                          type="button"
                          onClick={() => {
                            setIsOpen(false);
                            navigate(link.to);
                          }}
                          className="px-2.5 py-1 rounded-md bg-white border border-[#E5E7EB] hover:border-[#FF5C00] text-[11px] font-medium text-[#FF5C00] cursor-pointer"
                        >
                          Open {link.label} &rarr;
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))
            )}
            {loading && (
              <div className="flex items-center gap-2 text-[12px] text-[#1E293B]">
                <BotAvatar type="hexagon" state="working" size={22} shading="plastic" theme="light" />
                <span>Thinking...</span>
              </div>
            )}
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="p-3 border-t border-[#E5E7EB] bg-white flex items-center gap-2 touch-none"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={t('assistant.placeholder')}
              className="flex-1 h-9 px-3 rounded-lg border border-[#E5E7EB] text-[13px] text-[#0A0A0C] focus:outline-none focus:border-[#FF5C00]"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="h-9 px-3.5 rounded-lg bg-[#FF5C00] hover:bg-[#E04F00] disabled:opacity-50 text-white text-[13px] font-medium cursor-pointer border-0"
            >
              {t('assistant.send')}
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
