import React, { useEffect, useState, useRef, useCallback } from 'react'
import { supabase } from '../lib/supabaseClient'
import ResponseCard from './ResponseCard'

export default function ResponsesList({ questionId, questionCreatedAt, questionExpiresAt, question }) {
    const [responses, setResponses] = useState([])
    const [timeLeft, setTimeLeft] = useState(null)
    const [loading, setLoading] = useState(true)
    const [questionData, setQuestionData] = useState(question)
    const [calculatedExpiresAt, setCalculatedExpiresAt] = useState(null)
    const [isInitialized, setIsInitialized] = useState(false)
    const [hasExpired, setHasExpired] = useState(false) // ⚠️ NUEVO: para controlar expiración
    const timerRef = useRef(null)

    // Función para verificar si la pregunta ha expirado
    const checkIfExpired = useCallback((expiresAt) => {
        if (!expiresAt) return true
        return new Date() > expiresAt
    }, [])

    // Función para formatear el tiempo
    const formatTime = useCallback((seconds) => {
        if (seconds === null || seconds === undefined) return 'Calculando...'
        if (seconds <= 0) return 'Tiempo agotado'
        const minutes = Math.floor(seconds / 60)
        const secs = seconds % 60
        return `${minutes}:${secs.toString().padStart(2, '0')}`
    }, [])

    // Función para calcular CORRECTAMENTE el expires_at
    const calculateCorrectExpiresAt = useCallback((qData) => {
        if (!qData) return null
        
        // SIEMPRE calcular desde response_time_minutes (ES LA FUENTE DE VERDAD)
        if (qData.response_time_minutes && qData.created_at) {
            const createdAt = new Date(qData.created_at)
            const calculatedExpiresAt = new Date(createdAt.getTime() + (qData.response_time_minutes * 60 * 1000))
            
            return calculatedExpiresAt
        }
        
        // Fallback: usar expires_at de BD si existe
        if (qData.expires_at) {
            return new Date(qData.expires_at)
        }
        
        // Fallback final: 7 minutos
        const createdAt = new Date(qData.created_at || new Date())
        return new Date(createdAt.getTime() + (7 * 60 * 1000))
    }, [])

    // Cargar información COMPLETA de la pregunta
    const fetchQuestionData = useCallback(async () => {
        if (!questionId) return
        
        try {
            const { data, error } = await supabase
                .from('questions')
                .select('*')
                .eq('id', questionId)
                .single()
            
            if (error) throw error
            
            setQuestionData(data)
            
            // Calcular el expires_at CORRECTO
            const correctExpiresAt = calculateCorrectExpiresAt(data)
            
            if (correctExpiresAt) {
                setCalculatedExpiresAt(correctExpiresAt)
                
                // Verificar si YA está expirada
                const isAlreadyExpired = checkIfExpired(correctExpiresAt)
                setHasExpired(isAlreadyExpired)
                
                if (!isAlreadyExpired) {
                    // Calcular tiempo inicial
                    const now = new Date()
                    const initialDiff = Math.max(0, Math.floor((correctExpiresAt.getTime() - now.getTime()) / 1000))
                    setTimeLeft(initialDiff)
                } else {
                    setTimeLeft(0)
                }
                
                setIsInitialized(true)
            }
            
        } catch (error) {
            console.error('Error cargando pregunta:', error)
        }
    }, [questionId, calculateCorrectExpiresAt, checkIfExpired])

    // Cargar respuestas
    const fetchResponses = useCallback(async () => {
        if (!questionId) return
        
        setLoading(true)
        try {
            const { data, error } = await supabase
                .from('responses')
                .select('*')
                .eq('question_id', questionId)
                .order('created_at', { ascending: true })
            
            if (error) throw error
            
            setResponses(data || [])
        } catch (error) {
            console.error('Error fetching responses:', error)
        } finally {
            setLoading(false)
        }
    }, [questionId])

    useEffect(() => {
        if (!questionId) return

        // Cargar datos completos de la pregunta
        fetchQuestionData()
        fetchResponses()

        // Suscripción en tiempo real para nuevas respuestas
        const channel = supabase.channel(`responses-question-${questionId}`)
            .on('postgres_changes', { 
                event: 'INSERT', 
                schema: 'public', 
                table: 'responses', 
                filter: `question_id=eq.${questionId}` 
            }, (payload) => {
                setResponses(prev => [...prev, payload.new])
            })
            .subscribe()

        return () => {
            supabase.removeChannel(channel)
        }
    }, [questionId, fetchQuestionData, fetchResponses])

    // Iniciar y actualizar contador (solo si NO está expirada)
    useEffect(() => {
        if (!calculatedExpiresAt || !isInitialized || hasExpired) {
            return
        }

        const updateTimer = () => {
            const now = new Date()
            const diff = Math.max(0, Math.floor((calculatedExpiresAt.getTime() - now.getTime()) / 1000))
            
            // Verificar si acaba de expirar
            if (diff <= 0 && !hasExpired) {
                setHasExpired(true)
                setTimeLeft(0)
                
                // Parar el timer
                if (timerRef.current) {
                    clearInterval(timerRef.current)
                    timerRef.current = null
                }
                return
            }
            
            setTimeLeft(diff)
        }

        // Inicializar inmediatamente
        updateTimer()
        
        // Configurar intervalo solo si no está expirada
        if (!timerRef.current && !hasExpired) {
            timerRef.current = setInterval(updateTimer, 1000)
        }

        return () => {
            if (timerRef.current) {
                clearInterval(timerRef.current)
                timerRef.current = null
            }
        }
    }, [calculatedExpiresAt, isInitialized, hasExpired])

    // Efecto para forzar recálculo si question prop cambia
    useEffect(() => {
        if (question && question.id === questionId) {
            const correctExpiresAt = calculateCorrectExpiresAt(question)
            if (correctExpiresAt) {
                setCalculatedExpiresAt(correctExpiresAt)
                setQuestionData(question)
                
                // Verificar si YA está expirada
                const isAlreadyExpired = checkIfExpired(correctExpiresAt)
                setHasExpired(isAlreadyExpired)
                
                if (!isAlreadyExpired) {
                    // Calcular tiempo
                    const now = new Date()
                    const initialDiff = Math.max(0, Math.floor((correctExpiresAt.getTime() - now.getTime()) / 1000))
                    setTimeLeft(initialDiff)
                } else {
                    setTimeLeft(0)
                }
                
                setIsInitialized(true)
            }
        }
    }, [question, questionId, calculateCorrectExpiresAt, checkIfExpired])

    // ⚠️ NUEVO: Si la pregunta ha expirado, mostrar mensaje especial
    if (hasExpired) {
        return (
            <div style={{
                textAlign: 'center',
                padding: '30px 20px',
                background: '#fef3c7',
                border: '1px solid #fbbf24',
                borderRadius: '8px',
                marginBottom: '20px'
            }}>
                <div style={{ fontSize: '48px', marginBottom: '16px' }}>⌛</div>
                <h4 style={{ color: '#92400e', marginBottom: '8px' }}>
                    Tiempo de respuesta agotado
                </h4>
                <p style={{ color: 'var(--text-light)', marginBottom: '12px' }}>
                    Esta pregunta ha completado su tiempo de respuesta.
                </p>
                <p style={{ fontSize: '14px', color: '#3b82f6', fontWeight: '500' }}>
                    📁 Puedes ver el historial completo en tu perfil.
                </p>
            </div>
        )
    }

    if (loading) {
        return (
            <div style={{ textAlign: 'center', padding: '20px' }}>
                <div className="spinner" style={{ width: '30px', height: '30px', margin: '0 auto' }}></div>
                <p style={{ marginTop: '10px', color: 'var(--text-light)' }}>Cargando respuestas...</p>
            </div>
        )
    }

    return (
        <div>
            {/* PANEL DE TIEMPO (solo si NO ha expirado) */}
            <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '20px',
                padding: '12px',
                background: '#f0f9ff',
                border: '1px solid #bae6fd',
                borderRadius: '8px'
            }}>
                <div>
                    <strong style={{ fontSize: '16px' }}>
                        {timeLeft === null 
                            ? '⏱️ Calculando tiempo...'
                            : timeLeft > 0 
                                ? `⏱️ ${formatTime(timeLeft)} para recibir respuestas`
                                : '⌛ Tiempo finalizado'
                        }
                    </strong>
                    <div style={{ fontSize: '14px', color: 'var(--text-light)', marginTop: '4px' }}>
                        {responses.length > 0 
                            ? `${responses.length} respuesta${responses.length !== 1 ? 's' : ''} recibida${responses.length !== 1 ? 's' : ''}`
                            : 'Aún no hay respuestas'
                        }
                        {questionData?.response_time_minutes && (
                            <span style={{ 
                                marginLeft: '8px', 
                                fontWeight: '600', 
                                color: '#3b82f6',
                                fontSize: '13px'
                            }}>
                                • Tiempo total: {questionData.response_time_minutes} min
                            </span>
                        )}
                    </div>
                </div>
                
                {timeLeft !== null && timeLeft > 0 && (
                    <div style={{
                        padding: '4px 12px',
                        background: '#10b981',
                        color: 'white',
                        borderRadius: '20px',
                        fontSize: '14px',
                        fontWeight: '600'
                    }}>
                        Activo
                    </div>
                )}
            </div>
            
            {/* LISTA DE RESPUESTAS (solo si NO ha expirado) */}
            <div className="responses-list">
                {responses.length === 0 ? (
                    <div style={{
                        textAlign: 'center',
                        padding: '40px 20px',
                        color: 'var(--text-light)'
                    }}>
                        <div style={{ fontSize: '48px', marginBottom: '16px' }}>💬</div>
                        <p>Los colaboradores están revisando tu pregunta.</p>
                        <p style={{ fontSize: '14px', marginTop: '8px' }}>
                            Recibirás notificaciones cuando haya respuestas.
                        </p>
                        {questionData?.response_time_minutes && (
                            <p style={{ 
                                fontSize: '13px', 
                                marginTop: '4px', 
                                color: '#3b82f6',
                                fontWeight: '500'
                            }}>
                                ⏱️ Tiempo total de respuesta: {questionData.response_time_minutes} minutos
                            </p>
                        )}
                    </div>
                ) : (
                    responses.map(response => (
                        <ResponseCard 
                            key={response.id} 
                            response={response}
                        />
                    ))
                )}
            </div>
        </div>
    )
}