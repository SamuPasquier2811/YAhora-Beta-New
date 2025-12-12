// src/components/NotificationsManager.jsx
import React, { useState, useEffect } from 'react';
import { Bell, BellOff, Zap, Check, AlertTriangle } from 'lucide-react';
import { supabase } from '../lib/supabaseClient';
import { 
    requestNotificationPermission, 
    setupForegroundMessages,
    isNotificationsSupported 
} from '../lib/firebase';

export default function NotificationsManager({ collaboratorId }) {
    const [permission, setPermission] = useState('default');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [isSupported, setIsSupported] = useState(true);

    useEffect(() => {
        // Verificar soporte
        const supported = isNotificationsSupported();
        setIsSupported(supported);
        
        if (supported) {
        setPermission(Notification.permission);
        
        // Configurar escucha de mensajes en primer plano
        setupForegroundMessages((payload) => {
            console.log('Notificación recibida:', payload);
        });
        }
    }, []);

    const handleEnableNotifications = async () => {
        if (!isSupported) {
        setError('Tu navegador no soporta notificaciones push');
        return;
        }

        setLoading(true);
        setError('');

        try {
        const token = await requestNotificationPermission();
        
        if (token) {
            // Guardar token en Supabase
            await saveTokenToSupabase(token);
            
            // Actualizar estado
            setPermission('granted');
            
            // Mostrar notificación de prueba
            showTestNotification();
        }
        } catch (error) {
        console.error('Error:', error);
        setError('Error activando notificaciones: ' + error.message);
        } finally {
        setLoading(false);
        }
    };

    const saveTokenToSupabase = async (token) => {
        try {
        const { error } = await supabase
            .from('collaborator_notification_tokens')
            .upsert({
            collaborator_id: collaboratorId,
            fcm_token: token,
            device_info: navigator.userAgent,
            created_at: new Date().toISOString()
            }, {
            onConflict: 'collaborator_id,fcm_token'
            });

        if (error) throw error;
        console.log('✅ Token guardado en Supabase');
        } catch (error) {
        console.error('Error guardando token:', error);
        throw error;
        }
    };

    const showTestNotification = () => {
        if (Notification.permission === 'granted') {
        new Notification('✅ ¡Notificaciones activadas!', {
            body: 'Ahora recibirás alertas cuando haya nuevas preguntas.',
            icon: '/logo.png',
            badge: '/logo.png',
            tag: 'welcome'
        });
        }
    };

    if (!isSupported) {
        return (
        <div style={{
            padding: '15px',
            background: '#fef3c7',
            border: '1px solid #fbbf24',
            borderRadius: '8px',
            color: '#92400e',
            fontSize: '14px',
            marginBottom: '20px'
        }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
            <AlertTriangle size={18} />
            <strong>Navegador no compatible</strong>
            </div>
            <p>Tu navegador no soporta notificaciones push. Usa Chrome, Firefox o Edge.</p>
        </div>
        );
    }

    return (
        <div style={{
        background: 'white',
        border: '1px solid #e5e7eb',
        borderRadius: '12px',
        padding: '20px',
        marginBottom: '20px',
        boxShadow: '0 1px 3px rgba(0,0,0,0.1)'
        }}>
        <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: '15px'
        }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            {permission === 'granted' ? (
                <Bell size={24} color="#10b981" />
            ) : (
                <BellOff size={24} color="#6b7280" />
            )}
            <div>
                <h4 style={{ fontSize: '16px', fontWeight: '600', color: '#1f2937', marginBottom: '4px' }}>
                Notificaciones Push
                </h4>
                <p style={{ fontSize: '13px', color: '#6b7280' }}>
                Recibe alertas de nuevas preguntas
                </p>
            </div>
            </div>
            
            <div style={{
            padding: '4px 12px',
            background: permission === 'granted' ? '#d1fae5' : '#f3f4f6',
            color: permission === 'granted' ? '#065f46' : '#6b7280',
            borderRadius: '20px',
            fontSize: '12px',
            fontWeight: '500'
            }}>
            {permission === 'granted' ? 'Activado' : 'Desactivado'}
            </div>
        </div>

        {error && (
            <div style={{
            padding: '12px',
            background: '#fee2e2',
            border: '1px solid #fecaca',
            borderRadius: '8px',
            color: '#991b1b',
            fontSize: '14px',
            marginBottom: '15px'
            }}>
            {error}
            </div>
        )}

        {permission === 'granted' ? (
            <div>
            <div style={{
                padding: '15px',
                background: '#f0f9ff',
                border: '1px solid #bae6fd',
                borderRadius: '8px',
                marginBottom: '15px'
            }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '10px' }}>
                <Check size={18} color="#3b82f6" />
                <span style={{ fontWeight: '600', color: '#1e40af' }}>
                    Notificaciones activadas
                </span>
                </div>
                <p style={{ color: '#1e40af', fontSize: '14px', lineHeight: '1.5' }}>
                • Recibirás alertas con sonido y vibración<br/>
                • Funciona con el navegador cerrado<br/>
                • Notificaciones en tu bandeja del celular
                </p>
            </div>
            </div>
        ) : (
            <div>
            <div style={{ marginBottom: '20px' }}>
                <p style={{ color: '#6b7280', fontSize: '14px', lineHeight: '1.6', marginBottom: '15px' }}>
                Activa las notificaciones para recibir alertas inmediatas cuando haya preguntas nuevas. 
                Ganarás más dinero respondiendo rápido.
                </p>
                
                <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                padding: '12px',
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
                borderRadius: '8px',
                marginBottom: '10px'
                }}>
                <div style={{ fontSize: '24px' }}>⚡</div>
                <div>
                    <div style={{ fontWeight: '600', fontSize: '14px' }}>Respuestas más rápidas</div>
                    <div style={{ fontSize: '13px', color: '#6b7280' }}>Gana 0.3 Bs por cada respuesta</div>
                </div>
                </div>
            </div>
            
            <button
                onClick={handleEnableNotifications}
                disabled={loading || permission === 'denied'}
                style={{
                width: '100%',
                padding: '14px',
                background: permission === 'denied' ? '#9ca3af' : 'linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%)',
                color: 'white',
                border: 'none',
                borderRadius: '10px',
                fontWeight: '600',
                fontSize: '15px',
                cursor: permission === 'denied' ? 'not-allowed' : 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '10px',
                transition: 'opacity 0.2s',
                opacity: loading ? 0.7 : 1
                }}
            >
                {loading ? (
                <>
                    <div className="spinner" style={{ 
                    width: '20px', 
                    height: '20px', 
                    border: '2px solid rgba(255,255,255,0.3)',
                    borderTop: '2px solid white',
                    borderRadius: '50%',
                    animation: 'spin 1s linear infinite'
                    }}></div>
                    Procesando...
                </>
                ) : permission === 'denied' ? (
                <>
                    <BellOff size={18} />
                    Permiso bloqueado
                </>
                ) : (
                <>
                    <Zap size={18} />
                    Activar Notificaciones
                </>
                )}
            </button>
            
            {permission === 'denied' && (
                <div style={{
                marginTop: '15px',
                padding: '12px',
                background: '#fef3c7',
                border: '1px solid #fbbf24',
                borderRadius: '8px',
                fontSize: '13px',
                color: '#92400e'
                }}>
                <strong>⚠️ Has bloqueado las notificaciones</strong>
                <p style={{ marginTop: '5px' }}>
                    Para activarlas, ve a Configuración → Privacidad → Notificaciones del sitio y permite "YAhora?"
                </p>
                </div>
            )}
            </div>
        )}
        </div>
    );
}