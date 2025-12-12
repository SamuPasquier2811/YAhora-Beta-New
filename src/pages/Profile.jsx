import React, { useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import { Image as ImageIcon, Clock, MessageSquare, User, Calendar, ChevronDown, ChevronUp, Eye } from 'lucide-react'

export default function Profile({ session }) {
    const [history, setHistory] = useState([])
    const [loading, setLoading] = useState(true)
    const [expandedQuestions, setExpandedQuestions] = useState({})
    const [expandedResponses, setExpandedResponses] = useState({})

    // Toggle para expandir/colapsar preguntas
    const toggleQuestion = (questionId) => {
        setExpandedQuestions(prev => ({
            ...prev,
            [questionId]: !prev[questionId]
        }))
    }

    // Toggle para expandir/colapsar respuestas específicas
    const toggleResponse = (responseId) => {
        setExpandedResponses(prev => ({
            ...prev,
            [responseId]: !prev[responseId]
        }))
    }

    // Verificar si hay imágenes en una pregunta o respuesta
    const hasImages = (attachments) => {
        return attachments && attachments.length > 0
    }

    // Función para manejar clic en imagen
    const handleImageClick = (imageUrl) => {
        window.open(imageUrl, '_blank', 'noopener,noreferrer')
    }

    // Formatear fecha
    const formatDate = (dateString) => {
        const date = new Date(dateString)
        return date.toLocaleDateString('es-BO', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        })
    }

    // Calcular tiempo de respuesta
    const calculateResponseTime = (question) => {
        if (!question.responses || question.responses.length === 0) return null
        
        const firstResponse = question.responses[0]
        const questionDate = new Date(question.created_at)
        const responseDate = new Date(firstResponse.created_at)
        const diffMinutes = Math.floor((responseDate - questionDate) / (1000 * 60))
        
        return diffMinutes
    }

    useEffect(() => {
        const fetchHistory = async () => {
            if (!session) return
            
            setLoading(true)
            try {
                const { data, error } = await supabase
                    .from('questions')
                    .select(`
                        *,
                        responses (*)
                    `)
                    .eq('user_id', session.user.id)
                    .order('created_at', { ascending: false })
                    .limit(50)

                if (error) throw error
                
                setHistory(data || [])
                
                // Inicializar todas las preguntas como expandidas
                const initialExpanded = {}
                data?.forEach(q => {
                    initialExpanded[q.id] = true
                })
                setExpandedQuestions(initialExpanded)
                
            } catch (error) {
                console.error('Error cargando historial:', error)
            } finally {
                setLoading(false)
            }
        }
        
        fetchHistory()
    }, [session])

    if (!session) {
        return (
            <div className="card" style={{ 
                textAlign: 'center', 
                padding: '40px 20px',
                maxWidth: '400px',
                margin: '0 auto'
            }}>
                <MessageSquare size={48} color="var(--text-light)" style={{ marginBottom: '16px' }} />
                <h3 style={{ marginBottom: '12px' }}>Inicia sesión</h3>
                <p className="muted">Inicia sesión para ver tu historial de preguntas y respuestas.</p>
            </div>
        )
    }

    if (loading) {
        return (
            <div style={{ textAlign: 'center', padding: '60px 20px' }}>
                <div className="spinner" style={{ 
                    width: '40px', 
                    height: '40px', 
                    margin: '0 auto 20px',
                    borderWidth: '3px'
                }}></div>
                <p style={{ color: 'var(--text-light)' }}>Cargando tu historial...</p>
            </div>
        )
    }

    return (
        <div style={{ maxWidth: '800px', margin: '0 auto' }}>
            {/* HEADER DEL HISTORIAL */}
            <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '30px',
                paddingBottom: '20px',
                borderBottom: '1px solid var(--border)'
            }}>
                <div>
                    <h2 style={{ 
                        fontSize: '24px', 
                        fontWeight: '600',
                        color: 'var(--text)',
                        marginBottom: '8px'
                    }}>
                        Mi Historial
                    </h2>
                    <p style={{ color: 'var(--text-light)' }}>
                        {history.length} pregunta{history.length !== 1 ? 's' : ''} en total
                    </p>
                </div>
                
                {history.length > 0 && (
                    <button
                        onClick={() => {
                            const allExpanded = {}
                            history.forEach(q => {
                                allExpanded[q.id] = true
                            })
                            setExpandedQuestions(allExpanded)
                        }}
                        style={{
                            padding: '10px 16px',
                            background: 'var(--accent)',
                            color: 'white',
                            border: 'none',
                            borderRadius: '8px',
                            fontWeight: '500',
                            cursor: 'pointer',
                            fontSize: '14px',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px'
                        }}
                    >
                        Expandir todo
                    </button>
                )}
            </div>

            {/* LISTA DE PREGUNTAS */}
            {history.length === 0 ? (
                <div style={{ 
                    textAlign: 'center', 
                    padding: '60px 20px',
                    background: 'white',
                    border: '1px solid var(--border)',
                    borderRadius: '12px'
                }}>
                    <div style={{ 
                        fontSize: '64px', 
                        marginBottom: '20px',
                        opacity: 0.5
                    }}>
                        💬
                    </div>
                    <h3 style={{ 
                        fontSize: '20px', 
                        marginBottom: '12px',
                        color: 'var(--text)'
                    }}>
                        No tienes preguntas aún
                    </h3>
                    <p style={{ 
                        color: 'var(--text-light)',
                        maxWidth: '400px',
                        margin: '0 auto',
                        lineHeight: '1.5'
                    }}>
                        Haz tu primera pregunta para empezar a usar el servicio. ¡Te responderemos rápidamente!
                    </p>
                </div>
            ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                    {history.map(question => {
                        const isExpanded = expandedQuestions[question.id]
                        const hasQuestionImages = hasImages(question.attachments)
                        const responseTime = calculateResponseTime(question)
                        const isAnswered = question.status === 'answered'
                        
                        return (
                            <div 
                                key={question.id} 
                                className="card"
                                style={{
                                    border: '1px solid var(--border)',
                                    borderRadius: '12px',
                                    overflow: 'hidden',
                                    transition: 'box-shadow 0.3s ease',
                                    boxShadow: isExpanded ? '0 4px 20px rgba(0, 0, 0, 0.08)' : 'none'
                                }}
                            >
                                {/* CABECERA DE LA PREGUNTA */}
                                <div 
                                    onClick={() => toggleQuestion(question.id)}
                                    style={{
                                        padding: '20px',
                                        background: isAnswered ? 'rgba(16, 185, 129, 0.05)' : 'white',
                                        cursor: 'pointer',
                                        display: 'flex',
                                        justifyContent: 'space-between',
                                        alignItems: 'center',
                                        transition: 'background 0.2s ease'
                                    }}
                                >
                                    <div style={{ flex: 1 }}>
                                        <div style={{ 
                                            display: 'flex', 
                                            alignItems: 'center', 
                                            gap: '12px',
                                            marginBottom: '8px'
                                        }}>
                                            <div style={{
                                                padding: '4px 12px',
                                                background: isAnswered ? '#10b981' : '#f3f4f6',
                                                color: isAnswered ? 'white' : 'var(--text)',
                                                borderRadius: '20px',
                                                fontSize: '13px',
                                                fontWeight: '500'
                                            }}>
                                                {question.category || 'General'}
                                            </div>
                                            
                                            <div style={{
                                                display: 'flex',
                                                alignItems: 'center',
                                                gap: '6px',
                                                fontSize: '13px',
                                                color: 'var(--text-light)'
                                            }}>
                                                <Clock size={14} />
                                                <span>{question.response_time_minutes || 7} min</span>
                                            </div>
                                            
                                            {hasQuestionImages && (
                                                <div style={{
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    gap: '6px',
                                                    fontSize: '13px',
                                                    color: '#3b82f6'
                                                }}>
                                                    <ImageIcon size={14} />
                                                    <span>Con imágenes</span>
                                                </div>
                                            )}
                                        </div>
                                        
                                        <h3 style={{ 
                                            fontSize: '17px',
                                            fontWeight: '500',
                                            lineHeight: '1.4',
                                            color: 'var(--text)',
                                            marginBottom: '4px'
                                        }}>
                                            {question.body}
                                        </h3>
                                        
                                        <div style={{ 
                                            display: 'flex', 
                                            alignItems: 'center', 
                                            gap: '12px',
                                            fontSize: '13px',
                                            color: 'var(--text-light)'
                                        }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                                                <Calendar size={12} />
                                                <span>{formatDate(question.created_at)}</span>
                                            </div>
                                            
                                            {responseTime && (
                                                <div style={{ 
                                                    display: 'flex', 
                                                    alignItems: 'center', 
                                                    gap: '4px',
                                                    color: '#10b981'
                                                }}>
                                                    <Clock size={12} />
                                                    <span>Respondida en {responseTime} min</span>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                    
                                    <div style={{ 
                                        display: 'flex', 
                                        alignItems: 'center', 
                                        gap: '12px',
                                        marginLeft: '20px'
                                    }}>
                                        <div style={{
                                            padding: '6px 12px',
                                            background: isAnswered ? '#10b981' : '#f59e0b',
                                            color: 'white',
                                            borderRadius: '20px',
                                            fontSize: '12px',
                                            fontWeight: '600',
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '4px'
                                        }}>
                                            {isAnswered ? '✅ Respondida' : '⏳ Pendiente'}
                                        </div>
                                        
                                        {isExpanded ? 
                                            <ChevronUp size={20} color="var(--text-light)" /> : 
                                            <ChevronDown size={20} color="var(--text-light)" />
                                        }
                                    </div>
                                </div>
                                
                                {/* CONTENIDO EXPANDIDO */}
                                {isExpanded && (
                                    <div style={{ 
                                        padding: '20px', 
                                        borderTop: '1px solid var(--border)',
                                        background: '#fafafa'
                                    }}>
                                        {/* IMÁGENES DE LA PREGUNTA */}
                                        {hasQuestionImages && (
                                            <div style={{ 
                                                marginBottom: '24px',
                                                padding: '16px',
                                                background: 'white',
                                                border: '1px solid #e2e8f0',
                                                borderRadius: '8px'
                                            }}>
                                                <div style={{ 
                                                    display: 'flex', 
                                                    alignItems: 'center', 
                                                    gap: '8px', 
                                                    marginBottom: '12px',
                                                    color: '#3b82f6'
                                                }}>
                                                    <ImageIcon size={16} />
                                                    <strong style={{ fontSize: '15px' }}>
                                                        Imágenes adjuntas a tu pregunta ({question.attachments.length})
                                                    </strong>
                                                </div>
                                                
                                                <div style={{ 
                                                    display: 'flex', 
                                                    flexWrap: 'wrap', 
                                                    gap: '10px'
                                                }}>
                                                    {question.attachments.map((img, index) => {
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
                                                                    cursor: 'pointer',
                                                                    transition: 'transform 0.2s'
                                                                }}
                                                                onClick={() => handleImageClick(imageUrl)}
                                                                onMouseEnter={(e) => e.currentTarget.style.transform = 'scale(1.05)'}
                                                                onMouseLeave={(e) => e.currentTarget.style.transform = 'scale(1)'}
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
                                                                
                                                                {/* Indicador de ver */}
                                                                <div style={{
                                                                    position: 'absolute',
                                                                    bottom: '4px',
                                                                    left: '4px',
                                                                    background: 'rgba(0, 0, 0, 0.6)',
                                                                    color: 'white',
                                                                    borderRadius: '4px',
                                                                    padding: '2px 6px',
                                                                    fontSize: '9px',
                                                                    fontWeight: 'bold',
                                                                    display: 'flex',
                                                                    alignItems: 'center',
                                                                    gap: '2px'
                                                                }}>
                                                                    <Eye size={8} />
                                                                    Ver
                                                                </div>
                                                            </div>
                                                        )
                                                    })}
                                                </div>
                                            </div>
                                        )}
                                        
                                        {/* RESPUESTAS */}
                                        <div>
                                            <h4 style={{ 
                                                fontSize: '16px',
                                                fontWeight: '600',
                                                marginBottom: '16px',
                                                color: 'var(--text)'
                                            }}>
                                                Respuestas ({question.responses?.length || 0})
                                            </h4>
                                            
                                            {(!question.responses || question.responses.length === 0) ? (
                                                <div style={{ 
                                                    textAlign: 'center', 
                                                    padding: '30px 20px',
                                                    background: 'white',
                                                    border: '1px solid var(--border)',
                                                    borderRadius: '8px',
                                                    color: 'var(--text-light)'
                                                }}>
                                                    <MessageSquare size={32} style={{ marginBottom: '12px', opacity: 0.5 }} />
                                                    <p>Aún no hay respuestas para esta pregunta</p>
                                                </div>
                                            ) : (
                                                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                                                    {question.responses.map(response => {
                                                        const hasResponseImages = hasImages(response.attachments)
                                                        const isResponseExpanded = expandedResponses[response.id]
                                                        
                                                        return (
                                                            <div 
                                                                key={response.id}
                                                                style={{
                                                                    background: 'white',
                                                                    border: '1px solid var(--border)',
                                                                    borderRadius: '8px',
                                                                    overflow: 'hidden'
                                                                }}
                                                            >
                                                                <div 
                                                                    onClick={() => toggleResponse(response.id)}
                                                                    style={{
                                                                        padding: '16px',
                                                                        cursor: 'pointer',
                                                                        display: 'flex',
                                                                        justifyContent: 'space-between',
                                                                        alignItems: 'flex-start',
                                                                        transition: 'background 0.2s ease'
                                                                    }}
                                                                >
                                                                    <div style={{ flex: 1 }}>
                                                                        <div style={{ 
                                                                            display: 'flex', 
                                                                            alignItems: 'center', 
                                                                            gap: '8px',
                                                                            marginBottom: '8px'
                                                                        }}>
                                                                            <div style={{
                                                                                width: '32px',
                                                                                height: '32px',
                                                                                background: '#3b82f6',
                                                                                color: 'white',
                                                                                borderRadius: '50%',
                                                                                display: 'flex',
                                                                                alignItems: 'center',
                                                                                justifyContent: 'center',
                                                                                fontSize: '14px',
                                                                                fontWeight: '600'
                                                                            }}>
                                                                                <User size={16} />
                                                                            </div>
                                                                            
                                                                            <div>
                                                                                <div style={{ 
                                                                                    fontWeight: '600',
                                                                                    color: 'var(--text)'
                                                                                }}>
                                                                                    {response.collaborator_name || 'Colaborador'}
                                                                                </div>
                                                                                <div style={{ 
                                                                                    fontSize: '13px', 
                                                                                    color: 'var(--text-light)'
                                                                                }}>
                                                                                    {formatDate(response.created_at)}
                                                                                    {response.response_time_seconds && (
                                                                                        <span style={{ 
                                                                                            marginLeft: '8px',
                                                                                            color: '#10b981'
                                                                                        }}>
                                                                                            • {Math.floor(response.response_time_seconds/60)} min
                                                                                        </span>
                                                                                    )}
                                                                                </div>
                                                                            </div>
                                                                        </div>
                                                                        
                                                                        <div style={{ 
                                                                            fontSize: '15px', 
                                                                            lineHeight: '1.5',
                                                                            color: 'var(--text)'
                                                                        }}>
                                                                            {isResponseExpanded ? 
                                                                                response.body : 
                                                                                response.body.length > 150 ? 
                                                                                `${response.body.substring(0, 150)}...` : 
                                                                                response.body
                                                                            }
                                                                        </div>
                                                                    </div>
                                                                    
                                                                    <div style={{ 
                                                                        display: 'flex', 
                                                                        alignItems: 'center', 
                                                                        gap: '8px',
                                                                        marginLeft: '12px'
                                                                    }}>
                                                                        {hasResponseImages && (
                                                                            <div style={{
                                                                                display: 'flex',
                                                                                alignItems: 'center',
                                                                                gap: '4px',
                                                                                fontSize: '12px',
                                                                                color: '#10b981',
                                                                                padding: '4px 8px',
                                                                                background: 'rgba(16, 185, 129, 0.1)',
                                                                                borderRadius: '4px'
                                                                            }}>
                                                                                <ImageIcon size={12} />
                                                                                {response.attachments.length} imagen(es)
                                                                            </div>
                                                                        )}
                                                                        
                                                                        {isResponseExpanded ? 
                                                                            <ChevronUp size={18} color="var(--text-light)" /> : 
                                                                            <ChevronDown size={18} color="var(--text-light)" />
                                                                        }
                                                                    </div>
                                                                </div>
                                                                
                                                                {/* IMÁGENES DE LA RESPUESTA */}
                                                                {hasResponseImages && isResponseExpanded && (
                                                                    <div style={{ 
                                                                        padding: '16px',
                                                                        borderTop: '1px solid var(--border)',
                                                                        background: '#f8fafc'
                                                                    }}>
                                                                        <div style={{ 
                                                                            display: 'flex', 
                                                                            alignItems: 'center', 
                                                                            gap: '8px', 
                                                                            marginBottom: '12px',
                                                                            color: '#10b981'
                                                                        }}>
                                                                            <ImageIcon size={16} />
                                                                            <strong style={{ fontSize: '15px' }}>
                                                                                Imágenes adjuntas por {response.collaborator_name}
                                                                            </strong>
                                                                        </div>
                                                                        
                                                                        <div style={{ 
                                                                            display: 'flex', 
                                                                            flexWrap: 'wrap', 
                                                                            gap: '10px'
                                                                        }}>
                                                                            {response.attachments.map((img, index) => {
                                                                                const imageUrl = img.thumbnail || img.url || img
                                                                                
                                                                                return (
                                                                                    <div 
                                                                                        key={index}
                                                                                        style={{
                                                                                            position: 'relative',
                                                                                            width: '70px',
                                                                                            height: '70px',
                                                                                            borderRadius: '6px',
                                                                                            overflow: 'hidden',
                                                                                            border: '1px solid #d1d5db',
                                                                                            cursor: 'pointer',
                                                                                            transition: 'transform 0.2s'
                                                                                        }}
                                                                                        onClick={() => handleImageClick(imageUrl)}
                                                                                        onMouseEnter={(e) => e.currentTarget.style.transform = 'scale(1.05)'}
                                                                                        onMouseLeave={(e) => e.currentTarget.style.transform = 'scale(1)'}
                                                                                        title="Haz clic para ver en tamaño completo"
                                                                                    >
                                                                                        <img 
                                                                                            src={imageUrl}
                                                                                            alt={`Imagen de respuesta ${index + 1}`}
                                                                                            style={{
                                                                                                width: '100%',
                                                                                                height: '100%',
                                                                                                objectFit: 'cover'
                                                                                            }}
                                                                                            onError={(e) => {
                                                                                                e.target.onerror = null
                                                                                                e.target.src = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNzAiIGhlaWdodD0iNzAiIHZpZXdCb3g9IjAgMCA3MCA3MCIgZmlsbD0ibm9uZSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cmVjdCB3aWR0aD0iNzAiIGhlaWdodD0iNzAiIGZpbGw9IiNGM0Y0RjYiLz48Y2lyY2xlIGN4PSIzNSIgY3k9IjI1IiByPSI4IiBmaWxsPSIjRDVERjVFIi8+PHBhdGggZD0iTTUwIDUwTDUwIDUwTDUwIDUwTDUwIDUwWiIgZmlsbD0iI0QxRDRENCIvPjwvc3ZnPgo='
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
                                                                                    </div>
                                                                                )
                                                                            })}
                                                                        </div>
                                                                    </div>
                                                                )}
                                                            </div>
                                                        )
                                                    })}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                )}
                            </div>
                        )
                    })}
                </div>
            )}

            {/* ESTILOS ADICIONALES */}
            <style>{`
                .card:hover {
                    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
                }
                
                .spinner {
                    border: 2px solid #f3f3f3;
                    border-top: 2px solid var(--accent);
                    border-radius: 50%;
                    animation: spin 1s linear infinite;
                }
                
                @keyframes spin {
                    0% { transform: rotate(0deg); }
                    100% { transform: rotate(360deg); }
                }
            `}</style>
        </div>
    )
}