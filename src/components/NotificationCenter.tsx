import React, { useState, useRef, useEffect } from 'react';
import {
  Bell,
  CheckCheck,
  Trash2,
  Send,
  ShieldCheck,
  ShieldAlert,
  Smartphone,
  UserCheck,
  Calendar,
  Gift,
  Tag,
  Package,
  DollarSign,
  Info,
  X,
  Volume2,
  VolumeX,
  Sparkles
} from 'lucide-react';
import { NotificationItem, NotificationTarget, NotificationType, NotificationSettings } from '../types';
import {
  getNotificationPermissionStatus,
  requestPushPermission,
  playNotificationChime
} from '../utils/notificationService';
import { SendTestPushModal } from './SendTestPushModal';

import { DEFAULT_NOTIFICATION_SETTINGS } from '../utils/notificationService';

interface NotificationCenterProps {
  notifications: NotificationItem[];
  settings?: NotificationSettings;
  notificationSettings?: NotificationSettings;
  onUpdateSettings?: (newSettings: NotificationSettings) => void;
  onMarkAsRead?: (id: string) => void;
  onMarkAllAsRead?: () => void;
  onMarkAllRead?: () => void;
  onClearAll?: () => void;
  onDeleteNotification?: (id: string) => void;
  onSendTestNotification?: (
    targetRole: NotificationTarget,
    title: string,
    message: string,
    type: NotificationType
  ) => void;
  onTriggerTestPush?: (title: string, body: string, role: NotificationTarget) => void;
  viewMode?: string;
}

