import { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api } from '../services/api';
import { usePlan } from '../context/usePlan';
import { useTrackEvent } from './useTrackEvent';
import '../i18n';

const MAX_MENSAJES_FREE = 20;
const MAX_MENSAJES_PRO  = 50;

export function useChat({ mode = 'general' } = {}) {
  const { t } = useTranslation('modules');
  const location = useLocation();
  const { isPaidPlan } = usePlan();
  const trackEvent = useTrackEvent();

  const MAX_MENSAJES_SESION = isPaidPlan ? MAX_MENSAJES_PRO : MAX_MENSAJES_FREE;

  const initialMessage = mode === 'manual'
    ? t('chat.greetingManual')
    : (location.pathname === '/dashboard' ? t('chat.greetingDashboard') : t('chat.greetingGeneral'));

  const [messages, setMessages] = useState([
    { role: 'assistant', content: initialMessage }
  ]);

  // Mantener saludo sincronizado con la ruta actual si el usuario aún no ha enviado mensajes
  useEffect(() => {
    setMessages((prev) => {
      if (prev.length === 1 && prev[0]?.role === 'assistant') {
        return [{ role: 'assistant', content: initialMessage }];
      }
      return prev;
    });
  }, [initialMessage]);
  const [inputVal, setInputVal] = useState('');
  const [loading, setLoading] = useState(false);

  const mensajesUsuario = messages.filter(m => m.role === 'user').length;
  const limitAlcanzado = mensajesUsuario >= MAX_MENSAJES_SESION;

  const sendMessage = async (e, quickText = null) => {
    if (e) e.preventDefault();
    const userMsg = quickText || inputVal.trim();
    if (!userMsg || loading) return;

    if (limitAlcanzado) {
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: t('chat.limitReached', { max: MAX_MENSAJES_SESION })
      }]);
      return;
    }

    if (!quickText) setInputVal('');

    const newMessages = [...messages, { role: 'user', content: userMsg }];
    setMessages(newMessages);
    setLoading(true);

    if (mode === 'manual') {
      trackEvent('bot_ayuda_query', 'bot_manual', { question_length: userMsg.length, pathname: location.pathname });
    }

    try {
      const endpoint = mode === 'manual' ? '/api/chat/manual' : '/api/chat';
      const payload = mode === 'manual'
        ? { message: userMsg, history: messages.slice(1) }
        : { message: userMsg, history: messages.slice(1), context: `El usuario se encuentra en la URL: ${location.pathname}` };

      const res = await api.post(endpoint, payload);

      if (res.reply) {
        if (mode === 'manual') {
          trackEvent('bot_ayuda_reply', 'bot_manual', {
            has_citas: (res.citas || []).length > 0,
            cita_principal: res.citas?.[0]?.anchor || null,
            escalated: Boolean(res.requiere_escalamiento),
          });
        }
        setMessages(prev => [...prev, {
          role: 'assistant',
          content: res.reply,
          citas: res.citas || [],
          requiere_escalamiento: res.requiere_escalamiento || false,
        }]);
      } else if (res.error) {
        const esAuthError = ['Token inválido o expirado', 'Token no proporcionado', 'No autorizado'].includes(res.error);
        const msg = esAuthError
          ? t('chat.sessionExpired')
          : t('chat.serverError');
        setMessages(prev => [...prev, { role: 'assistant', content: msg }]);
      }
    } catch (err) {
      const msg = err?.message || t('chat.networkError');
      setMessages(prev => [...prev, { role: 'assistant', content: msg }]);
    } finally {
      setLoading(false);
    }
  };

  const resetConversation = () => {
    setMessages([{ role: 'assistant', content: initialMessage }]);
    setInputVal('');
  };

  return {
    messages,
    inputVal,
    setInputVal,
    loading,
    sendMessage,
    resetConversation,
    mensajesUsuario,
    maxMensajes: MAX_MENSAJES_SESION,
    limitAlcanzado,
    mode,
  };
}
