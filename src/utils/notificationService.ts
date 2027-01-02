import { NotificationItem, NotificationTarget, NotificationType, NotificationSettings } from '../types';

// Chave pública VAPID vem do ambiente (VITE_VAPID_PUBLIC_KEY), nunca fixa no código.
// Sem ela, o push com app fechado fica desligado e só a notificação interna funciona.
export const DEFAULT_VAPID_KEY = (import.meta as any).env?.VITE_VAPID_PUBLIC_KEY || '';

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  pushEnabled: true,
  notifyProNewBooking: true,
  notifyProCancelation: true,
  notifyProInventoryAlert: true,
  notifyProFinancialGoal: true,
  notifyClientStatusChange: true,
  notifyClientLoyaltyPoints: true,
  notifyClientPromotions: true,
  vapidKey: DEFAULT_VAPID_KEY,
  soundEnabled: true,
};

// Check if native browser notifications are supported
export function isPushNotificationSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

// Get current permission status ('granted' | 'denied' | 'default')
export function getNotificationPermissionStatus(): NotificationPermission | 'unsupported' {
  if (!isPushNotificationSupported()) return 'unsupported';
  return Notification.permission;
}

// Request browser push permission
export async function requestPushPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (!isPushNotificationSupported()) return 'unsupported';
  try {
    const permission = await Notification.requestPermission();
    return permission;
  } catch (error) {
    console.error('Erro ao solicitar permissão de notificação:', error);
    return 'denied';
  }
}

// Play notification sound using Web Audio API (smooth chime)
export function playNotificationChime() {
  try {
    const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();
    
    // Primary Tone
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(587.33, ctx.currentTime); // D5
    osc1.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.15); // A5
    
    gain1.gain.setValueAtTime(0.15, ctx.currentTime);
    gain1.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    
    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    
    osc1.start(ctx.currentTime);
    osc1.stop(ctx.currentTime + 0.35);

    // Harmonic Second Tone
    setTimeout(() => {
      if (ctx.state === 'closed') return;
      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(1174.66, ctx.currentTime); // D6
      
      gain2.gain.setValueAtTime(0.2, ctx.currentTime);
      gain2.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
      
      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      
      osc2.start(ctx.currentTime);
      osc2.stop(ctx.currentTime + 0.25);
    }, 120);

  } catch (e) {
    console.warn('Audio context chime fallback silent failure:', e);
  }
}

// Display System Push Notification (OS / Mobile level)
export function showSystemPushNotification(title: string, body: string, actionUrl?: string) {
  if (!isPushNotificationSupported()) return;
  if (Notification.permission !== 'granted') return;

  try {
    if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
      navigator.serviceWorker.ready.then((registration) => {
        registration.showNotification(title, {
          body,
          icon: '/icon-192.png',
          badge: '/icon-192.png',
          data: { url: actionUrl || '/' },
          vibrate: [200, 100, 200],
          tag: 'marcai-notification-' + Date.now(),
        } as NotificationOptions);
      }).catch(() => {
        new Notification(title, {
          body,
          icon: '/icon-192.png',
          badge: '/icon-192.png',
        });
      });
    } else {
      new Notification(title, {
        body,
        icon: '/icon-192.png',
        badge: '/icon-192.png',
      });
    }
  } catch (err) {
    console.error('Erro ao exibir notificação do sistema:', err);
  }
}

// Generate new notification payload helper
export function createNotificationPayload(
  targetRole: NotificationTarget,
  title: string,
  message: string,
  type: NotificationType,
  options?: { professionalId?: string; clientId?: string; actionUrl?: string }
): NotificationItem {
  return {
    id: 'notif_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7),
    targetRole,
    title,
    message,
    type,
    createdAt: new Date().toISOString(),
    read: false,
    professionalId: options?.professionalId,
    clientId: options?.clientId,
    actionUrl: options?.actionUrl,
  };
}

export function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(base64);
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}

// Assina o Web Push deste aparelho (push com app fechado). Retorna a
// assinatura para salvar no Firestore, ou null se não configurado/suportado.
export async function subscribeToWebPush(): Promise<PushSubscriptionJSON | null> {
  if (!DEFAULT_VAPID_KEY || !('serviceWorker' in navigator) || !('PushManager' in window)) return null;
  const permission = await requestPushPermission();
  if (permission !== 'granted') return null;
  const registration = await navigator.serviceWorker.ready;
  const existing = await registration.pushManager.getSubscription();
  const subscription = existing || await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: urlBase64ToUint8Array(DEFAULT_VAPID_KEY) as BufferSource,
  });
  return subscription.toJSON();
}
