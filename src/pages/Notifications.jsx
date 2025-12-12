// src/pages/Notifications.jsx
import React, { useState, useEffect } from 'react'
import { supabase } from '../lib/supabaseClient'
import { Bell, CheckCircle, XCircle, MessageSquare, Clock, DollarSign } from 'lucide-react'
import { Link } from 'react-router-dom'

export default function Notifications({ session }) {
    const [notifications, setNotifications] = useState([])
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        if (!session?.user?.id) return
        
        loadNotifications()
    }, [session])

    const loadNotifications = async () => {
        setLoading(true)
        try {
            const { data, error } = await supabase
                .from('notifications')
                .select('*')
                .eq('user_id', session.user.id)
                .order('created_at', { ascending: false })

            if (error) throw error
            
            setNotifications(data || [])
            
            // Marcar todas como leídas
            await supabase
                .from('notifications')
                .update({ read: true })
                .eq('user_id', session.user.id)
                .eq('read', false)
                
        } catch (error) {
            console.error('Error cargando notificaciones:', error)
        } finally {
            setLoading(false)
        }
    }

    const getIcon = (type) => {
        switch(type) {
            case 'payment_approved': return <CheckCircle className="text-green-500" size={24} />
            case 'payment_rejected': return <XCircle className="text-red-500" size={24} />
            case 'new_response': return <MessageSquare className="text-blue-500" size={24} />
            default: return <Bell className="text-purple-500" size={24} />
        }
    }

    const formatDate = (dateString) => {
        return new Date(dateString).toLocaleString('es-ES', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        })
    }

    if (!session) {
        return (
            <div className="container">
                <div className="text-center py-12">
                    <h2 className="text-2xl font-bold mb-4">Inicia sesión para ver tus notificaciones</h2>
                    <Link to="/login" className="button-primary">
                        Iniciar sesión
                    </Link>
                </div>
            </div>
        )
    }

    return (
        <div className="container">
            <div className="max-w-4xl mx-auto">
                <div className="flex items-center justify-between mb-8">
                    <h1 className="text-3xl font-bold">Notificaciones</h1>
                    <button
                        onClick={loadNotifications}
                        className="text-blue-600 hover:text-blue-800 text-sm font-medium"
                    >
                        Actualizar
                    </button>
                </div>

                {loading ? (
                    <div className="text-center py-12">
                        <div className="spinner mx-auto" style={{ width: '40px', height: '40px' }}></div>
                        <p className="text-gray-600 mt-3">Cargando notificaciones...</p>
                    </div>
                ) : notifications.length === 0 ? (
                    <div className="text-center py-16 bg-gray-50 rounded-xl">
                        <Bell size={48} className="mx-auto text-gray-300 mb-4" />
                        <h3 className="text-xl font-semibold text-gray-700 mb-2">No tienes notificaciones</h3>
                        <p className="text-gray-500">Aquí aparecerán las notificaciones sobre tus pagos y respuestas</p>
                    </div>
                ) : (
                    <div className="space-y-4">
                        {notifications.map(notification => (
                            <div key={notification.id} className="bg-white border rounded-xl p-6 shadow-sm hover:shadow-md transition-shadow">
                                <div className="flex items-start gap-4">
                                    <div className="mt-1">
                                        {getIcon(notification.type)}
                                    </div>
                                    <div className="flex-1">
                                        <div className="flex justify-between items-start">
                                            <h3 className="text-lg font-semibold text-gray-900">
                                                {notification.title}
                                            </h3>
                                            <span className="text-sm text-gray-500">
                                                {formatDate(notification.created_at)}
                                            </span>
                                        </div>
                                        <p className="text-gray-700 mt-2 mb-4">
                                            {notification.message}
                                        </p>
                                        
                                        {notification.data && (
                                            <div className="bg-gray-50 rounded-lg p-4">
                                                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                                    {notification.data.plan_type && (
                                                        <div>
                                                            <p className="text-xs text-gray-500">Plan</p>
                                                            <p className="font-medium">
                                                                {notification.data.plan_type === 'basic' ? 'Básico' :
                                                                 notification.data.plan_type === 'pro' ? 'Pro' :
                                                                 notification.data.plan_type === 'premium' ? 'Premium' :
                                                                 'Gratis'}
                                                            </p>
                                                        </div>
                                                    )}
                                                    {notification.data.amount && (
                                                        <div>
                                                            <p className="text-xs text-gray-500">Monto</p>
                                                            <p className="font-medium flex items-center gap-1">
                                                                <DollarSign size={14} />
                                                                {notification.data.amount} Bs
                                                            </p>
                                                        </div>
                                                    )}
                                                    {notification.data.response_time && (
                                                        <div>
                                                            <p className="text-xs text-gray-500">Tiempo de respuesta</p>
                                                            <p className="font-medium flex items-center gap-1">
                                                                <Clock size={14} />
                                                                {notification.data.response_time} min
                                                            </p>
                                                        </div>
                                                    )}
                                                    {notification.data.questions_granted && (
                                                        <div>
                                                            <p className="text-xs text-gray-500">Preguntas</p>
                                                            <p className="font-medium">
                                                                {notification.data.questions_granted === 999 ? 'Ilimitadas' : notification.data.questions_granted}
                                                            </p>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    )
}