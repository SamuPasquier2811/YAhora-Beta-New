// public/firebase-messaging-sw.js - VERSIÓN CORREGIDA
importScripts('https://www.gstatic.com/firebasejs/9.22.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/9.22.0/firebase-messaging-compat.js');

// ✅ AGREGAR: Fetch handler requerido
self.addEventListener('fetch', (event) => {
    // Handler básico para cumplir con los requisitos del Service Worker
    event.respondWith(fetch(event.request));
});

// TUS DATOS REALES
const firebaseConfig = {
    apiKey: "AIzaSyCH1KD8kVX5Pn6_cHOzofRHUvmRb630i8w",
    authDomain: "yahora-notifications.firebasestorage.app", // ✅ CORREGIDO
    projectId: "yahora-notifications",
    storageBucket: "yahora-notifications.firebasestorage.app",
    messagingSenderId: "465981688730",
    appId: "1:465981688730:web:fe1de8a38c070ae0f8c823"
};

// Inicializar Firebase
firebase.initializeApp(firebaseConfig);

const messaging = firebase.messaging();

// Manejar notificaciones en segundo plano
messaging.onBackgroundMessage((payload) => {
    console.log('🔔 [Service Worker] Nueva notificación recibida:', payload);
    
    const notificationTitle = payload.notification?.title || 'YAhora? - Nueva pregunta';
    const notificationOptions = {
        body: payload.notification?.body || '¡Hay preguntas esperando tu respuesta!',
        icon: '/YAhoraLogo.png', // ✅ RUTA CORREGIDA (debe coincidir con tu archivo)
        badge: '/YAhoraLogo.png',
        vibrate: [200, 100, 200],
        data: payload.data || {},
        requireInteraction: true,
        tag: 'new-question',
        actions: [
            {
                action: 'respond',
                title: '📝 Responder ahora'
            }
        ]
    };

    // Mostrar la notificación
    return self.registration.showNotification(notificationTitle, notificationOptions)
        .then(() => console.log('✅ Notificación mostrada en segundo plano'))
        .catch(err => console.error('❌ Error mostrando notificación:', err));
});

// Cuando el usuario hace clic en la notificación
self.addEventListener('notificationclick', (event) => {
    console.log('🎯 Usuario clickeó notificación:', event.notification.tag);
    event.notification.close();
    
    const urlToOpen = '/collaborator/dashboard';
    
    event.waitUntil(
        clients.matchAll({ 
            type: 'window', 
            includeUncontrolled: true 
        }).then((windowClients) => {
            // Buscar ventana del dashboard ya abierta
            for (let client of windowClients) {
                if (client.url.includes('/collaborator') && 'focus' in client) {
                    return client.focus();
                }
            }
            
            // Abrir nueva ventana si no hay una abierta
            if (clients.openWindow) {
                return clients.openWindow(urlToOpen);
            }
        })
    );
});

// Manejar acciones de notificación
self.addEventListener('notificationclick', (event) => {
    if (event.action === 'respond') {
        console.log('🚀 Usuario eligió "Responder ahora"');
        event.notification.close();
        
        event.waitUntil(
            clients.openWindow('/collaborator/dashboard?action=respond')
        );
    }
});