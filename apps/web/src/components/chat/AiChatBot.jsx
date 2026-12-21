import { useState, useRef, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext';
import { useLocale } from '../../context/LocaleStore';
import { Sparkle, X, PaperPlaneRight, Robot, User, CornersOut, CornersIn, Briefcase, MagnifyingGlass, Microphone, Star, LinkedinLogo, Notepad, Target, BookOpen, ChatCircle } from '@phosphor-icons/react';
import { useChat } from '../../hooks/useChat';
import { shouldShowCandidateChat } from '../../routes/decisions';
import ReactMarkdown from 'react-markdown';
import WellbeingProactivePrompt from '../../features/wellbeing/WellbeingProactivePrompt';

const TIP_STYLES_BY_ROUTE = {
  '/cv-optimizer': [
    { Icon: Star, bg: 'bg-amber-50', text: 'text-amber-500' },
    { Icon: MagnifyingGlass, bg: 'bg-blue-50', text: 'text-blue-500' },
    { Icon: Notepad, bg: 'bg-green-50', text: 'text-green-500' },
  ],
  '/cv-vs-job': [
    { Icon: Target, bg: 'bg-purple-50', text: 'text-purple-500' },
    { Icon: MagnifyingGlass, bg: 'bg-blue-50', text: 'text-blue-500' },
    { Icon: Star, bg: 'bg-amber-50', text: 'text-amber-500' },
  ],
  '/entrevista': [
    { Icon: Star, bg: 'bg-amber-50', text: 'text-amber-500' },
    { Icon: Microphone, bg: 'bg-blue-50', text: 'text-blue-500' },
    { Icon: Robot, bg: 'bg-green-50', text: 'text-green-500' },
  ],
  '/linkedin-pro': [
    { Icon: LinkedinLogo, bg: 'bg-blue-50', text: 'text-blue-600' },
    { Icon: Briefcase, bg: 'bg-purple-50', text: 'text-purple-500' },
    { Icon: Notepad, bg: 'bg-green-50', text: 'text-green-500' },
  ],
  '/pipeline': [
    { Icon: Briefcase, bg: 'bg-blue-50', text: 'text-blue-500' },
    { Icon: Star, bg: 'bg-amber-50', text: 'text-amber-500' },
    { Icon: Sparkle, bg: 'bg-green-50', text: 'text-green-500' },
  ],
  '/proyecto-laboral': [
    { Icon: Target, bg: 'bg-teal-50', text: 'text-teal-500' },
    { Icon: Briefcase, bg: 'bg-blue-50', text: 'text-blue-500' },
    { Icon: Star, bg: 'bg-amber-50', text: 'text-amber-500' },
  ],
};

const TIP_STYLES_DEFAULT = [
  { Icon: Robot, bg: 'bg-blue-50', text: 'text-blue-500' },
  { Icon: Sparkle, bg: 'bg-green-50', text: 'text-green-500' },
  { Icon: Sparkle, bg: 'bg-amber-50', text: 'text-amber-500' },
];

export default function AiChatBot() {
  const { t } = useTranslation('modules');
  const { locale } = useLocale();
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [mode, setMode] = useState('general');
  const { messages, inputVal, setInputVal, loading, sendMessage, resetConversation, mensajesUsuario, maxMensajes, limitAlcanzado } = useChat({ mode });
  const messagesEndRef = useRef(null);

  const switchMode = (next) => {
    if (next === mode) return;
    setMode(next);
    resetConversation();
  };

  // Inicia colapsado para no tapar tarjetas de progreso ni badges en desktop/móvil;
  // el usuario abre el asistente explícitamente desde el FAB.

  // Auto-scroll to bottom of chat
  useEffect(() => {
    if (isOpen && messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen]);

  // Escuchar apertura directa desde Competencias 2.0 / Dashboard (sparring con Mentor IA)
  useEffect(() => {
    const onOpenMentor = (e) => {
      setMode('general');
      setIsOpen(true);
      if (e?.detail?.prompt) {
        setInputVal(String(e.detail.prompt));
      }
    };
    window.addEventListener('elvia:open-mentor', onOpenMentor);
    return () => window.removeEventListener('elvia:open-mentor', onOpenMentor);
  }, [setInputVal]);

  // No renderizar si no hay usuario autenticado (después de todos los hooks)
  if (!user) return null;

  // No renderizar en activación, login, landings B2B ni consolas administrativas
  if (!shouldShowCandidateChat(location.pathname)) return null;

  const greetingContent = mode === 'manual'
    ? t('chat.greetingManual', { lng: locale })
    : (location.pathname === '/dashboard'
      ? t('chat.greetingDashboard', { lng: locale })
      : t('chat.greetingGeneral', { lng: locale }));

  const routeTipsRaw = t('chat.tipsByRoute', { returnObjects: true, lng: locale });
  const defaultTipsRaw = t('chat.tipsDefault', { returnObjects: true, lng: locale });
  const routeStyles = TIP_STYLES_BY_ROUTE[location.pathname];
  const activeTips = (routeStyles && Array.isArray(routeTipsRaw?.[location.pathname]))
    ? routeTipsRaw[location.pathname].map((tip, idx) => ({ ...tip, ...(routeStyles[idx] || TIP_STYLES_DEFAULT[idx]) }))
    : (Array.isArray(defaultTipsRaw) ? defaultTipsRaw.map((tip, idx) => ({ ...tip, ...TIP_STYLES_DEFAULT[idx] })) : []);

  return (
    <>
      <WellbeingProactivePrompt
        chatOpen={isOpen}
        onOpenChat={(prompt) => {
          setMode('general');
          setIsOpen(true);
          if (prompt) setInputVal(String(prompt));
        }}
      />

      {/* Botón Flotante FAB */}
      <button
        onClick={() => setIsOpen(true)}
        className={`fixed bottom-6 right-6 z-40 w-16 h-16 rounded-full bg-[#0A3D2A] text-white shadow-float hover:scale-105 transition-all duration-300 flex items-center justify-center overflow-hidden border-2 border-[#0A3D2A] ${isOpen ? 'opacity-0 pointer-events-none scale-75' : 'opacity-100 scale-100 delay-100'}`}
        aria-label={t('chat.fabAria', { lng: locale })}
      >
        <img src="/Avatar-Elvia-HD.webp" alt="ELVIA" className="w-full h-full object-cover rounded-full" />
        <span className="absolute top-0 right-0 w-3 h-3 bg-[#E8541A] rounded-full border-2 border-surface animate-pulse"></span>
      </button>

      {/* Ventana de Chat (Glassmorphism Modal) */}
      <div 
        className={`fixed z-50 transition-all duration-300 flex flex-col overflow-hidden bg-surface-container-lowest/95 backdrop-blur-xl border border-outline-variant/30 shadow-floatLg
          ${isOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none origin-bottom-right scale-50'}
          ${isExpanded 
             ? 'inset-0 w-full h-[100dvh] sm:inset-4 sm:w-[calc(100vw-2rem)] sm:h-[calc(100dvh-2rem)] rounded-none sm:rounded-3xl' 
             : 'bottom-6 right-6 sm:bottom-8 sm:right-8 w-[calc(100vw-2rem)] sm:w-[360px] h-[520px] max-h-[85vh] rounded-3xl origin-bottom-right scale-100'
          }`}
      >
        {/* Header del Chat */}
        <div className="h-16 px-5 bg-gradient-to-r from-[#0A3D2A] to-primary flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-[#0A3D2A] overflow-hidden flex items-center justify-center shrink-0 border border-white/20">
              <img src="/Avatar-Elvia-HD.webp" alt="ELVIA" className="w-full h-full object-cover rounded-full" />
            </div>
            <div>
              <h3 className="text-white text-sm font-bold tracking-tight">ELVIA</h3>
              <p className="text-white/70 text-[10px] uppercase tracking-widest font-bold">{t('chat.subtitle', { lng: locale })}</p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={() => switchMode(mode === 'manual' ? 'general' : 'manual')}
              className="px-2 py-1 rounded-full bg-white/15 hover:bg-white/25 text-white text-[10px] font-semibold flex items-center gap-1 transition-colors"
              title={mode === 'manual' ? t('chat.switchToGeneralTitle', { lng: locale }) : t('chat.switchToManualTitle', { lng: locale })}
            >
              {mode === 'manual' ? <ChatCircle size={12} weight="bold" /> : <BookOpen size={12} weight="bold" />}
              {mode === 'manual' ? t('chat.modeGeneral', { lng: locale }) : t('chat.modeManual', { lng: locale })}
            </button>
            <button
              onClick={() => setIsExpanded(!isExpanded)}
              className="w-8 h-8 rounded-full hover:bg-white/20 text-white flex items-center justify-center transition-colors"
              title={isExpanded ? t('chat.minimize', { lng: locale }) : t('chat.expand', { lng: locale })}
            >
              {isExpanded ? <CornersIn size={16} weight="bold" /> : <CornersOut size={16} weight="bold" />}
            </button>
            <button
              onClick={() => { setIsOpen(false); setIsExpanded(false); }}
              className="w-8 h-8 rounded-full hover:bg-white/20 text-white flex items-center justify-center transition-colors"
              title={t('chat.close', { lng: locale })}
            >
              <X size={16} weight="bold" />
            </button>
          </div>
        </div>

        {/* Área de mensajes */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-surface/50 relative scrollbar-thin scrollbar-thumb-outline-variant/50">
          {messages.map((msg, i) => (
            <div key={i} className={`flex gap-3 ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
              <div className={`w-8 h-8 rounded-full flex items-center justify-center overflow-hidden shrink-0 ${msg.role === 'user' ? 'bg-primary/20 text-primary' : 'bg-[#0A3D2A] shadow-sm border border-outline-variant/50'}`}>
                {msg.role === 'user' ? <User size={14} weight="bold" /> : <img src="/Avatar-Elvia-HD.webp" alt="ELVIA" className="w-full h-full object-cover rounded-full" />}
              </div>
              <div className={`p-3.5 rounded-2xl text-sm max-w-[85%] leading-relaxed ${
                msg.role === 'user' 
                  ? 'bg-primary text-white rounded-tr-sm shadow-sm' 
                  : 'bg-white border border-outline-variant/30 text-on-surface rounded-tl-sm shadow-sm'
                }`}
              >
                {msg.role === 'user' ? (
                  msg.content
                ) : (
                  <div className="chat-markdown-body">
                    <ReactMarkdown
                      components={{
                        p: ({node, ...props}) => <p className="mb-2 last:mb-0 text-[13px] sm:text-sm" {...props} />,
                        ul: ({node, ...props}) => <ul className="list-disc pl-5 mb-3 space-y-1 text-[13px] sm:text-sm" {...props} />,
                        ol: ({node, ...props}) => <ol className="list-decimal pl-5 mb-3 space-y-1 text-[13px] sm:text-sm" {...props} />,
                        li: ({node, ...props}) => <li className="marker:text-primary/70" {...props} />,
                        h1: ({node, ...props}) => <h1 className="font-bold text-base sm:text-lg mb-2 mt-4 text-gray-900 leading-tight" {...props} />,
                        h2: ({node, ...props}) => <h2 className="font-bold text-[15px] sm:text-base mb-2 mt-4 text-gray-900 leading-tight" {...props} />,
                        h3: ({node, ...props}) => <h3 className="font-semibold text-sm sm:text-[15px] mb-1.5 mt-3 text-gray-800" {...props} />,
                        strong: ({node, ...props}) => <strong className="font-bold text-gray-900" {...props} />,
                        a: ({node, ...props}) => <a className="text-primary hover:text-primary-dark underline font-medium break-words" target="_blank" rel="noreferrer" {...props} />,
                        blockquote: ({node, ...props}) => <blockquote className="border-l-4 border-primary/30 pl-3 italic text-gray-600 my-2" {...props} />
                      }}
                    >
                      {String(i === 0 ? greetingContent : (msg.content || '')).replace(/\{:target=["']?_blank["']?\}/g, '')}
                    </ReactMarkdown>
                    {msg.citas && msg.citas.length > 0 && (
                      <div className="mt-3 pt-2 border-t border-outline-variant/30">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">{t('chat.manualSource', { lng: locale })}</p>
                        <div className="flex flex-wrap gap-1.5">
                          {msg.citas.map((c, idx) => (
                            <button
                              key={`${c.anchor}-${idx}`}
                              onClick={() => navigate(`/ayuda#${c.anchor}`)}
                              className="text-[11px] px-2 py-1 rounded-full bg-primary/10 hover:bg-primary/20 text-primary font-semibold transition-colors"
                            >
                              📖 {c.seccion}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                    {msg.requiere_escalamiento && (
                      <div className="mt-2">
                        <button
                          onClick={() => navigate('/expertos')}
                          className="text-[12px] px-3 py-1.5 rounded-full bg-amber-500 hover:bg-amber-600 text-white font-semibold transition-colors"
                        >
                          🙋 {t('chat.escalateCta', { lng: locale })}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}

          {/* Acciones Rápidas — contextuales según la ruta */}
          {messages.length === 1 && !loading && (
            <div className="flex flex-col gap-2.5 mt-2 ml-10 animate-fade-in">
              <p className="text-[11px] text-on-surface-variant font-semibold uppercase tracking-wider mb-0.5 opacity-70">
                {t('chat.suggestionsTitle', { lng: locale })}
              </p>
              {activeTips.map((tip, i) => {
                const Icon = tip.Icon
                return (
                  <button
                    key={i}
                    onClick={() => sendMessage(null, tip.mensaje)}
                    className="group flex items-center gap-3 bg-white border border-outline-variant/30 p-3 rounded-2xl text-[13px] text-left hover:border-primary hover:bg-primary/5 transition-all shadow-sm active:scale-95"
                  >
                    <div className={`w-8 h-8 rounded-full ${tip.bg} ${tip.text} flex items-center justify-center shrink-0 group-hover:brightness-95 transition-colors`}>
                      <Icon size={18} weight="duotone" />
                    </div>
                    <div className="flex-1">
                      <p className="font-bold text-gray-800 leading-tight">{tip.titulo}</p>
                      <p className="text-[11px] text-gray-400">{tip.subtitulo}</p>
                    </div>
                  </button>
                )
              })}
            </div>
          )}

          {loading && (
            <div className="flex gap-3 flex-row">
              <div className="w-8 h-8 rounded-full flex items-center justify-center overflow-hidden shrink-0 bg-[#0A3D2A] shadow-sm border border-outline-variant/50">
                <img src="/Avatar-Elvia-HD.webp" alt="ELVIA" className="w-full h-full object-cover rounded-full" />
              </div>
              <div className="p-4 rounded-2xl bg-white border border-outline-variant/30 rounded-tl-sm flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 bg-primary/40 rounded-full animate-bounce"></span>
                <span className="w-1.5 h-1.5 bg-primary/60 rounded-full animate-bounce [animation-delay:-0.15s]"></span>
                <span className="w-1.5 h-1.5 bg-primary rounded-full animate-bounce [animation-delay:-0.3s]"></span>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} className="h-2"></div>
        </div>

        {/* Input Footer */}
        <div className="p-4 bg-white border-t border-outline-variant/30 shrink-0">
          <form 
            onSubmit={sendMessage}
            className="flex items-center gap-2 bg-surface-container-lowest border border-outline-variant/50 rounded-full pr-2 pl-4 py-1.5 shadow-sm focus-within:ring-2 focus-within:ring-primary/20 focus-within:border-primary transition-all"
          >
            <input
              type="text"
              value={inputVal}
              onChange={(e) => setInputVal(e.target.value)}
              placeholder={t('chat.inputPlaceholder', { lng: locale })}
              className="flex-1 bg-transparent text-sm text-on-surface focus:outline-none py-2 placeholder-on-surface-variant/50"
              disabled={loading}
            />
            <button
              type="submit"
              disabled={!inputVal.trim() || loading}
              className="w-9 h-9 flex items-center justify-center rounded-full bg-primary text-white disabled:opacity-50 disabled:bg-surface-container-high disabled:text-on-surface-variant transition-colors hover:brightness-110"
            >
              <PaperPlaneRight size={16} weight="fill" />
            </button>
          </form>
          <div className="flex items-center justify-between mt-2 px-1">
            <span className="text-[10px] text-on-surface-variant/50 font-medium">{t('chat.brandFooter', { lng: locale })}</span>
            <span className={`text-[10px] font-semibold ${limitAlcanzado ? 'text-red-400' : mensajesUsuario >= maxMensajes * 0.8 ? 'text-amber-500' : 'text-on-surface-variant/40'}`}>
              {t('chat.messageCounter', { count: mensajesUsuario, max: maxMensajes, lng: locale })}
            </span>
          </div>
        </div>
      </div>
    </>
  );
}
