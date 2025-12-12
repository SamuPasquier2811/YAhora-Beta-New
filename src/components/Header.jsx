import React, { useState, useEffect } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'
import { 
  MessageSquare, 
  History, 
  LogOut, 
  Bell,
  CheckCircle,
  XCircle,
  DollarSign,
  Clock,
  Sparkles,
  Zap,
  Crown,
  InfinityIcon
} from 'lucide-react'

export default function Header({ session }) {
    const navigate = useNavigate()
    const location = useLocation()
    const [notifications, setNotifications] = useState([])
    const [unreadCount, setUnreadCount] = useState(0)
    const [showNotifications, setShowNotifications] = useState(false)
    const [loading, setLoading] = useState(false)

    // Cargar notificaciones
    useEffect(() => {
        if (!session?.user?.id) {
            setNotifications([])
            setUnreadCount(0)
            return
        }

        loadNotifications()

        // Suscribirse a nuevas notificaciones en tiempo real
        const channel = supabase.channel(`notifications-${session.user.id}`)
            .on('postgres_changes', {
                event: 'INSERT',
                schema: 'public',
                table: 'notifications',
                filter: `user_id=eq.${session.user.id}`
            }, (payload) => {
                setNotifications(prev => [payload.new, ...prev])
                setUnreadCount(prev => prev + 1)
            })
            .subscribe()

        return () => {
            supabase.removeChannel(channel)
        }
    }, [session])

    const loadNotifications = async () => {
        if (!session?.user?.id) return
        
        setLoading(true)
        try {
            const { data, error } = await supabase
                .from('notifications')
                .select('*')
                .eq('user_id', session.user.id)
                .order('created_at', { ascending: false })
                .limit(20)

            if (error) throw error
            
            setNotifications(data || [])
            setUnreadCount(data?.filter(n => !n.read).length || 0)
        } catch (error) {
            console.error('Error cargando notificaciones:', error)
        } finally {
            setLoading(false)
        }
    }

    const handleLogout = async () => {
        await supabase.auth.signOut()
        navigate('/login')
    }

    const markAsRead = async (notificationId) => {
        try {
            await supabase
                .from('notifications')
                .update({ read: true })
                .eq('id', notificationId)

            setNotifications(prev => 
                prev.map(n => n.id === notificationId ? { ...n, read: true } : n)
            )
            setUnreadCount(prev => Math.max(0, prev - 1))
        } catch (error) {
            console.error('Error marcando como leída:', error)
        }
    }

    const markAllAsRead = async () => {
        if (!session?.user?.id || unreadCount === 0) return
        
        try {
            await supabase
                .from('notifications')
                .update({ read: true })
                .eq('user_id', session.user.id)
                .eq('read', false)

            setNotifications(prev => 
                prev.map(n => ({ ...n, read: true }))
            )
            setUnreadCount(0)
        } catch (error) {
            console.error('Error marcando todas como leídas:', error)
        }
    }

    // Función para obtener ícono según tipo de notificación
    const getNotificationIcon = (type) => {
        switch(type) {
            case 'payment_approved':
                return <CheckCircle size={18} className="text-green-500" />
            case 'payment_rejected':
                return <XCircle size={18} className="text-red-500" />
            case 'new_response':
                return <MessageSquare size={18} className="text-blue-500" />
            case 'system':
                return <Bell size={18} className="text-purple-500" />
            default:
                return <Bell size={18} className="text-gray-500" />
        }
    }

    // Formatear fecha
    const formatDate = (dateString) => {
        const date = new Date(dateString)
        const now = new Date()
        const diffMs = now - date
        const diffMins = Math.floor(diffMs / 60000)
        const diffHours = Math.floor(diffMs / 3600000)
        const diffDays = Math.floor(diffMs / 86400000)

        if (diffMins < 1) return 'Ahora mismo'
        if (diffMins < 60) return `Hace ${diffMins} min`
        if (diffHours < 24) return `Hace ${diffHours} h`
        if (diffDays < 7) return `Hace ${diffDays} d`
        return date.toLocaleDateString()
    }

    return (
        <header className="header">
            <div className="header-wrapper">
                {/* LOGO A LA IZQUIERDA */}
                <div className="header-left">
                    <Link to="/" className="logo">
                        <MessageSquare size={24} />
                        <span>YAhora?</span>
                    </Link>
                </div>

                {/* NAVEGACIÓN A LA DERECHA */}
                <nav className="header-right">
                    {!session ? (
                        <>
                            <Link 
                                to="/login" 
                                className={`header-link ${location.pathname === '/login' ? 'active' : ''}`}
                            >
                                Iniciar sesión
                            </Link>
                            <Link 
                                to="/register" 
                                className="header-button outline"
                            >
                                Registrarse
                            </Link>
                        </>
                    ) : (
                        <>
                            {/* BOTÓN DE NOTIFICACIONES */}
                            <div className="relative">
                                <button
                                    onClick={() => setShowNotifications(!showNotifications)}
                                    className="header-link relative"
                                >
                                    <Bell size={20} />
                                    {unreadCount > 0 && (
                                        <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center">
                                            {unreadCount > 9 ? '9+' : unreadCount}
                                        </span>
                                    )}
                                </button>

                                {/* DROPDOWN DE NOTIFICACIONES */}
                                {showNotifications && (
                                    <>
                                        <div 
                                            className="fixed inset-0 z-40"
                                            onClick={() => setShowNotifications(false)}
                                        />
                                        <div className="absolute right-0 mt-2 w-96 bg-white rounded-lg shadow-xl border z-50 max-h-96 overflow-hidden">
                                            <div className="p-4 border-b">
                                                <div className="flex justify-between items-center">
                                                    <h3 className="font-semibold">Notificaciones</h3>
                                                    {unreadCount > 0 && (
                                                        <button
                                                            onClick={markAllAsRead}
                                                            className="text-sm text-blue-600 hover:text-blue-800"
                                                        >
                                                            Marcar todas como leídas
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                            
                                            <div className="overflow-y-auto max-h-80">
                                                {loading ? (
                                                    <div className="p-8 text-center">
                                                        <div className="spinner mx-auto" style={{ width: '30px', height: '30px' }}></div>
                                                        <p className="text-gray-500 mt-2">Cargando...</p>
                                                    </div>
                                                ) : notifications.length === 0 ? (
                                                    <div className="p-8 text-center">
                                                        <Bell size={32} className="mx-auto text-gray-300 mb-3" />
                                                        <p className="text-gray-500">No tienes notificaciones</p>
                                                    </div>
                                                ) : (
                                                    <div>
                                                        {notifications.map(notification => (
                                                            <div
                                                                key={notification.id}
                                                                onClick={() => markAsRead(notification.id)}
                                                                className={`p-4 border-b hover:bg-gray-50 cursor-pointer transition-colors ${
                                                                    !notification.read ? 'bg-blue-50' : ''
                                                                }`}
                                                            >
                                                                <div className="flex items-start gap-3">
                                                                    <div className="mt-1">
                                                                        {getNotificationIcon(notification.type)}
                                                                    </div>
                                                                    <div className="flex-1">
                                                                        <div className="flex justify-between items-start">
                                                                            <h4 className="font-medium text-gray-900">
                                                                                {notification.title}
                                                                            </h4>
                                                                            <span className="text-xs text-gray-500">
                                                                                {formatDate(notification.created_at)}
                                                                            </span>
                                                                        </div>
                                                                        <p className="text-sm text-gray-600 mt-1">
                                                                            {notification.message}
                                                                        </p>
                                                                        
                                                                        {/* Información adicional del pago */}
                                                                        {notification.data && (
                                                                            <div className="mt-2 text-xs">
                                                                                {notification.data.plan_type && (
                                                                                    <div className="flex items-center gap-2 text-gray-700">
                                                                                        {notification.data.plan_type === 'basic' && <Zap size={12} />}
                                                                                        {notification.data.plan_type === 'pro' && <Crown size={12} />}
                                                                                        {notification.data.plan_type === 'premium' && <InfinityIcon size={12} />}
                                                                                        <span>
                                                                                            Plan: {notification.data.plan_type === 'basic' ? 'Básico' :
                                                                                                  notification.data.plan_type === 'pro' ? 'Pro' :
                                                                                                  'Premium'}
                                                                                        </span>
                                                                                    </div>
                                                                                )}
                                                                                {notification.data.amount && (
                                                                                    <div className="flex items-center gap-2 text-gray-700 mt-1">
                                                                                        <DollarSign size={12} />
                                                                                        <span>Monto: {notification.data.amount} Bs</span>
                                                                                    </div>
                                                                                )}
                                                                                {notification.data.response_time && (
                                                                                    <div className="flex items-center gap-2 text-gray-700 mt-1">
                                                                                        <Clock size={12} />
                                                                                        <span>Respuestas en {notification.data.response_time} min</span>
                                                                                    </div>
                                                                                )}
                                                                            </div>
                                                                        )}
                                                                    </div>
                                                                    {!notification.read && (
                                                                        <div className="w-2 h-2 bg-blue-500 rounded-full mt-2"></div>
                                                                    )}
                                                                </div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                )}
                                            </div>
                                            
                                            {notifications.length > 0 && (
                                                <div className="p-3 border-t text-center">
                                                    <Link
                                                        to="/notifications"
                                                        className="text-sm text-blue-600 hover:text-blue-800"
                                                        onClick={() => setShowNotifications(false)}
                                                    >
                                                        Ver todas las notificaciones
                                                    </Link>
                                                </div>
                                            )}
                                        </div>
                                    </>
                                )}
                            </div>

                            <Link 
                                to="/profile" 
                                className={`header-link ${location.pathname === '/profile' ? 'active' : ''}`}
                            >
                                <History size={18} />
                                <span>Mis Preguntas</span>
                            </Link>
                            <button 
                                className="header-button"
                                onClick={handleLogout}
                            >
                                <LogOut size={18} />
                                <span>Salir</span>
                            </button>
                        </>
                    )}
                </nav>
            </div>
        </header>
    )
}