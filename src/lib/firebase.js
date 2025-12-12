// src/lib/firebase.js - VERSIÓN CORREGIDA
import { initializeApp } from 'firebase/app';
import { getMessaging, getToken, onMessage, isSupported } from 'firebase/messaging';

// TUS DATOS REALES - USANDO import.meta.env PARA VITE
const firebaseConfig = {
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSyCH1KD8kVX5Pn6_cHOzofRHUvmRb630i8w",
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "yahora-notifications.firebasestorage.app",
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "yahora-notifications",
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "yahora-notifications.firebasestorage.app",
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "465981688730",
    appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:465981688730:web:fe1de8a38c070ae0f8c823"
};

// Inicializar Firebase solo en el cliente
let app;
let messaging;

const initFirebase = async () => {
    if (typeof window !== 'undefined') {
        try {
            app = initializeApp(firebaseConfig);
            
            // Verificar soporte
            const supported = await isSupported();
            if (supported) {
                messaging = getMessaging(app);
                console.log('✅ Firebase Messaging inicializado');
                
                // Registrar Service Worker automáticamente
                if ('serviceWorker' in navigator) {
                    try {
                        const registration = await navigator.serviceWorker.register('/firebase-messaging-sw.js');
                        console.log('✅ Service Worker registrado:', registration.scope);
                    } catch (swError) {
                        console.error('❌ Error registrando Service Worker:', swError);
                    }
                }
            } else {
                console.log('❌ Firebase Messaging no soportado');
            }
        } catch (error) {
            console.error('❌ Error inicializando Firebase:', error);
        }
    }
};

// Inicializar inmediatamente
initFirebase();

// Solicitar permiso para notificaciones
export const requestNotificationPermission = async () => {
    if (!messaging) {
        console.log('⚠️ Messaging no disponible');
        return null;
    }

    try {
        // Primero asegurar Service Worker
        if (!('serviceWorker' in navigator)) {
            console.log('❌ Service Worker no soportado');
            return null;
        }

        // Solicitar permiso
        const permission = await Notification.requestPermission();
        
        if (permission === 'granted') {
            console.log('✅ Permiso de notificaciones concedido');
            
            // Esperar a que el Service Worker esté listo
            const registration = await navigator.serviceWorker.ready;
            
            // Obtener token FCM - USANDO import.meta.env
            const vapidKey = import.meta.env.VITE_FIREBASE_VAPID_KEY || "BN2FQC0eOwLRukDR_Ajh6tC0ylMSqK2ZJMzJkDGjbNcxhS6P2WJ4Firzb_PZyfGMFYzEAupYKWtrn-AOh2Tkpmc";
            const token = await getToken(messaging, { 
                vapidKey,
                serviceWorkerRegistration: registration // ✅ CRÍTICO: Pasar el registration
            });
            
            if (token) {
                console.log('🔑 Token FCM obtenido:', token.substring(0, 20) + '...');
                return token;
            } else {
                console.log('❌ No se pudo obtener el token FCM');
                return null;
            }
        } else {
            console.log('❌ Permiso de notificaciones denegado');
            return null;
        }
    } catch (error) {
        console.error('❌ Error solicitando permiso:', error);
        return null;
    }
};

// Escuchar mensajes en primer plano
export const setupForegroundMessages = (callback) => {
    if (!messaging) return;
    
    onMessage(messaging, async (payload) => {
        console.log('📨 Notificación en primer plano recibida:', payload);
        if (callback) callback(payload);
        
        // Mostrar notificación usando el Service Worker
        if (Notification.permission === 'granted') {
            if ('serviceWorker' in navigator) {
                try {
                    const registration = await navigator.serviceWorker.ready;
                    
                    // Mostrar notificación con ícono CORREGIDO
                    await registration.showNotification(
                        payload.notification?.title || 'YAhora? - Nueva pregunta',
                        {
                            body: payload.notification?.body || '¡Hay una nueva pregunta esperando respuesta!',
                            icon: '/YAhoraLogo.png', // ✅ RUTA CORREGIDA
                            badge: '/YAhoraLogo.png',
                            tag: 'new-question-' + Date.now(),
                            data: payload.data || {},
                            actions: [
                                {
                                    action: 'respond',
                                    title: '📝 Responder ahora'
                                }
                            ]
                        }
                    );
                    console.log('✅ Notificación mostrada en primer plano');
                } catch (error) {
                    console.error('❌ Error mostrando notificación:', error);
                }
            }
        }
    });
};

// Verificar si las notificaciones están soportadas
export const isNotificationsSupported = () => {
    return 'Notification' in window && 'serviceWorker' in navigator;
};

// Obtener messaging
export const getFirebaseMessaging = () => {
    return messaging;
};

export { messaging };