import React, { useState, useEffect, useCallback } from 'react'
import AskBox from '../components/AskBox'
import ResponsesList from '../components/ResponsesList'
import BenefitsModal from '../components/BenefitsModal'
import RotatingHint from '../components/RotatingHint'
import { Sparkles, Zap, Crown, InfinityIcon, MessageSquare, Clock, Image as ImageIcon, AlertTriangle, Rocket, X } from 'lucide-react'
import { supabase } from '../lib/supabaseClient'

export default function Home({ session }) {
    const [activeQuestions, setActiveQuestions] = useState([])
    const [selectedBenefit, setSelectedBenefit] = useState(null)
    const [freeQuestionsUsed, setFreeQuestionsUsed] = useState(0)
    const [loadingQuestions, setLoadingQuestions] = useState(false)
    const [loadingCredits, setLoadingCredits] = useState(true)
    const [userCredits, setUserCredits] = useState({
        paid_questions_available: 0,
        premium_until: null,
        response_time_preference: 7
    })
    const [showBetaBanner, setShowBetaBanner] = useState(true) // Control para mostrar/ocultar banner

    // Función para verificar si una pregunta ha expirado
    const isQuestionExpired = useCallback((question) => {
        if (!question) return true
        
        // Usar expires_at si existe, si no calcularlo
        let expiresAt
        if (question.expires_at) {
            expiresAt = new Date(question.expires_at)
        } else if (question.response_time_minutes && question.created_at) {
            // Calcular desde created_at + response_time_minutes
            const createdAt = new Date(question.created_at)
            expiresAt = new Date(createdAt.getTime() + (question.response_time_minutes * 60 * 1000))
        } else {
            // Default: 7 minutos si no hay data
            const createdAt = new Date(question.created_at)
            expiresAt = new Date(createdAt.getTime() + (7 * 60 * 1000))
        }
        
        return new Date() > expiresAt
    }, [])

    // Función optimizada para cargar créditos
    const loadUserCredits = useCallback(async () => {
        if (!session?.user?.id) {
            setFreeQuestionsUsed(0)
            setUserCredits({
                paid_questions_available: 0,
                premium_until: null,
                response_time_preference: 7
            })
            setLoadingCredits(false)
            return
        }

        try {
            // Solo cargar preguntas gratis si es necesario
            const { data: freeQuestionsData } = await supabase
                .from('questions')
                .select('id')
                .eq('user_id', session.user.id)
                .eq('free_question', true)
                .limit(2)
            
            setFreeQuestionsUsed(freeQuestionsData?.length || 0)

            // Obtener créditos del usuario
            const { data: creditsData, error: creditsError } = await supabase
                .from('user_credits')
                .select('*')
                .eq('user_id', session.user.id)
                .maybeSingle()

            if (creditsData) {
                setUserCredits({
                    paid_questions_available: creditsData.paid_questions_available || 0,
                    premium_until: creditsData.premium_until,
                    response_time_preference: creditsData.response_time_preference || 7
                })
            } else if (creditsError && creditsError.code === 'PGRST116') {
                // No existe registro, crear uno
                const { error: insertError } = await supabase
                    .from('user_credits')
                    .insert([{
                        user_id: session.user.id,
                        free_questions_used: 0,
                        paid_questions_available: 0,
                        response_time_preference: 7,
                        last_updated: new Date().toISOString()
                    }])
                
                if (!insertError) {
                    setUserCredits({
                        paid_questions_available: 0,
                        premium_until: null,
                        response_time_preference: 7
                    })
                }
            }
        } catch (error) {
            console.error('Error cargando créditos:', error)
        } finally {
            setLoadingCredits(false)
        }
    }, [session])

    // Cargar créditos al inicio y cuando cambia la sesión
    useEffect(() => {
        loadUserCredits()
    }, [loadUserCredits])

    // Cargar preguntas activas del usuario (NO expiradas)
    useEffect(() => {
        const loadActiveQuestions = async () => {
            if (!session?.user?.id) {
                setActiveQuestions([])
                return
            }

            setLoadingQuestions(true)
            try {
                const { data, error } = await supabase
                    .from('questions')
                    .select('*')
                    .eq('user_id', session.user.id)
                    .order('created_at', { ascending: false })
                    .limit(20) // Un poco más para filtrar después

                if (error) throw error
                
                // Filtrar SOLO preguntas NO expiradas
                const nonExpiredQuestions = (data || []).filter(q => !isQuestionExpired(q))
                
                setActiveQuestions(nonExpiredQuestions)
            } catch (error) {
                console.error('Error cargando preguntas:', error)
            } finally {
                setLoadingQuestions(false)
            }
        }

        loadActiveQuestions()

        // Suscripción en tiempo real solo para preguntas del usuario
        if (session?.user?.id) {
            const channel = supabase.channel(`user-questions-${session.user.id}`)
                .on('postgres_changes', {
                    event: 'INSERT',
                    schema: 'public',
                    table: 'questions',
                    filter: `user_id=eq.${session.user.id}`
                }, (payload) => {
                    // Verificar si la nueva pregunta NO está expirada antes de agregarla
                    if (!isQuestionExpired(payload.new)) {
                        setActiveQuestions(prev => [payload.new, ...prev])
                    }
                })
                .subscribe()

            return () => {
                supabase.removeChannel(channel)
            }
        }
    }, [session, isQuestionExpired])

    // Timer para eliminar preguntas expiradas automáticamente
    useEffect(() => {
        const checkExpiredQuestions = () => {
            setActiveQuestions(prev => 
                prev.filter(q => !isQuestionExpired(q))
            )
        }

        // Verificar cada 30 segundos si hay preguntas expiradas
        const intervalId = setInterval(checkExpiredQuestions, 30000)

        return () => {
            clearInterval(intervalId)
        }
    }, [isQuestionExpired])

    const benefits = [
        {
            id: 'free',
            title: 'Free',
            icon: <Sparkles size={24} />,
            price: 'Gratis',
            description: '2 preguntas por usuario',
            color: '#667eea',
            disabled: freeQuestionsUsed >= 2,
            features: ['2 preguntas gratis', 'Respuestas en 7 min']
        },
        {
            id: 'basic',
            title: 'Básico',
            icon: <Zap size={24} />,
            price: '6.99 Bs',
            description: '10 preguntas adicionales',
            color: '#f093fb',
            disabled: false,
            features: ['10 preguntas', 'Respuestas en 7 min']
        },
        {
            id: 'pro',
            title: 'Pro',
            icon: <Crown size={24} />,
            price: '15.99 Bs',
            description: '3 preguntas + Respuestas en 3 min + Adjuntar fotos',
            color: '#4facfe',
            disabled: false,
            features: ['3 preguntas', 'Respuestas en 3 min', 'Subir archivos', 'Prioridad alta']
        },
        {
            id: 'premium',
            title: 'Premium',
            icon: <InfinityIcon size={24} />,
            price: '29.99 Bs',
            description: 'Preguntas ilimitadas 24h + respuestas en 5 min + Adjuntar fotos',
            color: '#43e97b',
            disabled: false,
            features: ['Preguntas ilimitadas', '24 horas', 'Respuestas en 5 min', 'Subir archivos', 'Máxima prioridad']
        }
    ]

    // Verificar si tiene premium activo
    const isPremiumActive = userCredits.premium_until && 
        new Date(userCredits.premium_until) > new Date()

    const handleQuestionSent = (newQuestion) => {
        // Solo agregar si NO está expirada
        if (!isQuestionExpired(newQuestion)) {
            setActiveQuestions(prev => [newQuestion, ...prev])
        }

        // Actualizar créditos localmente
        if (!newQuestion.free_question) {
            setUserCredits(prev => ({
                ...prev,
                paid_questions_available: Math.max(0, prev.paid_questions_available - 1)
            }))
        } else {
            setFreeQuestionsUsed(prev => prev + 1)
        }
    }

    // Función para manejar clic en imagen
    const handleImageClick = (imageUrl) => {
        window.open(imageUrl, '_blank', 'noopener,noreferrer')
    }

    return (
        <div className="container">
            <div className="main-container">
                {/* BANNER DE VERSIÓN BETA */}
                {showBetaBanner && (
                    <div style={{
                        marginBottom: '24px',
                        padding: '14px 16px',
                        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                        color: 'white',
                        borderRadius: '12px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        boxShadow: '0 4px 12px rgba(102, 126, 234, 0.3)',
                        position: 'relative',
                        overflow: 'hidden'
                    }}>
                        <div style={{
                            position: 'absolute',
                            top: '-20px',
                            left: '-20px',
                            width: '80px',
                            height: '80px',
                            background: 'rgba(255, 255, 255, 0.1)',
                            borderRadius: '50%'
                        }} />
                        <div style={{
                            position: 'absolute',
                            bottom: '-30px',
                            right: '-30px',
                            width: '100px',
                            height: '100px',
                            background: 'rgba(255, 255, 255, 0.05)',
                            borderRadius: '50%'
                        }} />
                        
                        <div style={{ 
                            display: 'flex', 
                            alignItems: 'center', 
                            gap: '12px',
                            flex: 1
                        }}>
                            <div style={{
                                width: '44px',
                                height: '44px',
                                background: 'rgba(255, 255, 255, 0.2)',
                                borderRadius: '10px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                backdropFilter: 'blur(10px)',
                                flexShrink: 0
                            }}>
                                <Rocket size={24} />
                            </div>
                            
                            <div>
                                <div style={{ 
                                    display: 'flex', 
                                    alignItems: 'center', 
                                    gap: '8px',
                                    marginBottom: '4px'
                                }}>
                                    <span style={{ 
                                        fontSize: '15px', 
                                        fontWeight: '700',
                                        background: 'rgba(255, 255, 255, 0.9)',
                                        color: '#667eea',
                                        padding: '2px 10px',
                                        borderRadius: '20px',
                                        display: 'inline-block'
                                    }}>
                                        BETA
                                    </span>
                                    <span style={{ 
                                        fontSize: '15px', 
                                        fontWeight: '600',
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '6px'
                                    }}>
                                        <AlertTriangle size={16} />
                                        Versión en pruebas
                                    </span>
                                </div>
                                <p style={{ 
                                    fontSize: '14px', 
                                    opacity: 0.9,
                                    lineHeight: '1.4',
                                    maxWidth: '100%'
                                }}>
                                    ¡Estás usando la versión beta! Pueden haber pequeños errores. 
                                    <strong style={{ fontWeight: '600' }}> Próximamente: </strong>
                                    Nueva versión con más funcionalidades y mejor experiencia.
                                </p>
                            </div>
                        </div>
                    </div>
                )}

                {/* INFORMACIÓN DE CRÉDITOS */}
                {session && (userCredits.paid_questions_available > 0 || isPremiumActive) && (
                    <div className="credits-banner">
                        <div className="credits-info">
                            {isPremiumActive ? (
                                <>
                                    <div className="premium-badge">
                                        <Crown size={16} />
                                        <span>Premium Activo</span>
                                    </div>
                                    <span className="credits-text">
                                        Preguntas ilimitadas hasta {new Date(userCredits.premium_until).toLocaleDateString()}
                                    </span>
                                </>
                            ) : (
                                <>
                                    <div className="credits-badge">
                                        <Zap size={16} />
                                        <span>Créditos Disponibles</span>
                                    </div>
                                    <span className="credits-text">
                                        Tienes {userCredits.paid_questions_available} pregunta(s) pagadas
                                    </span>
                                </>
                            )}
                            <div className="response-time-info">
                                <Clock size={16} />
                                <span>Respuestas en {userCredits.response_time_preference} minutos</span>
                            </div>
                        </div>
                    </div>
                )}

                {/* SECCIÓN SUPERIOR: PREGUNTA Y RESPUESTAS */}
                <div className="main-grid">
                    <div className="ask-section">
                        <AskBox
                            session={session}
                            onSent={handleQuestionSent}
                            onRequirePurchase={() => setSelectedBenefit('basic')}
                            userCredits={userCredits}
                            freeQuestionsUsed={freeQuestionsUsed}
                        />
                    </div>

                    <div className="responses-section">
                        <div className="card">
                            <div className="card-content">
                                <div className="card-header">
                                    <h3 className="card-title">
                                        <MessageSquare size={20} style={{ verticalAlign: 'middle', marginRight: '10px' }} />
                                        Tus Preguntas Activas
                                    </h3>
                                    <p className="card-subtitle">
                                        {activeQuestions.length} pregunta(s) activa(s) (se ocultan automáticamente al expirar)
                                    </p>
                                </div>
                                
                                <div className="responses-container" style={{ maxHeight: '500px', overflowY: 'auto' }}>
                                    {loadingQuestions ? (
                                        <div style={{ textAlign: 'center', padding: '40px' }}>
                                            <div className="spinner" style={{ width: '30px', height: '30px', margin: '0 auto' }}></div>
                                            <p style={{ marginTop: '10px', color: 'var(--text-light)' }}>Cargando preguntas...</p>
                                        </div>
                                    ) : activeQuestions.length === 0 ? (
                                        <RotatingHint />
                                    ) : (
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                                            {activeQuestions.map(question => (
                                                <div key={question.id} className="question-card">
                                                    {/* CABECERA DE LA PREGUNTA CON IMÁGENES */}
                                                    <div className="question-header">
                                                        <div style={{ flex: 1 }}>
                                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px' }}>
                                                                <strong className="question-title" style={{ fontSize: '16px' }}>
                                                                    {question.body.length > 60 
                                                                        ? `${question.body.substring(0, 60)}...` 
                                                                        : question.body
                                                                    }
                                                                </strong>
                                                                <div className={`question-status ${question.status}`}>
                                                                    {question.status === 'answered' ? '✅ Respondida' : '⏳ Pendiente'}
                                                                </div>
                                                            </div>
                                                            
                                                            <div className="question-meta" style={{ marginBottom: '8px' }}>
                                                                {question.category} • {new Date(question.created_at).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                                                                {question.response_time_minutes && (
                                                                    <span className="time-badge" style={{ marginLeft: '8px' }}>
                                                                        <Clock size={12} />
                                                                        {question.response_time_minutes} min
                                                                    </span>
                                                                )}
                                                            </div>
                                                            
                                                            {/* IMÁGENES ADJUNTAS A LA PREGUNTA */}
                                                            {question.attachments && question.attachments.length > 0 && (
                                                                <div style={{ 
                                                                    marginTop: '12px',
                                                                    padding: '10px',
                                                                    background: '#f8fafc',
                                                                    border: '1px solid #e2e8f0',
                                                                    borderRadius: '8px'
                                                                }}>
                                                                    <div style={{ 
                                                                        display: 'flex', 
                                                                        alignItems: 'center', 
                                                                        gap: '8px', 
                                                                        marginBottom: '8px'
                                                                    }}>
                                                                        <ImageIcon size={14} color="#3b82f6" />
                                                                        <span style={{ 
                                                                            fontSize: '13px', 
                                                                            fontWeight: '600',
                                                                            color: '#3b82f6'
                                                                        }}>
                                                                            {question.attachments.length} foto{question.attachments.length !== 1 ? 's' : ''} adjunta{question.attachments.length !== 1 ? 's' : ''}
                                                                        </span>
                                                                    </div>
                                                                    
                                                                    <div style={{ 
                                                                        display: 'flex', 
                                                                        flexWrap: 'wrap', 
                                                                        gap: '8px'
                                                                    }}>
                                                                        {question.attachments.map((img, index) => {
                                                                            // Asegurar que tenemos una URL válida
                                                                            const imageUrl = img.thumbnail || img.url || img
                                                                            
                                                                            // Verificar que sea una imagen
                                                                            const isImage = typeof imageUrl === 'string' && 
                                                                                (imageUrl.includes('image') || 
                                                                                 imageUrl.match(/\.(jpg|jpeg|png|gif|webp)(\?.*)?$/i))
                                                                            
                                                                            if (!isImage) return null
                                                                            
                                                                            return (
                                                                                <div 
                                                                                    key={index}
                                                                                    style={{
                                                                                        width: '70px',
                                                                                        height: '70px',
                                                                                        borderRadius: '6px',
                                                                                        overflow: 'hidden',
                                                                                        border: '1px solid #d1d5db',
                                                                                        cursor: 'pointer',
                                                                                        position: 'relative',
                                                                                        transition: 'transform 0.2s, border-color 0.2s'
                                                                                    }}
                                                                                    onClick={() => handleImageClick(imageUrl)}
                                                                                    onMouseEnter={(e) => {
                                                                                        e.currentTarget.style.transform = 'scale(1.05)'
                                                                                        e.currentTarget.style.borderColor = '#3b82f6'
                                                                                    }}
                                                                                    onMouseLeave={(e) => {
                                                                                        e.currentTarget.style.transform = 'scale(1)'
                                                                                        e.currentTarget.style.borderColor = '#d1d5db'
                                                                                    }}
                                                                                    title="Haz clic para ver en tamaño completo"
                                                                                >
                                                                                    <img 
                                                                                        src={imageUrl}
                                                                                        alt={`Foto adjunta ${index + 1}`}
                                                                                        style={{
                                                                                            width: '100%',
                                                                                            height: '100%',
                                                                                            objectFit: 'cover'
                                                                                        }}
                                                                                        onError={(e) => {
                                                                                            // Si falla la carga, mostrar placeholder
                                                                                            e.target.onerror = null
                                                                                            e.target.src = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNzAiIGhlaWdodD0iNzAiIHZpZXdCb3g9IjAgMCA3MCA3MCIgZmlsbD0ibm9uZSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cmVjdCB3aWR0aD0iNzAiIGhlaWdodD0iNzAiIGZpbGw9IiNGM0Y0RjYiLz48Y2lyY2xlIGN4PSIzNSIgY3k9IjI1IiByPSI4IiBmaWxsPSIjRDVENUU1Ii8+PHBhdGggZD0iTTUwIDUwTDUwIDUwTDUwIDUwTDUwIDUwWiIgZmlsbD0iI0QxRDVEMyIvPjwvc3ZnPgo='
                                                                                        }}
                                                                                    />
                                                                                    
                                                                                    {/* Número de la imagen */}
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
                                                                                </div>
                                                                            )
                                                                        })}
                                                                    </div>
                                                                </div>
                                                            )}
                                                        </div>
                                                    </div>
                                                    
                                                    {/* SECCIÓN DE RESPUESTAS */}
                                                    <div className="question-responses">
                                                        <ResponsesList 
                                                            questionId={question.id} 
                                                            questionCreatedAt={question.created_at}
                                                            questionExpiresAt={question.expires_at}
                                                            question={question}
                                                        />
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* SECCIÓN INFERIOR: BENEFICIOS */}
                <div className="benefits-section">
                    <h2 className="benefits-title">
                        Elige tu plan
                    </h2>
                    
                    <div className="benefits-cards">
                        {benefits.map((benefit) => (
                            <div
                                key={benefit.id}
                                className={`benefit-card ${benefit.disabled ? 'disabled' : ''}`}
                                onClick={() => {
                                    if (benefit.disabled) return
                                    if (benefit.id === 'free' && freeQuestionsUsed >= 2) {
                                        alert('Ya usaste tus 2 preguntas gratis')
                                        return
                                    }
                                    if (benefit.id === 'free') return
                                    setSelectedBenefit(benefit.id)
                                }}
                                style={{ cursor: benefit.disabled ? 'not-allowed' : 'pointer' }}
                            >
                                <div className="benefit-header">
                                    {benefit.icon}
                                    <h4>{benefit.title}</h4>
                                </div>
                                
                                <p className="benefit-description">{benefit.description}</p>
                                
                                <div className="price">{benefit.price}</div>
                                
                                {benefit.id === 'pro' && !benefit.disabled && (
                                    <div className="badge popular">Más Popular</div>
                                )}
                                
                                {benefit.id === 'premium' && !benefit.disabled && (
                                    <div className="badge premium">Mejor Valor</div>
                                )}
                                
                                {benefit.disabled && (
                                    <div className="benefit-overlay"></div>
                                )}
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            {/* MODAL PARA CADA BENEFICIO */}
            <BenefitsModal 
                isOpen={selectedBenefit !== null && selectedBenefit !== 'free'}
                onClose={() => setSelectedBenefit(null)}
                userId={session?.user?.id}
                benefit={benefits.find(b => b.id === selectedBenefit)}
                onPurchaseSuccess={loadUserCredits}
            />
        </div>
    )
}