export const NotificationCenter: React.FC<NotificationCenterProps> = ({
  notifications = [],
  settings,
  notificationSettings,
  onUpdateSettings = (s) => {},
  onMarkAsRead = (id) => {},
  onMarkAllAsRead = () => {},
  onMarkAllRead,
  onClearAll = () => {},
  onDeleteNotification = (id) => {},
  onSendTestNotification,
  onTriggerTestPush
}) => {
  const currentSettings = settings || notificationSettings || DEFAULT_NOTIFICATION_SETTINGS;
  const handleMarkAllRead = onMarkAllAsRead || onMarkAllRead || (() => {});
  const handleSendTestNotif = onSendTestNotification || ((role, title, message) => {
    if (onTriggerTestPush) onTriggerTestPush(title, message, role);
  });
  const [isOpen, setIsOpen] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [activeTab, setActiveTab] = useState<'all' | 'professional' | 'client' | 'appointments' | 'system'>('all');
  const [permissionStatus, setPermissionStatus] = useState<string>('default');
  const [showTestModal, setShowTestModal] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setPermissionStatus(getNotificationPermissionStatus());
  }, []);

  // Close when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent | TouchEvent) {
      if (popoverRef.current && !popoverRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('touchstart', handleClickOutside);
      // Trava a rolagem da página atrás do painel (celular): sem isso o
      // painel fixo fica sobre os cartões enquanto a tela rola por baixo.
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.removeEventListener('mousedown', handleClickOutside);
        document.removeEventListener('touchstart', handleClickOutside);
        document.body.style.overflow = prevOverflow;
      };
    }
  }, [isOpen]);

  const handleEnablePush = async () => {
    const res = await requestPushPermission();
    setPermissionStatus(res);
    if (res === 'granted') {
      onUpdateSettings({ ...currentSettings, pushEnabled: true });
      if (currentSettings.soundEnabled) playNotificationChime();
    }
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  const filteredNotifications = notifications.filter((n) => {
    if (activeTab === 'professional') return n.targetRole === 'professional' || n.targetRole === 'all';
    if (activeTab === 'client') return n.targetRole === 'client' || n.targetRole === 'all';
    if (activeTab === 'appointments') return n.type.startsWith('appointment');
    if (activeTab === 'system') return n.type === 'inventory' || n.type === 'financial' || n.type === 'system';
    return true;
  });

  const getIconForType = (type: NotificationType) => {
    switch (type) {
      case 'appointment_new':
      case 'appointment_status':
      case 'appointment_cancel':
        return <Calendar className="w-4 h-4 text-amber-500" />;
      case 'loyalty':
        return <Gift className="w-4 h-4 text-purple-500" />;
      case 'promo':
        return <Tag className="w-4 h-4 text-pink-500" />;
      case 'inventory':
        return <Package className="w-4 h-4 text-orange-500" />;
      case 'financial':
        return <DollarSign className="w-4 h-4 text-emerald-500" />;
      default:
        return <Info className="w-4 h-4 text-blue-500" />;
    }
  };

  const formatRelativeTime = (isoString: string) => {
    if (!isoString) return '';
    const date = new Date(isoString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);

    if (diffMins < 1) return 'Agora mesmo';
    if (diffMins < 60) return `há ${diffMins} min`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `há ${diffHours}h`;
    return date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  };

  return (
    <div className="relative" ref={popoverRef}>
      {/* Trigger Bell Button */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="relative p-2 rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all focus:outline-none"
        title="Central de Notificações Push"
      >
        <Bell className="w-5 h-5" />
        {unreadCount > 0 && (
          <span className="absolute top-1 right-1 flex h-4 w-4 items-center justify-center rounded-full bg-rose-500 text-[10px] font-extrabold text-white animate-pulse">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {/* Popover Dropdown */}
      {isOpen && (
        <>
        <button
          type="button"
          aria-label="Fechar notificações"
          onClick={() => setIsOpen(false)}
          className="fixed inset-0 bg-slate-950/50 z-40 sm:hidden"
        />
        <div className="fixed sm:absolute top-[60px] sm:top-auto left-4 right-4 sm:left-auto sm:right-0 mt-2 w-auto sm:w-96 max-h-[calc(100dvh-84px)] overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl z-50 animate-in fade-in slide-in-from-top-2 duration-150">
          
          {/* Header */}
          <div className="p-4 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-amber-500/10 text-amber-500 rounded-xl">
                  <Bell className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                    Notificações Push
                  </h3>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400">
                    Alertas para Profissionais & Clientes
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1">
              {/* Sound Toggle */}
              <button
                type="button"
                onClick={() => onUpdateSettings({ ...currentSettings, soundEnabled: !currentSettings.soundEnabled })}
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-700 transition-all text-xs"
                title={currentSettings.soundEnabled ? 'Som ativado' : 'Som desativado'}
              >
                {currentSettings.soundEnabled ? <Volume2 className="w-4 h-4 text-amber-500" /> : <VolumeX className="w-4 h-4 text-slate-400" />}
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-700 transition-all"
                title="Fechar"
                aria-label="Fechar notificações"
              >
                <X className="w-4 h-4" />
              </button>
              </div>
            </div>

            {/* Browser Push Status Banner */}
            {permissionStatus === 'granted' ? (
              <div className="flex items-center justify-between px-3 py-1.5 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 rounded-xl text-[11px] text-emerald-700 dark:text-emerald-300 font-semibold">
                <span className="flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  Push Ativo no Navegador
                </span>
                <span className="text-[10px] bg-emerald-200/60 dark:bg-emerald-800/80 px-1.5 py-0.5 rounded-md">
                  VAPID Ativo
                </span>
              </div>
            ) : permissionStatus === 'denied' ? (
              <div className="flex items-center gap-1.5 px-3 py-1.5 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 rounded-xl text-[11px] text-rose-700 dark:text-rose-300 font-semibold">
                <ShieldAlert className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                <span>Notificações bloqueadas nas configurações do navegador</span>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleEnablePush}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold rounded-xl text-xs transition-all shadow-xs"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Ativar Notificações Push
              </button>
            )}

            {/* Filter Tabs */}
            <div className="flex gap-1 overflow-x-auto pb-1 text-[11px] font-semibold no-scrollbar">
              <button
                type="button"
                onClick={() => setActiveTab('all')}
                className={`px-2.5 py-1 rounded-lg transition-all shrink-0 ${
                  activeTab === 'all'
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                    : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200'
                }`}
              >
                Todas ({notifications.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('professional')}
                className={`px-2.5 py-1 rounded-lg transition-all shrink-0 ${
                  activeTab === 'professional'
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                    : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200'
                }`}
              >
                👔 Profissional
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('client')}
                className={`px-2.5 py-1 rounded-lg transition-all shrink-0 ${
                  activeTab === 'client'
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                    : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200'
                }`}
              >
                👤 Cliente
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('appointments')}
                className={`px-2.5 py-1 rounded-lg transition-all shrink-0 ${
                  activeTab === 'appointments'
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                    : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200'
                }`}
              >
                📅 Agenda
              </button>
            </div>
          </div>

          {/* Action Header Bar */}
          <div className="flex items-center justify-between px-4 py-2 bg-slate-100/80 dark:bg-slate-800/40 text-[11px] font-semibold text-slate-500 border-b border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setShowTestModal(true)}
              className="flex items-center gap-1 text-amber-600 dark:text-amber-400 hover:underline font-bold"
            >
              <Send className="w-3 h-3" />
              Testar Push
            </button>

            <div className="flex items-center gap-3">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  className="flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                >
                  <CheckCheck className="w-3 h-3" />
                  Marcar lidas
                </button>
              )}
              {notifications.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    if (confirmClear) {
                      onClearAll();
                      setConfirmClear(false);
                    } else {
                      setConfirmClear(true);
                      setTimeout(() => setConfirmClear(false), 3000);
                    }
                  }}
                  className={`flex items-center gap-1 font-semibold transition-all ${
                    confirmClear ? 'text-rose-600 font-black animate-pulse' : 'hover:text-rose-500'
                  }`}
                >
                  <Trash2 className="w-3 h-3" />
                  {confirmClear ? 'Confirmar?' : 'Limpar'}
                </button>
              )}
            </div>
          </div>

          {/* Notifications List */}
          <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/60 p-2 space-y-1">
            {filteredNotifications.length === 0 ? (
              <div className="py-8 text-center space-y-2">
                <Bell className="w-8 h-8 text-slate-300 dark:text-slate-700 mx-auto" />
                <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                  Nenhuma notificação por aqui.
                </p>
              </div>
            ) : (
              filteredNotifications.map((notif) => (
                <div
                  key={notif.id}
                  onClick={() => onMarkAsRead(notif.id)}
                  className={`p-3 rounded-2xl transition-all cursor-pointer relative group ${
                    !notif.read
                      ? 'bg-amber-500/5 dark:bg-amber-500/10 border border-amber-500/20'
                      : 'bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <div className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 shrink-0 mt-0.5">
                      {getIconForType(notif.type)}
                    </div>

                    <div className="flex-1 min-w-0 pr-6">
                      <div className="flex items-center gap-1.5 mb-1">
                        <span
                          className={`text-[9px] font-bold px-1.5 py-0.5 rounded-md uppercase tracking-wider ${
                            notif.targetRole === 'professional'
                              ? 'bg-slate-900 text-white dark:bg-slate-800 dark:text-amber-400'
                              : notif.targetRole === 'client'
                              ? 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300'
                              : 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300'
                          }`}
                        >
                          {notif.targetRole === 'professional'
                            ? 'Profissional'
                            : notif.targetRole === 'client'
                            ? 'Cliente'
                            : 'Todos'}
                        </span>
                        <span className="text-[10px] text-slate-400 ml-auto">
                          {formatRelativeTime(notif.createdAt)}
                        </span>
                      </div>

                      <h4 className={`text-xs font-bold leading-tight ${!notif.read ? 'text-slate-900 dark:text-white' : 'text-slate-700 dark:text-slate-300'}`}>
                        {notif.title}
                      </h4>

                      <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-snug mt-1">
                        {notif.message}
                      </p>
                    </div>

                    {/* Delete button on hover */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteNotification(notif.id);
                      }}
                      className="absolute top-3 right-3 text-slate-300 hover:text-rose-500 opacity-0 group-hover:opacity-100 transition-opacity p-1"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
        </>
      )}

      {/* Test Modal */}
      <SendTestPushModal
        isOpen={showTestModal}
        onClose={() => setShowTestModal(false)}
        onSendNotification={(targetRole, title, message, type) => {
          handleSendTestNotif(targetRole, title, message, type);
          setShowTestModal(false);
        }}
      />
    </div>
  );
};
