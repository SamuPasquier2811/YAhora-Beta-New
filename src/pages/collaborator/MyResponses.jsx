import React, { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { Clock, Star, MessageSquare } from 'lucide-react'

export default function MyResponses({ collaboratorId }) {
    const [responses, setResponses] = useState([])
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        const fetchMyResponses = async () => {
            try {
                const { data, error } = await supabase
                    .from('responses')
                    .select(`
                        id,
                        body,
                        earnings,
                        created_at,
                        is_helpful,
                        user_rating,
                        questions (
                            id,
                            body,
                            category
                        )
                    `)
                    .eq('collaborator_id', collaboratorId)
                    .order('created_at', { ascending: false })
                    .limit(50)

                if (error) throw error
                setResponses(data || [])
            } catch (error) {
                console.error('Error:', error)
            } finally {
                setLoading(false)
            }
        }

        fetchMyResponses()
    }, [collaboratorId])

    const formatDate = (date) => {
        return new Date(date).toLocaleDateString('es-BO', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        })
    }

    if (loading) {
        return (
            <div style={{ textAlign: 'center', padding: '40px' }}>
                <div className="spinner" style={{ width: '40px', height: '40px', margin: '0 auto' }}></div>
            </div>
        )
    }

    return (
        <div>
            <h3 style={{ fontSize: '20px', fontWeight: '600', marginBottom: '24px' }}>
                Mis Respuestas
            </h3>

            {responses.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-light)' }}>
                    <MessageSquare size={48} style={{ marginBottom: '16px', opacity: 0.5 }} />
                    <div>No has respondido preguntas aún</div>
                </div>
            ) : (
                <div style={{ display: 'grid', gap: '16px' }}>
                    {responses.map(response => (
                        <div 
                            key={response.id}
                            style={{
                                padding: '20px',
                                border: '1px solid var(--border)',
                                borderRadius: '12px',
                                background: 'white'
                            }}
                        >
                            <div style={{ 
                                display: 'flex', 
                                justifyContent: 'space-between',
                                marginBottom: '12px',
                                alignItems: 'flex-start'
                            }}>
                                <div>
                                    <div style={{ 
                                        display: 'flex', 
                                        alignItems: 'center', 
                                        gap: '8px',
                                        marginBottom: '4px'
                                    }}>
                                        <Clock size={14} color="var(--text-light)" />
                                        <span style={{ fontSize: '13px', color: 'var(--text-light)' }}>
                                            {formatDate(response.created_at)}
                                        </span>
                                    </div>
                                    
                                    {response.questions?.category && (
                                        <div style={{
                                            display: 'inline-block',
                                            padding: '4px 12px',
                                            background: '#f3f4f6',
                                            borderRadius: '20px',
                                            fontSize: '12px',
                                            fontWeight: '500',
                                            marginTop: '8px'
                                        }}>
                                            {response.questions.category}
                                        </div>
                                    )}
                                </div>
                                
                                <div style={{ textAlign: 'right' }}>
                                    <div style={{ 
                                        fontSize: '18px', 
                                        fontWeight: '700',
                                        color: '#10b981'
                                    }}>
                                        +{response.earnings} Bs
                                    </div>
                                    <div style={{ fontSize: '12px', color: 'var(--text-light)' }}>
                                        Ganancias
                                    </div>
                                </div>
                            </div>
                            
                            <div style={{ marginBottom: '16px' }}>
                                <div style={{ 
                                    fontSize: '13px', 
                                    color: 'var(--text-light)',
                                    marginBottom: '8px',
                                    fontWeight: '500'
                                }}>
                                    Pregunta original:
                                </div>
                                <div style={{
                                    padding: '12px',
                                    background: '#f8fafc',
                                    borderRadius: '8px',
                                    fontSize: '14px',
                                    lineHeight: '1.5'
                                }}>
                                    {response.questions?.body || 'Pregunta no disponible'}
                                </div>
                            </div>
                            
                            <div>
                                <div style={{ 
                                    fontSize: '13px', 
                                    color: 'var(--text-light)',
                                    marginBottom: '8px',
                                    fontWeight: '500'
                                }}>
                                    Tu respuesta:
                                </div>
                                <div style={{
                                    fontSize: '15px',
                                    lineHeight: '1.6'
                                }}>
                                    {response.body}
                                </div>
                            </div>
                            
                            <div style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                marginTop: '16px',
                                paddingTop: '16px',
                                borderTop: '1px solid var(--border)'
                            }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    <Star size={16} color={response.user_rating ? '#f59e0b' : '#d1d5db'} />
                                    <span style={{ 
                                        fontSize: '14px',
                                        color: response.user_rating ? '#f59e0b' : 'var(--text-light)'
                                    }}>
                                        {response.user_rating ? `Calificación: ${response.user_rating}/5` : 'Sin calificar'}
                                    </span>
                                </div>
                                
                                <div style={{ 
                                    fontSize: '13px', 
                                    color: response.is_helpful === true ? '#10b981' : 
                                            response.is_helpful === false ? '#ef4444' : 'var(--text-light)'
                                }}>
                                    {response.is_helpful === true ? '✓ Útil' : 
                                        response.is_helpful === false ? '✗ No útil' : 'No evaluado'}
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    )
}