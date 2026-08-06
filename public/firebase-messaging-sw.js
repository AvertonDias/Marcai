// firebase-messaging-sw.js
importScripts('https://www.gstatic.com/firebasejs/10.12.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.12.0/firebase-messaging-compat.js');

firebase.initializeApp({
  apiKey: "AIzaSyDBsKdSTVPUl-WMUJi8cNfcGux4sb_TwU4",
  authDomain: "studio-5813391808-76463.firebaseapp.com",
  projectId: "studio-5813391808-76463",
  storageBucket: "studio-5813391808-76463.firebasestorage.app",
  messagingSenderId: "728273165669",
  appId: "1:728273165669:web:f6f7cdb65e769c2c1ed58c"
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  console.log('[firebase-messaging-sw.js] Received background message: ', payload);
  const notificationTitle = payload.notification?.title || 'Marcaí - Notificação Push';
  const notificationOptions = {
    body: payload.notification?.body || 'Você possui uma nova atualização.',
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    data: payload.data || {}
  };

  self.registration.showNotification(notificationTitle, notificationOptions);
});
