import React, { useState, useEffect, useRef } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { 
    MessageSquare, Clock, CheckCircle, AlertCircle, 
    AlertTriangle, Image as ImageIcon, ExternalLink,
    Volume2 // Nuevo icono para sonido
} from 'lucide-react'

export default function QuestionsPool({ collaboratorId }) {
    const [questions, setQuestions] = useState([])
    const [selectedQuestion, setSelectedQuestion] = useState(null)
    const [selectedQuestionDetails, setSelectedQuestionDetails] = useState(null)
    const [responseText, setResponseText] = useState('')
    const [loading, setLoading] = useState(true)
    const [sending, setSending] = useState(false)
    const [lastRefresh, setLastRefresh] = useState(Date.now())
    const [newQuestionAlert, setNewQuestionAlert] = useState(0)
    
    // REF para el sonido
    const audioRef = useRef(null)

    // Función para calcular tiempo restante
    const calculateTimeLeft = (expiresAt) => {
        const now = new Date()
        const expires = new Date(expiresAt)
        const diffMs = expires - now
        return Math.max(0, Math.floor(diffMs / 1000))
    }

    // Función para reproducir sonido
    const playNotificationSound = () => {
        try {
            if (audioRef.current) {
                audioRef.current.currentTime = 0 // Reiniciar al inicio
                audioRef.current.volume = 0.4 // Volumen al 40%
                audioRef.current.play().catch(e => {
                    console.log('⚠️ No se pudo reproducir sonido automáticamente:', e.message)
                })
            }
        } catch (error) {
            console.log('Error reproduciendo sonido:', error)
        }
    }

    // Inicializar el sonido
    useEffect(() => {
        // Crear el elemento de audio
        audioRef.current = new Audio('/not.mp3')
        audioRef.current.preload = 'auto'
        
        return () => {
            // Limpiar al desmontar
            if (audioRef.current) {
                audioRef.current.pause()
                audioRef.current = null
            }
        }
    }, [])

    // Cargar DETALLES COMPLETOS de una pregunta (incluyendo attachments)
    const loadQuestionDetails = async (questionId) => {
        try {
            const { data, error } = await supabase
                .from('questions')
                .select('*')
                .eq('id', questionId)
                .single()

            if (error) throw error
            return data
        } catch (error) {
            console.error('Error cargando detalles:', error)
            return null
        }
    }

    // Función para cargar preguntas
    const fetchQuestions = async () => {
        setLoading(true)
        try {
            const now = new Date().toISOString()
            
            const { data, error } = await supabase
                .from('questions')
                .select('id, body, category, created_at, expires_at, status, response_time_minutes, attachments')
                .eq('status', 'pending')
                .gt('expires_at', now)
                .order('created_at', { ascending: true })
                .limit(20)

            if (error) {
                console.error('Error en consulta:', error)
                throw error
            }
            
            const questionsWithTime = (data || []).map(q => ({
                ...q,
                timeLeft: calculateTimeLeft(q.expires_at),
                response_time_minutes: q.response_time_minutes || 7,
                hasImages: q.attachments && q.attachments.length > 0
            }))
            
            setQuestions(questionsWithTime)
            setLastRefresh(Date.now())
            
        } catch (error) {
            console.error('Error cargando preguntas:', error)
            setQuestions(prev => 
                prev.map(q => ({
                    ...q,
                    timeLeft: calculateTimeLeft(q.expires_at)
                })).filter(q => q.timeLeft > 0 && q.status === 'pending')
            )
        } finally {
            setLoading(false)
        }
    }

    // Manejar selección de pregunta
    const handleSelectQuestion = async (question) => {
        setSelectedQuestion(question)
        
        // Cargar detalles completos de la pregunta
        const details = await loadQuestionDetails(question.id)
        setSelectedQuestionDetails(details)
        
        // Scroll suave al formulario de respuesta
        setTimeout(() => {
            document.querySelector('.response-form')?.scrollIntoView({ 
                behavior: 'smooth', 
                block: 'start' 
            })
        }, 100)
    }

    // Cargar preguntas inicialmente y configurar polling
    useEffect(() => {
        fetchQuestions()

        // Polling cada 10 segundos para mantener sincronizado
        const pollInterval = setInterval(fetchQuestions, 10000)

        // Suscripción en tiempo real SOLO para nuevas preguntas
        const channel = supabase.channel('questions-pool-live')
            .on('postgres_changes', {
                event: 'INSERT',
                schema: 'public',
                table: 'questions',
                filter: 'status=eq.pending'
            }, async (payload) => {
                const newQuestion = payload.new
                const timeLeft = calculateTimeLeft(newQuestion.expires_at)
                
                // Solo agregar si no está expirada
                if (timeLeft > 0) {
                    console.log('🔔 Nueva pregunta detectada:', newQuestion.id)
                    
                    // 1. Reproducir sonido de notificación
                    playNotificationSound()
                    
                    // 2. Mostrar alerta visual
                    setNewQuestionAlert(prev => prev + 1)
                    
                    // 3. Ocultar alerta después de 5 segundos
                    setTimeout(() => {
                        setNewQuestionAlert(prev => Math.max(0, prev - 1))
                    }, 5000)
                    
                    // 4. Agregar pregunta a la lista
                    setQuestions(prev => {
                        // Evitar duplicados
                        if (prev.some(q => q.id === newQuestion.id)) return prev
                        return [{
                            ...newQuestion,
                            timeLeft,
                            hasImages: newQuestion.attachments && newQuestion.attachments.length > 0,
                            response_time_minutes: newQuestion.response_time_minutes || 7
                        }, ...prev]
                    })
                }
            })
            .on('postgres_changes', {
                event: 'UPDATE',
                schema: 'public',
                table: 'questions'
            }, (payload) => {
                // Si cambió a answered o expired, removerla inmediatamente
                if (payload.new.status !== 'pending') {
                    setQuestions(prev => prev.filter(q => q.id !== payload.new.id))
                    if (selectedQuestion?.id === payload.new.id) {
                        setSelectedQuestion(null)
                        setSelectedQuestionDetails(null)
                        setResponseText('')
                    }
                } else {
                    // Actualizar si sigue pending
                    setQuestions(prev => 
                        prev.map(q => q.id === payload.new.id ? {
                            ...payload.new,
                            timeLeft: calculateTimeLeft(payload.new.expires_at),
                            hasImages: payload.new.attachments && payload.new.attachments.length > 0,
                            response_time_minutes: payload.new.response_time_minutes || 7
                        } : q)
                    )
                }
            })
            .subscribe()

        return () => {
            clearInterval(pollInterval)
            supabase.removeChannel(channel)
        }
    }, [])

    // Temporizador para actualizar contadores cada segundo
    useEffect(() => {
        const timer = setInterval(() => {
            setQuestions(prev => 
                prev.map(q => ({
                    ...q,
                    timeLeft: calculateTimeLeft(q.expires_at)
                })).filter(q => q.timeLeft > 0 && q.status === 'pending')
            )
        }, 1000)

        return () => clearInterval(timer)
    }, [])

    const handleRespond = async () => {
        if (!selectedQuestion || !responseText.trim()) return

        // Validar tiempo
        const timeLeft = calculateTimeLeft(selectedQuestion.expires_at)
        if (timeLeft <= 0) {
            alert('❌ Esta pregunta ya expiró.')
            setQuestions(prev => prev.filter(q => q.id !== selectedQuestion.id))
            setSelectedQuestion(null)
            setSelectedQuestionDetails(null)
            return
        }

        setSending(true)
        try {
            // 1. Obtener nombre del colaborador
            const { data: collaboratorData, error: collabError } = await supabase
                .from('collaborators')
                .select('name, total_responses, earnings_pending')
                .eq('id', collaboratorId)
                .single()
            
            if (collabError) throw collabError

            // 2. Calcular tiempo de respuesta
            const responseTimeSeconds = Math.min(
                Math.floor((new Date() - new Date(selectedQuestion.created_at)) / 1000),
                420 // Máximo 7 minutos
            )

            // 3. Insertar respuesta
            const responseData = {
                question_id: selectedQuestion.id,
                collaborator_id: collaboratorId,
                collaborator_name: collaboratorData.name,
                body: responseText.trim(),
                earnings: 0.3,
                response_time_seconds: responseTimeSeconds,
                created_at: new Date().toISOString()
            }

            const { data: response, error: responseError } = await supabase
                .from('responses')
                .insert([responseData])
                .select()
                .single()

            if (responseError) throw responseError

            // 4. Marcar pregunta como respondida
            const { error: updateError } = await supabase
                .from('questions')
                .update({ 
                    status: 'answered',
                    updated_at: new Date().toISOString()
                })
                .eq('id', selectedQuestion.id)

            if (updateError) throw updateError

            // 5. Actualizar estadísticas del colaborador
            const newTotalResponses = (collaboratorData.total_responses || 0) + 1
            const newEarningsPending = (collaboratorData.earnings_pending || 0) + 0.3
            
            await supabase
                .from('collaborators')
                .update({
                    total_responses: newTotalResponses,
                    earnings_pending: newEarningsPending,
                    last_active: new Date().toISOString()
                })
                .eq('id', collaboratorId)

            // 6. Limpiar y actualizar ESTADO LOCAL INMEDIATAMENTE
            setQuestions(prev => prev.filter(q => q.id !== selectedQuestion.id))
            setSelectedQuestion(null)
            setSelectedQuestionDetails(null)
            setResponseText('')
            
            alert(`✅ Respuesta enviada en ${responseTimeSeconds}s. +0.3 Bs (Total: ${newEarningsPending.toFixed(2)} Bs pendientes)`)

        } catch (error) {
            console.error('Error completo:', error)
            alert(`❌ Error: ${error.message}`)
        } finally {
            setSending(false)
        }
    }

    const formatTime = (seconds) => {
        if (seconds <= 0) return '00:00'
        const mins = Math.floor(seconds / 60)
        const secs = seconds % 60
        return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
    }

    // Función para probar el sonido manualmente
    const testSound = () => {
        playNotificationSound()
        alert('🔊 Probando sonido de notificación')
    }

    return (
        <div>
            {/* ALERTA DE NUEVA PREGUNTA */}
            {newQuestionAlert > 0 && (
                <div style={{
                    position: 'fixed',
                    top: '20px',
                    right: '20px',
                    background: 'linear-gradient(135deg, #10b981 0%, #34d399 100%)',
                    color: 'white',
                    padding: '12px 20px',
                    borderRadius: '10px',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
                    zIndex: 1000,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    animation: 'slideIn 0.3s ease',
                    cursor: 'pointer'
                }}
                onClick={() => setNewQuestionAlert(0)}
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
                        {newQuestionAlert}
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
                            setNewQuestionAlert(0)
                        }}
                    >
                        ✕
                    </button>
                </div>
            )}

            <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '24px'
            }}>
                <div>
                    <h3 style={{ fontSize: '20px', fontWeight: '600' }}>
                        Preguntas Pendientes
                    </h3>
                    <div style={{ fontSize: '14px', color: 'var(--text-light)', marginTop: '4px' }}>
                        Última actualización: {new Date(lastRefresh).toLocaleTimeString()}
                    </div>
                </div>
                
                <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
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
                    
                    <div style={{
                        padding: '8px 16px',
                        background: '#f0f9ff',
                        border: '1px solid #bae6fd',
                        borderRadius: '20px',
                        fontSize: '14px',
                        color: '#0369a1',
                        fontWeight: '500'
                    }}>
                        {questions.filter(q => q.timeLeft > 0).length} preguntas activas
                    </div>
                </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
                {/* LISTA DE PREGUNTAS */}
                <div>
                    <div style={{
                        background: 'white',
                        border: '1px solid var(--border)',
                        borderRadius: '12px',
                        maxHeight: '500px',
                        overflowY: 'auto'
                    }}>
                        {loading ? (
                            <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-light)' }}>
                                <div className="spinner" style={{ width: '30px', height: '30px', margin: '0 auto 16px' }}></div>
                                Cargando preguntas...
                            </div>
                        ) : questions.length === 0 ? (
                            <div style={{ padding: '40px', textAlign: 'center' }}>
                                <MessageSquare size={48} color="var(--text-light)" style={{ marginBottom: '16px' }} />
                                <div style={{ color: 'var(--text-light)', marginBottom: '8px' }}>
                                    No hay preguntas pendientes
                                </div>
                                <div style={{ fontSize: '14px', color: 'var(--text-light)' }}>
                                    Las nuevas preguntas aparecerán aquí automáticamente
                                </div>
                            </div>
                        ) : (
                            questions.map(question => {
                                const isExpired = question.timeLeft <= 0
                                const isSelected = selectedQuestion?.id === question.id
                                const hasImages = question.hasImages
                                
                                return (
                                    <div
                                        key={question.id}
                                        onClick={() => !isExpired && handleSelectQuestion(question)}
                                        style={{
                                            padding: '20px',
                                            borderBottom: '1px solid var(--border)',
                                            cursor: isExpired ? 'not-allowed' : 'pointer',
                                            transition: 'all 0.2s ease',
                                            background: isSelected ? 'rgba(79, 70, 229, 0.05)' : 
                                                       isExpired ? 'rgba(239, 68, 68, 0.05)' : 'white',
                                            borderLeft: isSelected ? '4px solid var(--accent)' : 
                                                       isExpired ? '4px solid #ef4444' : '4px solid transparent',
                                            opacity: isExpired ? 0.6 : 1
                                        }}
                                    >
                                        <div style={{ 
                                            display: 'flex', 
                                            justifyContent: 'space-between',
                                            alignItems: 'flex-start',
                                            marginBottom: '12px'
                                        }}>
                                            <div style={{
                                                padding: '4px 12px',
                                                background: isExpired ? '#fecaca' : '#f3f4f6',
                                                borderRadius: '20px',
                                                fontSize: '12px',
                                                fontWeight: '500',
                                                color: isExpired ? '#991b1b' : 'inherit'
                                            }}>
                                                {question.category || 'General'}
                                            </div>
                                            
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                {hasImages && (
                                                    <div style={{
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        gap: '4px',
                                                        fontSize: '12px',
                                                        color: '#3b82f6'
                                                    }}>
                                                        <ImageIcon size={12} />
                                                        <span>Con imágenes</span>
                                                    </div>
                                                )}
                                                
                                                <div style={{
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    gap: '6px',
                                                    fontSize: '12px',
                                                    color: isExpired ? '#ef4444' : 'var(--text-light)'
                                                }}>
                                                    {isExpired ? (
                                                        <AlertTriangle size={12} />
                                                    ) : (
                                                        <Clock size={12} />
                                                    )}
                                                    {isExpired ? 'Expirada' : formatTime(question.timeLeft)}
                                                </div>
                                            </div>
                                        </div>
                                        
                                        <div style={{
                                            fontSize: '15px',
                                            lineHeight: '1.5',
                                            color: isExpired ? '#6b7280' : 'var(--text)',
                                            marginBottom: '12px'
                                        }}>
                                            {question.body.length > 120 
                                                ? `${question.body.substring(0, 120)}...` 
                                                : question.body
                                            }
                                        </div>
                                        
                                        <div style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '8px'
                                        }}>
                                            <div style={{
                                                width: '8px',
                                                height: '8px',
                                                borderRadius: '50%',
                                                background: isExpired ? '#ef4444' : '#10b981',
                                                animation: isExpired ? 'none' : 'pulse 2s infinite'
                                            }} />
                                            <span style={{ 
                                                fontSize: '12px', 
                                                color: isExpired ? '#ef4444' : '#10b981'
                                            }}>
                                                {isExpired ? 'Expirada • 0 Bs' : 'Disponible • 0.3 Bs'}
                                            </span>
                                        </div>
                                    </div>
                                )
                            })
                        )}
                    </div>
                </div>

                {/* FORMULARIO DE RESPUESTA CON IMÁGENES */}
                <div className="response-form">
                    {selectedQuestion ? (
                        <div style={{
                            background: 'white',
                            border: '1px solid var(--border)',
                            borderRadius: '12px',
                            padding: '24px',
                            height: '100%',
                            display: 'flex',
                            flexDirection: 'column'
                        }}>
                            <div style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                marginBottom: '16px'
                            }}>
                                <h4 style={{
                                    fontSize: '16px',
                                    fontWeight: '600',
                                    color: 'var(--accent)'
                                }}>
                                    Responder pregunta
                                </h4>
                                
                                <div style={{
                                    padding: '6px 12px',
                                    background: calculateTimeLeft(selectedQuestion.expires_at) > 60 ? '#10b981' : 
                                               calculateTimeLeft(selectedQuestion.expires_at) > 0 ? '#f59e0b' : '#ef4444',
                                    color: 'white',
                                    borderRadius: '20px',
                                    fontSize: '14px',
                                    fontWeight: '600'
                                }}>
                                    {formatTime(calculateTimeLeft(selectedQuestion.expires_at))}
                                </div>
                            </div>
                            
                            {/* PREGUNTA COMPLETA */}
                            <div style={{
                                padding: '16px',
                                background: '#f8fafc',
                                border: '1px solid #e2e8f0',
                                borderRadius: '8px',
                                marginBottom: '20px',
                                fontSize: '15px',
                                lineHeight: '1.6',
                                flexGrow: 0
                            }}>
                                <strong style={{ display: 'block', marginBottom: '8px' }}>
                                    Pregunta completa:
                                </strong>
                                <div style={{ marginBottom: selectedQuestionDetails?.attachments ? '16px' : '0' }}>
                                    {selectedQuestion.body}
                                </div>
                                
                                {/* IMÁGENES ADJUNTAS A LA PREGUNTA */}
                                {selectedQuestionDetails?.attachments && selectedQuestionDetails.attachments.length > 0 && (
                                    <div style={{ 
                                        marginTop: '16px',
                                        paddingTop: '16px',
                                        borderTop: '1px solid #e2e8f0'
                                    }}>
                                        <div style={{ 
                                            display: 'flex', 
                                            alignItems: 'center', 
                                            gap: '8px', 
                                            marginBottom: '12px',
                                            color: '#3b82f6'
                                        }}>
                                            <ImageIcon size={16} />
                                            <strong style={{ fontSize: '14px' }}>
                                                {selectedQuestionDetails.attachments.length} imagen(es) adjunta(s)
                                            </strong>
                                        </div>
                                        
                                        <div style={{ 
                                            display: 'flex', 
                                            flexWrap: 'wrap', 
                                            gap: '10px'
                                        }}>
                                            {selectedQuestionDetails.attachments.map((img, index) => {
                                                const imageUrl = img.thumbnail || img.url || img
                                                
                                                return (
                                                    <div 
                                                        key={index}
                                                        style={{
                                                            position: 'relative',
                                                            width: '80px',
                                                            height: '80px',
                                                            borderRadius: '6px',
                                                            overflow: 'hidden',
                                                            border: '1px solid #d1d5db',
                                                            cursor: 'pointer'
                                                        }}
                                                        onClick={() => window.open(imageUrl, '_blank')}
                                                        title="Haz clic para ver en tamaño completo"
                                                    >
                                                        <img 
                                                            src={imageUrl}
                                                            alt={`Imagen adjunta ${index + 1}`}
                                                            style={{
                                                                width: '100%',
                                                                height: '100%',
                                                                objectFit: 'cover'
                                                            }}
                                                            onError={(e) => {
                                                                e.target.onerror = null
                                                                e.target.src = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iODAiIGhlaWdodD0iODAiIHZpZXdCb3g9IjAgMCA4MCA4MCIgZmlsbD0ibm9uZSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cmVjdCB3aWR0aD0iODAiIGhlaWdodD0iODAiIGZpbGw9IiNGM0Y0RjYiLz48cGF0aCBkPSJNNDAgMzBDNDQuNDE4MyAzMCA0OCAyNi40MTgzIDQ4IDIyQzQ4IDE3LjU4MTcgNDQuNDE4MyAxNCA0MCAxNEMzNS41ODE3IDE0IDMyIDE3LjU4MTcgMzIgMjJDMzIgMjYuNDE4MyAzNS41ODE3IDMwIDQwIDMwWiIgZmlsbD0iI0QxRDVEMyIvPjxwYXRoIGQ9Ik01MCA1MEw0Ni41IDQ0LjVMNDAgNDhMMzIuNSA0MC41TDMwIDQ0VjUwSDUwWiIgZmlsbD0iI0QxRDVEMyIvPjwvc3ZnPgo='
                                                            }}
                                                        />
                                                        
                                                        <div style={{
                                                            position: 'absolute',
                                                            top: '4px',
                                                            right: '4px',
                                                            background: 'rgba(0, 0, 0, 0.6)',
                                                            color: 'white',
                                                            borderRadius: '50%',
                                                            width: '18px',
                                                            height: '18px',
                                                            display: 'flex',
                                                            alignItems: 'center',
                                                            justifyContent: 'center',
                                                            fontSize: '10px',
                                                            fontWeight: 'bold'
                                                        }}>
                                                            {index + 1}
                                                        </div>
                                                        
                                                        {/* Icono de enlace externo en hover */}
                                                        <div style={{
                                                            position: 'absolute',
                                                            top: 0,
                                                            left: 0,
                                                            right: 0,
                                                            bottom: 0,
                                                            background: 'rgba(59, 130, 246, 0.8)',
                                                            opacity: 0,
                                                            display: 'flex',
                                                            alignItems: 'center',
                                                            justifyContent: 'center',
                                                            transition: 'opacity 0.2s'
                                                        }}
                                                        onMouseEnter={(e) => e.currentTarget.style.opacity = '1'}
                                                        onMouseLeave={(e) => e.currentTarget.style.opacity = '0'}
                                                        >
                                                            <ExternalLink size={20} color="white" />
                                                        </div>
                                                    </div>
                                                )
                                            })}
                                        </div>
                                        
                                        <div style={{
                                            fontSize: '12px',
                                            color: '#6b7280',
                                            marginTop: '8px',
                                            fontStyle: 'italic'
                                        }}>
                                            Haz clic en cualquier imagen para verla en tamaño completo
                                        </div>
                                    </div>
                                )}
                            </div>
                            
                            {/* FORMULARIO DE RESPUESTA */}
                            <div style={{ marginBottom: '20px', flexGrow: 1 }}>
                                <label style={{
                                    display: 'block',
                                    marginBottom: '8px',
                                    fontWeight: '500'
                                }}>
                                    Tu respuesta:
                                </label>
                                <textarea
                                    value={responseText}
                                    onChange={(e) => setResponseText(e.target.value)}
                                    placeholder="Escribe tu respuesta aquí. Sé claro y detallado."
                                    style={{
                                        width: '100%',
                                        minHeight: '180px',
                                        padding: '16px',
                                        border: '1px solid var(--border)',
                                        borderRadius: '8px',
                                        fontFamily: 'inherit',
                                        fontSize: '15px',
                                        lineHeight: '1.6',
                                        resize: 'vertical',
                                        flexGrow: 1
                                    }}
                                />
                            </div>
                            
                            {/* INFORMACIÓN DE GANANCIAS */}
                            <div style={{
                                background: '#f0f9ff',
                                border: '1px solid #bae6fd',
                                borderRadius: '8px',
                                padding: '12px',
                                marginBottom: '20px'
                            }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                    <AlertCircle size={20} color="#0369a1" />
                                    <div style={{ fontSize: '14px', color: '#0369a1' }}>
                                        <strong>Ganarás 0.3 Bs</strong> por esta respuesta. 
                                        Asegúrate de que sea útil y completa.
                                        {selectedQuestionDetails?.attachments && 
                                         selectedQuestionDetails.attachments.length > 0 && (
                                            <span style={{ display: 'block', marginTop: '4px' }}>
                                                ⚡ Esta pregunta incluye imágenes. Revísalas antes de responder.
                                            </span>
                                        )}
                                    </div>
                                </div>
                            </div>
                            
                            {/* BOTONES */}
                            <div style={{ display: 'flex', gap: '12px', marginTop: 'auto' }}>
                                <button
                                    onClick={handleRespond}
                                    disabled={sending || !responseText.trim() || calculateTimeLeft(selectedQuestion.expires_at) <= 0}
                                    style={{
                                        flex: 1,
                                        padding: '14px',
                                        background: calculateTimeLeft(selectedQuestion.expires_at) <= 0 ? '#9ca3af' : 'var(--accent)',
                                        color: 'white',
                                        border: 'none',
                                        borderRadius: '10px',
                                        fontWeight: '600',
                                        cursor: calculateTimeLeft(selectedQuestion.expires_at) <= 0 ? 'not-allowed' : 'pointer',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        gap: '8px',
                                        opacity: sending || !responseText.trim() ? 0.6 : 1
                                    }}
                                >
                                    {sending ? (
                                        <>
                                            <span className="spinner"></span>
                                            Enviando...
                                        </>
                                    ) : calculateTimeLeft(selectedQuestion.expires_at) <= 0 ? (
                                        'Pregunta Expirada'
                                    ) : (
                                        <>
                                            <CheckCircle size={18} />
                                            Enviar respuesta (+0.3 Bs)
                                        </>
                                    )}
                                </button>
                                
                                <button
                                    onClick={() => {
                                        setSelectedQuestion(null)
                                        setSelectedQuestionDetails(null)
                                        setResponseText('')
                                    }}
                                    style={{
                                        padding: '14px 24px',
                                        background: 'transparent',
                                        color: 'var(--text)',
                                        border: '1px solid var(--border)',
                                        borderRadius: '10px',
                                        fontWeight: '500',
                                        cursor: 'pointer'
                                    }}
                                >
                                    Cancelar
                                </button>
                            </div>
                        </div>
                    ) : (
                        <div style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            height: '100%',
                            background: 'white',
                            border: '1px solid var(--border)',
                            borderRadius: '12px',
                            padding: '40px',
                            textAlign: 'center'
                        }}>
                            <div>
                                <MessageSquare size={48} color="var(--text-light)" style={{ marginBottom: '16px' }} />
                                <div style={{ fontSize: '16px', color: 'var(--text)', marginBottom: '8px' }}>
                                    Selecciona una pregunta para responder
                                </div>
                                <div style={{ fontSize: '14px', color: 'var(--text-light)' }}>
                                    Haz clic en cualquier pregunta ACTIVA de la lista para empezar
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