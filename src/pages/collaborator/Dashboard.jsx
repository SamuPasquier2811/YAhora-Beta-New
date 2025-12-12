import React, { useState, useEffect, useRef } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { useNavigate } from 'react-router-dom'
import { 
    MessageSquare, DollarSign, Clock, TrendingUp, 
    LogOut, User, BarChart3, Zap,
    Volume2, Bell // Iconos agregados
} from 'lucide-react'
import QuestionsPool from './QuestionsPool'
import MyResponses from './MyResponses'
import Earnings from './Earnings'
import NotificationsManager from '../../components/NotificationsManager'

export default function CollaboratorDashboard() {
    const [collaborator, setCollaborator] = useState(null)
    const [loading, setLoading] = useState(true)
    const [activeTab, setActiveTab] = useState('questions')
    const [newQuestionAlert, setNewQuestionAlert] = useState(0)
    const [showAlert, setShowAlert] = useState(false)
    const navigate = useNavigate()
    
    // REF para el sonido - AHORA EN EL DASHBOARD PRINCIPAL
    const audioRef = useRef(null)

    // Función para reproducir sonido - AHORA EN EL DASHBOARD
    const playNotificationSound = () => {
        try {
            if (audioRef.current) {
                audioRef.current.currentTime = 0 // Reiniciar al inicio
                audioRef.current.volume = 0.5 // Volumen al 50%
                const playPromise = audioRef.current.play()
                
                if (playPromise !== undefined) {
                    playPromise.catch(e => {
                        console.log('⚠️ No se pudo reproducir sonido automáticamente:', e.message)
                        // Si falla por política de autoplay, mostrar botón para activar
                        document.addEventListener('click', () => {
                            audioRef.current.play().catch(() => {})
                        }, { once: true })
                    })
                }
            }
        } catch (error) {
            console.log('Error reproduciendo sonido:', error)
        }
    }

    // Inicializar el sonido - AHORA EN EL DASHBOARD
    useEffect(() => {
        audioRef.current = new Audio('/not.mp3')
        audioRef.current.preload = 'auto'
        
        return () => {
            if (audioRef.current) {
                audioRef.current.pause()
                audioRef.current = null
            }
        }
    }, [])

    // SUSCRIPCIÓN GLOBAL a nuevas preguntas - AHORA EN EL DASHBOARD
    useEffect(() => {
        if (!collaborator) return
        
        console.log('🎯 Iniciando suscripción global a nuevas preguntas...')
        
        const channel = supabase.channel('global-new-questions')
            .on('postgres_changes', {
                event: 'INSERT',
                schema: 'public',
                table: 'questions',
                filter: 'status=eq.pending'
            }, async (payload) => {
                console.log('🔔 [GLOBAL] Nueva pregunta detectada:', payload.new.id)
                
                // 1. Reproducir sonido de notificación (GLOBAL)
                playNotificationSound()
                
                // 2. Mostrar alerta visual
                setNewQuestionAlert(prev => prev + 1)
                setShowAlert(true)
                
                // 3. Ocultar alerta después de 5 segundos
                setTimeout(() => {
                    setShowAlert(false)
                }, 5000)
            })
            .subscribe((status) => {
                console.log('📡 Estado suscripción global:', status)
            })

        return () => {
            supabase.removeChannel(channel)
        }
    }, [collaborator]) // Depende de que el colaborador esté cargado

    // Función para probar el sonido manualmente
    const testSound = () => {
        playNotificationSound()
        alert('🔊 Probando sonido de notificación')
    }

    useEffect(() => {
        const fetchCollaboratorData = async () => {
            try {
                const { data: { user } } = await supabase.auth.getUser()
                if (!user) {
                    navigate('/collaborator/login')
                    return
                }

                const { data: collabData, error } = await supabase
                    .from('collaborators')
                    .select('*')
                    .eq('auth_user_id', user.id)
                    .single()

                if (error || !collabData) {
                    await supabase.auth.signOut()
                    navigate('/collaborator/login')
                    return
                }

                setCollaborator(collabData)
                
                // Actualizar último activo
                await supabase
                    .from('collaborators')
                    .update({ last_active: new Date().toISOString() })
                    .eq('id', collabData.id)

            } catch (error) {
                console.error('Error:', error)
                navigate('/collaborator/login')
            } finally {
                setLoading(false)
            }
        }

        fetchCollaboratorData()
    }, [navigate])

    const handleLogout = async () => {
        await supabase.auth.signOut()
        navigate('/collaborator/login')
    }

    if (loading) {
        return (
            <div style={{
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                height: '100vh'
            }}>
                <div className="spinner" style={{ width: '50px', height: '50px' }}></div>
            </div>
        )
    }

    if (!collaborator) return null

    return (
        <div className="container">
            {/* ALERTA GLOBAL DE NUEVA PREGUNTA - VISIBLE EN TODAS LAS PESTAÑAS */}
            {showAlert && (
                <div style={{
                    position: 'fixed',
                    top: '20px',
                    right: '20px',
                    background: 'linear-gradient(135deg, #10b981 0%, #34d399 100%)',
                    color: 'white',
                    padding: '12px 20px',
                    borderRadius: '10px',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
                    zIndex: 9999,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    animation: 'slideIn 0.3s ease',
                    cursor: 'pointer'
                }}
                onClick={() => setShowAlert(false)}
                onMouseEnter={e => e.currentTarget.style.opacity = '0.9'}
                onMouseLeave={e => e.currentTarget.style.opacity = '1'}
                >
                    <div style={{
                        width: '24px',
                        height: '24px',
                        background: 'white',
                        borderRadius: '50%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: '#10b981',
                        fontWeight: 'bold',
                        animation: 'pulse 1s infinite'
                    }}>
                        <Bell size={14} />
                    </div>
                    <div>
                        <div style={{ fontWeight: 'bold', fontSize: '14px' }}>
                            ¡Nueva pregunta disponible!
                        </div>
                        <div style={{ fontSize: '12px', opacity: 0.9 }}>
                            {newQuestionAlert === 1 
                                ? 'Hay 1 nueva pregunta esperando respuesta' 
                                : `Hay ${newQuestionAlert} nuevas preguntas`
                            }
                        </div>
                    </div>
                    <button
                        style={{
                            background: 'transparent',
                            border: 'none',
                            color: 'white',
                            cursor: 'pointer',
                            marginLeft: '10px',
                            padding: '4px'
                        }}
                        onClick={(e) => {
                            e.stopPropagation()
                            setShowAlert(false)
                            // Ir a la pestaña de preguntas si no está ahí
                            if (activeTab !== 'questions') {
                                setActiveTab('questions')
                            }
                        }}
                    >
                        ✕
                    </button>
                </div>
            )}

            {/* HEADER DEL PANEL */}
            <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '20px 0',
                borderBottom: '1px solid var(--border)',
                marginBottom: '30px'
            }}>
                <div>
                    <h1 style={{ fontSize: '28px', fontWeight: '700', color: 'var(--accent)' }}>
                        Panel Colaborador
                    </h1>
                    <p style={{ color: 'var(--text-light)', marginTop: '5px' }}>
                        Hola, <strong>{collaborator.name}</strong> • {collaborator.role}
                    </p>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
                    {/* BOTÓN PARA PROBAR SONIDO - AHORA EN EL HEADER */}
                    <button
                        onClick={testSound}
                        style={{
                            padding: '8px 16px',
                            background: '#f0f9ff',
                            border: '1px solid #bae6fd',
                            borderRadius: '8px',
                            color: '#0369a1',
                            fontWeight: '500',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '6px',
                            fontSize: '14px'
                        }}
                        title="Probar sonido de notificación"
                    >
                        <Volume2 size={16} />
                        Probar sonido
                    </button>
                    
                    <div style={{ textAlign: 'right' }}>
                        <div style={{ fontSize: '24px', fontWeight: '700', color: '#10b981' }}>
                            {collaborator.earnings_pending.toFixed(2)} Bs
                        </div>
                        <div style={{ fontSize: '14px', color: 'var(--text-light)' }}>
                            Ganancias pendientes
                        </div>
                    </div>
                    
                    <button
                        onClick={handleLogout}
                        style={{
                            padding: '10px 20px',
                            border: '1px solid var(--border)',
                            borderRadius: '10px',
                            background: 'white',
                            color: 'var(--text)',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px'
                        }}
                    >
                        <LogOut size={18} />
                        Salir
                    </button>
                </div>
            </div>

            {/* ESTADÍSTICAS RÁPIDAS */}
            <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                gap: '20px',
                marginBottom: '40px'
            }}>
                <div className="card">
                    <div className="card-content" style={{ padding: '20px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                            <div style={{
                                width: '50px',
                                height: '50px',
                                background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                                borderRadius: '12px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center'
                            }}>
                                <MessageSquare size={24} color="white" />
                            </div>
                            <div>
                                <div style={{ fontSize: '28px', fontWeight: '700' }}>
                                    {collaborator.total_responses || 0}
                                </div>
                                <div style={{ fontSize: '14px', color: 'var(--text-light)' }}>
                                    Respuestas
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="card">
                    <div className="card-content" style={{ padding: '20px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                            <div style={{
                                width: '50px',
                                height: '50px',
                                background: 'linear-gradient(135deg, #10b981 0%, #34d399 100%)',
                                borderRadius: '12px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center'
                            }}>
                                <DollarSign size={24} color="white" />
                            </div>
                            <div>
                                <div style={{ fontSize: '28px', fontWeight: '700', color: '#10b981' }}>
                                    {collaborator.earnings_paid?.toFixed(2) || '0.00'} Bs
                                </div>
                                <div style={{ fontSize: '14px', color: 'var(--text-light)' }}>
                                    Pagado
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="card">
                    <div className="card-content" style={{ padding: '20px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                            <div style={{
                                width: '50px',
                                height: '50px',
                                background: 'linear-gradient(135deg, #f59e0b 0%, #fbbf24 100%)',
                                borderRadius: '12px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center'
                            }}>
                                <TrendingUp size={24} color="white" />
                            </div>
                            <div>
                                <div style={{ fontSize: '28px', fontWeight: '700' }}>
                                    {collaborator.rating?.toFixed(1) || '5.0'}/5
                                </div>
                                <div style={{ fontSize: '14px', color: 'var(--text-light)' }}>
                                    Calificación
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="card">
                    <div className="card-content" style={{ padding: '20px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                            <div style={{
                                width: '50px',
                                height: '50px',
                                background: 'linear-gradient(135deg, #8b5cf6 0%, #a78bfa 100%)',
                                borderRadius: '12px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center'
                            }}>
                                <Zap size={24} color="white" />
                            </div>
                            <div>
                                <div style={{ fontSize: '28px', fontWeight: '700' }}>
                                    0.3 Bs
                                </div>
                                <div style={{ fontSize: '14px', color: 'var(--text-light)' }}>
                                    Por respuesta
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* PESTAÑAS PRINCIPALES */}
            <NotificationsManager collaboratorId={collaborator.id} />
            <div style={{ marginBottom: '30px' }}>
                <div style={{
                    display: 'flex',
                    gap: '10px',
                    borderBottom: '1px solid var(--border)',
                    paddingBottom: '10px'
                }}>
                    <button
                        onClick={() => setActiveTab('questions')}
                        style={{
                            padding: '12px 24px',
                            border: 'none',
                            background: activeTab === 'questions' ? 'var(--accent)' : 'transparent',
                            color: activeTab === 'questions' ? 'white' : 'var(--text)',
                            borderRadius: '8px',
                            cursor: 'pointer',
                            fontWeight: '600',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px'
                        }}
                    >
                        <MessageSquare size={18} />
                        Preguntas Pendientes
                        {newQuestionAlert > 0 && activeTab !== 'questions' && (
                            <span style={{
                                background: '#ef4444',
                                color: 'white',
                                borderRadius: '50%',
                                width: '20px',
                                height: '20px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontSize: '12px',
                                fontWeight: 'bold'
                            }}>
                                {newQuestionAlert}
                            </span>
                        )}
                    </button>

                    <button
                        onClick={() => setActiveTab('responses')}
                        style={{
                            padding: '12px 24px',
                            border: 'none',
                            background: activeTab === 'responses' ? 'var(--accent)' : 'transparent',
                            color: activeTab === 'responses' ? 'white' : 'var(--text)',
                            borderRadius: '8px',
                            cursor: 'pointer',
                            fontWeight: '600',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px'
                        }}
                    >
                        <Clock size={18} />
                        Mis Respuestas
                    </button>

                    <button
                        onClick={() => setActiveTab('earnings')}
                        style={{
                            padding: '12px 24px',
                            border: 'none',
                            background: activeTab === 'earnings' ? 'var(--accent)' : 'transparent',
                            color: activeTab === 'earnings' ? 'white' : 'var(--text)',
                            borderRadius: '8px',
                            cursor: 'pointer',
                            fontWeight: '600',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px'
                        }}
                    >
                        <DollarSign size={18} />
                        Ganancias
                    </button>

                    <button
                        onClick={() => setActiveTab('profile')}
                        style={{
                            padding: '12px 24px',
                            border: 'none',
                            background: activeTab === 'profile' ? 'var(--accent)' : 'transparent',
                            color: activeTab === 'profile' ? 'white' : 'var(--text)',
                            borderRadius: '8px',
                            cursor: 'pointer',
                            fontWeight: '600',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px'
                        }}
                    >
                        <User size={18} />
                        Mi Perfil
                    </button>
                </div>
            </div>

            {/* CONTENIDO DE LA PESTAÑA ACTIVA */}
            <div className="card">
                <div className="card-content">
                    {activeTab === 'questions' && (
                        <QuestionsPool 
                            collaboratorId={collaborator.id} 
                            // Pasar función para limpiar alertas cuando se seleccione una pregunta
                            onSelectQuestion={() => setNewQuestionAlert(0)}
                        />
                    )}
                    
                    {activeTab === 'responses' && (
                        <MyResponses collaboratorId={collaborator.id} />
                    )}
                    
                    {activeTab === 'earnings' && (
                        <Earnings collaboratorId={collaborator.id} />
                    )}
                    
                    {activeTab === 'profile' && (
                        <div>
                            <h3 style={{ fontSize: '20px', fontWeight: '600', marginBottom: '20px' }}>
                                Mi Perfil
                            </h3>
                            <div style={{ display: 'grid', gap: '20px' }}>
                                <div>
                                    <label style={{ display: 'block', marginBottom: '8px', fontWeight: '500' }}>
                                        Nombre completo
                                    </label>
                                    <input
                                        type="text"
                                        value={collaborator.name}
                                        readOnly
                                        style={{
                                            width: '100%',
                                            padding: '12px',
                                            border: '1px solid var(--border)',
                                            borderRadius: '8px',
                                            background: '#f9fafb'
                                        }}
                                    />
                                </div>
                                
                                <div>
                                    <label style={{ display: 'block', marginBottom: '8px', fontWeight: '500' }}>
                                        Especialización
                                    </label>
                                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                                        {collaborator.specialization?.map((spec, index) => (
                                            <span key={index} style={{
                                                padding: '6px 12px',
                                                background: 'var(--accent)',
                                                color: 'white',
                                                borderRadius: '20px',
                                                fontSize: '14px'
                                            }}>
                                                {spec}
                                            </span>
                                        )) || 'No especificado'}
                                    </div>
                                </div>
                                
                                <div>
                                    <label style={{ display: 'block', marginBottom: '8px', fontWeight: '500' }}>
                                        Última actividad
                                    </label>
                                    <div style={{ color: 'var(--text-light)' }}>
                                        {collaborator.last_active 
                                            ? new Date(collaborator.last_active).toLocaleString()
                                            : 'Nunca'
                                        }
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            <style>{`
                @keyframes pulse {
                    0% { opacity: 1; }
                    50% { opacity: 0.5; }
                    100% { opacity: 1; }
                }
                
                @keyframes slideIn {
                    from {
                        transform: translateX(100%);
                        opacity: 0;
                    }
                    to {
                        transform: translateX(0);
                        opacity: 1;
                    }
                }
            `}</style>
        </div>
    )
}