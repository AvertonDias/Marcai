import React, { useState } from 'react';
import { Bell, Send, CheckCircle, Smartphone, UserCheck, ShieldAlert, Sparkles, X } from 'lucide-react';
import { NotificationTarget, NotificationType } from '../types';

interface SendTestPushModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSendNotification: (
    targetRole: NotificationTarget,
    title: string,
    message: string,
    type: NotificationType
  ) => void;
}

const SAMPLE_PRESETS = [
  {
    label: '📅 Novo Agendamento (Pro)',
    targetRole: 'professional' as NotificationTarget,
    type: 'appointment_new' as NotificationType,
    title: '🔔 Novo Agendamento Recebido!',
    message: 'Cliente Carlos Silva agendou Corte & Barba para hoje às 15:30.'
  },
  {
    label: '✅ Confirmação de Horário (Cliente)',
    targetRole: 'client' as NotificationTarget,
    type: 'appointment_status' as NotificationType,
    title: '✨ Horário Confirmado!',
    message: 'Seu agendamento de Escova e Hidratação foi confirmado para amanhã às 10:00.'
  },
  {
    label: '🎁 Pontos de Fidelidade (Cliente)',
    targetRole: 'client' as NotificationTarget,
    type: 'loyalty' as NotificationType,
    title: '🎉 +50 Pontos de Fidelidade!',
    message: 'Você acumulou novos pontos no programa de recompensas do salão.'
  },
  {
    label: '⚠️ Alerta de Estoque Baixo (Pro)',
    targetRole: 'professional' as NotificationTarget,
    type: 'inventory' as NotificationType,
    title: '⚠️ Estoque Crítico de Pomada',
    message: 'A Pomada Matte Premium atingiu o limite mínimo de 2 unidades.'
  },
  {
    label: '🏷️ Promoção Especial (Todos)',
    targetRole: 'all' as NotificationTarget,
    type: 'promo' as NotificationType,
    title: '🔥 Happy Hour Marcaí - 20% OFF!',
    message: 'Desconto exclusivo para agendamentos hoje no período da tarde.'
  }
];

export const SendTestPushModal: React.FC<SendTestPushModalProps> = ({
  isOpen,
  onClose,
  onSendNotification
}) => {
  const [targetRole, setTargetRole] = useState<NotificationTarget>('professional');
  const [type, setType] = useState<NotificationType>('appointment_new');
  const [title, setTitle] = useState('🔔 Notificação de Teste Push');
  const [message, setMessage] = useState('Esta é uma notificação push enviada em tempo real para profissionais e clientes.');
  const [sentSuccess, setSentSuccess] = useState(false);

  if (!isOpen) return null;

  const handleApplyPreset = (preset: typeof SAMPLE_PRESETS[0]) => {
    setTargetRole(preset.targetRole);
    setType(preset.type);
    setTitle(preset.title);
    setMessage(preset.message);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !message.trim()) return;

    onSendNotification(targetRole, title.trim(), message.trim(), type);
    setSentSuccess(true);
    setTimeout(() => {
      setSentSuccess(false);
      onClose();
    }, 1200);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-slate-900/60 backdrop-blur-xs p-2 sm:p-4 overflow-y-auto py-4 sm:py-8 my-auto">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl max-w-lg w-full p-4 sm:p-6 text-slate-900 dark:text-white relative my-auto max-h-[calc(100dvh-2rem)] flex flex-col overflow-y-auto">
        
        {/* Close button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-5 right-5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors p-1 rounded-full"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 mb-4">
          <div className="p-3 bg-amber-500/10 text-amber-500 rounded-2xl">
            <Bell className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-lg font-extrabold tracking-tight">
              Testar Notificação Push
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Envie alertas reais do navegador para Profissionais e Clientes
            </p>
          </div>
        </div>

        {sentSuccess ? (
          <div className="py-8 text-center space-y-3">
            <CheckCircle className="w-12 h-12 text-emerald-500 mx-auto animate-bounce" />
            <h4 className="text-base font-bold text-emerald-600 dark:text-emerald-400">
              Notificação Enviada com Sucesso!
            </h4>
            <p className="text-xs text-slate-500">
              O alerta push foi disparado para a Central e Notificação do Navegador.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Quick Presets */}
            <div>
              <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
                Modelos de Exemplo Rápidos:
              </label>
              <div className="flex flex-wrap gap-1.5">
                {SAMPLE_PRESETS.map((p, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleApplyPreset(p)}
                    className="text-[11px] font-semibold px-2.5 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-amber-50 dark:hover:bg-amber-900/30 text-slate-700 dark:text-slate-300 rounded-xl transition-all border border-slate-200 dark:border-slate-700"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Target Audience */}
            <div>
              <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                Destinatário da Notificação:
              </label>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setTargetRole('professional')}
                  className={`py-2 px-3 rounded-xl border text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                    targetRole === 'professional'
                      ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                      : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100'
                  }`}
                >
                  <UserCheck className="w-3.5 h-3.5 text-amber-400" />
                  Profissional
                </button>

                <button
                  type="button"
                  onClick={() => setTargetRole('client')}
                  className={`py-2 px-3 rounded-xl border text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                    targetRole === 'client'
                      ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                      : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5 text-blue-400" />
                  Cliente
                </button>

                <button
                  type="button"
                  onClick={() => setTargetRole('all')}
                  className={`py-2 px-3 rounded-xl border text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                    targetRole === 'all'
                      ? 'bg-amber-500 text-slate-950 border-amber-500 shadow-sm'
                      : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Todos
                </button>
              </div>
            </div>

            {/* Notification Title */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Título do Alerta:
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-amber-500"
              />
            </div>

            {/* Notification Body */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Mensagem Push:
              </label>
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                required
                rows={3}
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-3 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-amber-500 resize-none"
              />
            </div>

            <div className="pt-2 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="flex items-center gap-2 px-5 py-2.5 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold rounded-xl text-xs transition-all shadow-md active:scale-95"
              >
                <Send className="w-4 h-4" />
                Disparar Push Agora
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
