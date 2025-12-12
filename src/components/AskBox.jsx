import React, { useState, useEffect } from 'react'
import { supabase } from '../lib/supabaseClient'
import { useNavigate } from 'react-router-dom'
import { Send, Upload, Image as ImageIcon, X, Zap, Crown } from 'lucide-react'

export default function AskBox({ session, onSent, onRequirePurchase, userCredits, freeQuestionsUsed }) {
    const [text, setText] = useState('')
    const [category, setCategory] = useState('General')
    const [loading, setLoading] = useState(false)
    const [canUploadFiles, setCanUploadFiles] = useState(false)
    const [attachments, setAttachments] = useState([])
    const navigate = useNavigate()

    const categories = [
        'General',
        'Tareas Académicas',
        'Tecnología',
        'Programación',
        'Diseño',
        'Cocina y Recetas',
        'Viajes y Turismo',
        'Compras y Recomendaciones',
        'Idiomas',
        'Deportes',
        'Música',
        'Arte y Cultura',
        'Videojuegos',
        'Estilo de Vida'
    ]

    // Verificar si puede subir archivos (solo imágenes ahora)
    useEffect(() => {
        if (!userCredits) {
            setCanUploadFiles(false)
            return
        }

        // console.log('DEBUG - Verificando upload:', userCredits)
        
        const now = new Date()
        let canUpload = false
        
        // Plan Pro: response_time_preference = 3 Y tiene preguntas disponibles
        if (userCredits.response_time_preference === 3 && userCredits.paid_questions_available > 0) {
            canUpload = true
        }
        
        // Plan Premium: response_time_preference = 5 Y tiene preguntas disponibles
        if (userCredits.response_time_preference === 5 && userCredits.paid_questions_available > 0) {
            canUpload = true
        }
        
        // Verificar si tiene premium activo
        if (userCredits.premium_until) {
            const premiumActive = new Date(userCredits.premium_until) > now
            if (premiumActive) {
                canUpload = true
            }
        }
        
        setCanUploadFiles(canUpload)
    }, [userCredits])

    // FUNCIÓN CLAVE: Verificar si el usuario puede hacer preguntas
    const checkUserCanAsk = async () => {
        if (!session?.user?.id) return { canAsk: false, reason: 'No autenticado' }
        
        try {
            // 1. Verificar si tiene premium activo
            const now = new Date()
            if (userCredits?.premium_until && new Date(userCredits.premium_until) > now) {
                return { 
                    canAsk: true, 
                    isPremium: true, 
                    responseTime: userCredits.response_time_preference || 7 
                }
            }
            
            // 2. Verificar si tiene preguntas pagadas disponibles
            if (userCredits?.paid_questions_available > 0) {
                return { 
                    canAsk: true, 
                    isPaid: true, 
                    questionsLeft: userCredits.paid_questions_available,
                    responseTime: userCredits.response_time_preference || 7
                }
            }
            
            // 3. Verificar preguntas gratis usadas
            if (freeQuestionsUsed < 2) {
                return { 
                    canAsk: true, 
                    isFree: true, 
                    freeLeft: 2 - freeQuestionsUsed,
                    responseTime: 7
                }
            }
            
            // 4. No puede preguntar
            return { canAsk: false, reason: 'Sin créditos disponibles' }
            
        } catch (error) {
            console.error('Error verificando créditos:', error)
            return { canAsk: false, reason: 'Error del sistema' }
        }
    }

    const sendQuestion = async (e) => {
        e.preventDefault()
        
        if (!session) {
            navigate('/login')
            return
        }

        if (!text.trim()) {
            alert('Por favor, escribe tu pregunta')
            return
        }
        
        // Verificar si puede hacer la pregunta
        const canAskResult = await checkUserCanAsk()
        
        if (!canAskResult.canAsk) {
            alert(`No puedes hacer más preguntas. ${canAskResult.reason || 'Necesitas adquirir un plan.'}`)
            onRequirePurchase && onRequirePurchase()
            return
        }
        
        setLoading(true)
        
        try {
            // Subir IMÁGENES si tiene adjuntos y permiso
            let attachmentUrls = []
            if (canUploadFiles && attachments.length > 0) {
                for (const file of attachments) {
                    const fileExt = file.name.split('.').pop()
                    const fileName = `${session.user.id}_${Date.now()}_${Math.random().toString(36).substring(2)}.${fileExt}`
                    const filePath = `attachments/${fileName}`
                    
                    const { error: uploadError } = await supabase.storage
                        .from('attachments')
                        .upload(filePath, file)
                    
                    if (!uploadError) {
                        const { data: { publicUrl } } = supabase.storage
                            .from('attachments')
                            .getPublicUrl(filePath)
                        attachmentUrls.push({
                            url: publicUrl,
                            name: file.name,
                            type: file.type,
                            // Agregar thumbnail para previsualización más rápida
                            thumbnail: `${publicUrl}?width=200&height=150&resize=cover`
                        })
                    }
                }
            }
            
            // Determinar el tiempo de respuesta correcto
            const isFreeQuestion = canAskResult.isFree || false
            let responseTime = 7 // Default

            // console.log('=== DEBUG: DETERMINANDO TIEMPO ===')
            // console.log('canAskResult:', canAskResult)
            // console.log('userCredits:', userCredits)

            // IMPORTANTE: Usar responseTime del resultado de checkUserCanAsk()
            if (canAskResult.responseTime) {
                responseTime = canAskResult.responseTime
                // console.log('✓ Usando responseTime de canAskResult:', responseTime)
            } else if (canAskResult.isPremium || canAskResult.isPaid) {
                responseTime = userCredits?.response_time_preference || 7
                // console.log('✓ Usando response_time_preference:', responseTime)
            } else if (canAskResult.isFree) {
                responseTime = 7
                // console.log('✓ Pregunta gratis: 7 minutos')
            }

            // VALIDACIÓN CRÍTICA
            if (![3, 5, 7].includes(responseTime)) {
                // console.warn(`⚠ responseTime inválido: ${responseTime}. Usando 7 como fallback.`)
                responseTime = 7
            }
            
            // console.log('✓ responseTime final validado:', responseTime)
            
            // Calcular fecha de expiración - FORMA CORRECTA Y CON DEPURACIÓN
            const now = new Date()
            // Usar getTime() para evitar problemas de zona horaria
            const expiresAt = new Date(now.getTime() + (responseTime * 60 * 1000))
            
            // console.log('=== CÁLCULO DE EXPIRACIÓN ===')
            // console.log('Ahora:', now.toISOString())
            // console.log('ResponseTime:', responseTime, 'minutos')
            // console.log('ExpiresAt calculado:', expiresAt.toISOString())
            // console.log('Diferencia real minutos:', (expiresAt.getTime() - now.getTime()) / (60 * 1000))
            
            // Insertar la pregunta
            const payload = {
                user_id: session.user.id,
                body: text.trim(),
                category: category,
                free_question: isFreeQuestion,
                status: 'pending',
                expires_at: expiresAt.toISOString(),
                response_time_minutes: responseTime,  // ESTO ES CLAVE
                attachments: attachmentUrls.length > 0 ? attachmentUrls : null
            }
            
            // console.log('Payload completo:', payload)
            
            // JUSTO ANTES DE GUARDAR - VERIFICACIÓN FINAL
            // console.log('=== VERIFICACIÓN FINAL ANTES DE GUARDAR ===')
            // console.log('response_time_minutes a guardar:', responseTime)
            // console.log('expires_at a guardar:', expiresAt.toISOString())
            
            const { data, error: insertError } = await supabase
                .from('questions')
                .insert([payload])
                .select()
                .single()
                
            if (insertError) throw insertError
            
            // VERIFICAR LO QUE REALMENTE SE GUARDÓ
            // console.log('=== LO QUE REALMENTE SE GUARDÓ EN BD ===')
            // console.log('ID:', data.id)
            // console.log('response_time_minutes guardado:', data.response_time_minutes)
            // console.log('expires_at guardado:', data.expires_at)
            // console.log('created_at guardado:', data.created_at)
            
            // Verificar si lo guardado coincide con lo calculado
            const expectedExpiresAt = new Date(now.getTime() + (responseTime * 60 * 1000))
            const actualExpiresAt = new Date(data.expires_at)
            const diffMinutes = Math.round((actualExpiresAt.getTime() - expectedExpiresAt.getTime()) / (60 * 1000))
            
            if (Math.abs(diffMinutes) > 0) {
                // console.error('❌ ¡DISCREPANCIA! Diferencia de minutos:', diffMinutes)
                // console.error('Se esperaba:', expectedExpiresAt.toISOString())
                // console.error('Se guardó:', actualExpiresAt.toISOString())
                
                // Intentar corregir automáticamente
                try {
                    const { error: updateError } = await supabase
                        .from('questions')
                        .update({ expires_at: expectedExpiresAt.toISOString() })
                        .eq('id', data.id)
                    
                    if (!updateError) {
                        console.log('✅ Corregido automáticamente en BD')
                        data.expires_at = expectedExpiresAt.toISOString()
                    }
                } catch (updateErr) {
                    console.error('Error al corregir:', updateErr)
                }
            } else {
                console.log('✅ ¡Todo correcto! expires_at guardado coincide con lo calculado')
            }
            
            // Si es pregunta pagada, actualizar créditos
            if (!isFreeQuestion && canAskResult.isPaid) {
                const newPaidCount = Math.max(0, (userCredits.paid_questions_available || 0) - 1)
                
                let updateData = {
                    paid_questions_available: newPaidCount,
                    last_updated: new Date().toISOString()
                }
                
                // Resetear response_time_preference si se acabaron las preguntas
                if (newPaidCount === 0 && (userCredits.response_time_preference === 3 || userCredits.response_time_preference === 5)) {
                    const now = new Date()
                    const hasActivePremium = userCredits.premium_until && new Date(userCredits.premium_until) > now
                    
                    if (!hasActivePremium) {
                        updateData.response_time_preference = 7
                        // console.log('DEBUG: Reseteando response_time_preference a 7')
                    }
                }
                
                await supabase
                    .from('user_credits')
                    .update(updateData)
                    .eq('user_id', session.user.id)
            }
            
            // Limpiar y notificar
            setText('')
            setAttachments([])
            onSent && onSent(data)
            alert(`✅ Pregunta enviada. Recibirás respuestas en ${responseTime} minutos${attachmentUrls.length > 0 ? ' con imágenes adjuntas' : ''}.`)
            
        } catch (err) {
            console.error('Error al enviar pregunta:', err)
            alert('❌ Error al enviar la pregunta. Intenta nuevamente.')
        } finally {
            setLoading(false)
        }
    }

    const handleFileUpload = (e) => {
        if (!canUploadFiles) {
            alert('Esta función está disponible solo para planes Pro y Premium')
            return
        }
        
        const files = Array.from(e.target.files)
        
        // Validar que sean solo imágenes
        const imageFiles = files.filter(file => {
            const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp']
            const maxSize = 10 * 1024 * 1024 // 10MB
            
            if (!validTypes.includes(file.type)) {
                alert(`❌ Solo se permiten imágenes (JPG, PNG, GIF, WebP).\nArchivo rechazado: ${file.name}`)
                return false
            }
            
            if (file.size > maxSize) {
                alert(`❌ La imagen es demasiado grande (máx. 10MB): ${file.name}`)
                return false
            }
            
            return true
        })
        
        setAttachments(prev => [...prev, ...imageFiles])
    }

    const removeAttachment = (index) => {
        setAttachments(prev => prev.filter((_, i) => i !== index))
    }

    // Previsualizar imagen antes de enviar
    const getImagePreview = (file) => {
        return URL.createObjectURL(file)
    }

    const getUserStatusMessage = () => {
        if (!session) return 'Inicia sesión para preguntar'
        
        if (userCredits?.premium_until && new Date(userCredits.premium_until) > new Date()) {
            return `⭐ Premium activo hasta ${new Date(userCredits.premium_until).toLocaleDateString()}`
        }
        
        if (userCredits?.paid_questions_available > 0) {
            return `💎 ${userCredits.paid_questions_available} pregunta(s) pagadas disponibles`
        }
        
        if (freeQuestionsUsed < 2) {
            return `🆓 ${2 - freeQuestionsUsed}/2 preguntas gratis restantes`
        }
        
        return '❌ Sin créditos disponibles'
    }

    return (
        <div className="card">
            <div className="card-content">
                <div className="card-header">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                        <div>
                            <h2 className="card-title">¿Qué necesitas saber?</h2>
                            <p className="card-subtitle">
                                Haz tu pregunta y recibe respuestas de nuestra comunidad
                            </p>
                        </div>
                        <div style={{
                            padding: '8px 16px',
                            background: userCredits?.premium_until && new Date(userCredits.premium_until) > new Date() ? 
                                        'linear-gradient(135deg, #8b5cf6, #7c3aed)' :
                                        userCredits?.paid_questions_available > 0 ? 
                                        'linear-gradient(135deg, #3b82f6, #1d4ed8)' :
                                        freeQuestionsUsed < 2 ? 
                                        'linear-gradient(135deg, #10b981, #059669)' :
                                        '#ef4444',
                            color: 'white',
                            borderRadius: '20px',
                            fontSize: '14px',
                            fontWeight: '600',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px'
                        }}>
                            {getUserStatusMessage()}
                            {canUploadFiles && (
                                <span style={{
                                    background: 'rgba(255, 255, 255, 0.3)',
                                    padding: '2px 8px',
                                    borderRadius: '12px',
                                    fontSize: '12px',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '4px'
                                }}>
                                    📸 Puede adjuntar fotos
                                </span>
                            )}
                        </div>
                    </div>
                </div>

                <div className="textarea-container">
                    <textarea
                        className="textarea-main"
                        placeholder="Describe tu pregunta de manera clara y específica para obtener mejores respuestas..."
                        value={text}
                        onChange={(e) => setText(e.target.value)}
                        maxLength={500}
                    />
                    <div className="textarea-footer">
                        <span>{text.length}/500 caracteres</span>
                        <span>
                            {userCredits?.response_time_preference ? 
                                `⚡ Respuestas en ${userCredits.response_time_preference} min` : 
                                'Respuestas en 7 min'
                            }
                        </span>
                    </div>
                </div>

                {/* MOSTRAR PREVIEW DE IMÁGENES ADJUNTAS */}
                {attachments.length > 0 && (
                    <div className="attachments-container">
                        <h4 style={{ fontSize: '14px', fontWeight: '600', marginBottom: '12px' }}>
                            <ImageIcon size={16} style={{ marginRight: '8px', verticalAlign: 'middle' }} />
                            Fotos adjuntas ({attachments.length})
                        </h4>
                        <div style={{ 
                            display: 'flex', 
                            flexWrap: 'wrap', 
                            gap: '12px',
                            marginBottom: '16px'
                        }}>
                            {attachments.map((file, index) => (
                                <div key={index} style={{
                                    position: 'relative',
                                    width: '100px',
                                    height: '100px',
                                    borderRadius: '8px',
                                    overflow: 'hidden',
                                    border: '1px solid #e5e7eb'
                                }}>
                                    <img 
                                        src={getImagePreview(file)}
                                        alt={`Previsualización ${index + 1}`}
                                        style={{
                                            width: '100%',
                                            height: '100%',
                                            objectFit: 'cover'
                                        }}
                                    />
                                    <button 
                                        onClick={() => removeAttachment(index)}
                                        style={{
                                            position: 'absolute',
                                            top: '4px',
                                            right: '4px',
                                            background: 'rgba(239, 68, 68, 0.9)',
                                            color: 'white',
                                            border: 'none',
                                            borderRadius: '50%',
                                            width: '24px',
                                            height: '24px',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            cursor: 'pointer',
                                            fontSize: '14px',
                                            padding: 0
                                        }}
                                        title="Eliminar imagen"
                                    >
                                        <X size={14} />
                                    </button>
                                    <div style={{
                                        position: 'absolute',
                                        bottom: 0,
                                        left: 0,
                                        right: 0,
                                        background: 'rgba(0, 0, 0, 0.6)',
                                        color: 'white',
                                        fontSize: '10px',
                                        padding: '2px 4px',
                                        textAlign: 'center',
                                        overflow: 'hidden',
                                        textOverflow: 'ellipsis',
                                        whiteSpace: 'nowrap'
                                    }}>
                                        {file.name.length > 15 ? `${file.name.substring(0, 12)}...` : file.name}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                <div className="disclaimer">
                    <strong>⚠️ Importante</strong>
                    <p>Esta plataforma no proporciona asesoramiento médico, legal o financiero profesional. Para esos temas, consulta con un especialista certificado.</p>
                </div>

                <div className="ask-controls">
                    <select
                        className="select-category"
                        value={category}
                        onChange={(e) => setCategory(e.target.value)}
                    >
                        {categories.map((cat, index) => (
                            <option key={index} value={cat}>
                                {cat}
                            </option>
                        ))}
                    </select>

                    {/* BOTÓN DE ADJUNTAR - AHORA SOLO PARA IMÁGENES */}
                    <div style={{ position: 'relative', display: 'inline-block' }}>
                        <button
                            className={`button-upload ${canUploadFiles ? '' : 'disabled'}`}
                            disabled={!canUploadFiles}
                            onClick={() => {
                                if (!canUploadFiles) {
                                    alert('Adjuntar fotos está disponible solo para planes Pro y Premium')
                                    return
                                }
                                document.getElementById('question-images-upload').click()
                            }}
                            title={canUploadFiles ? "Adjuntar fotos (solo imágenes)" : "Disponible en planes Pro/Premium"}
                        >
                            {canUploadFiles ? (
                                <>
                                    <ImageIcon size={16} />
                                    <span>Adjuntar fotos</span>
                                </>
                            ) : (
                                <>
                                    <ImageIcon size={16} />
                                    <span>Pro/Premium</span>
                                </>
                            )}
                        </button>
                        {/* CAMBIADO: accept="image/*" SOLO IMÁGENES */}
                        <input
                            id="question-images-upload"
                            type="file"
                            multiple
                            accept="image/*"
                            onChange={handleFileUpload}
                            style={{ 
                                position: 'absolute',
                                top: 0,
                                left: 0,
                                width: '100%',
                                height: '100%',
                                opacity: 0,
                                cursor: canUploadFiles ? 'pointer' : 'not-allowed'
                            }}
                            disabled={!canUploadFiles}
                        />
                    </div>

                    <button
                        className="button-primary"
                        onClick={sendQuestion}
                        disabled={loading || !text.trim()}
                    >
                        {loading ? (
                            <>
                                <span className="spinner"></span>
                                <span>Enviando...</span>
                            </>
                        ) : (
                            <>
                                <Send size={16} />
                                <span>Enviar Pregunta</span>
                            </>
                        )}
                    </button>
                </div>

                <div style={{ 
                    marginTop: '20px',
                    padding: '12px',
                    background: '#f8fafc',
                    border: '1px solid #e2e8f0',
                    borderRadius: '8px',
                    fontSize: '13px'
                }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                        <Zap size={14} color="#f59e0b" />
                        <strong>Planes disponibles:</strong>
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <div style={{ width: '12px', height: '12px', background: '#f093fb', borderRadius: '50%' }}></div>
                            <span>Básico (6.99 Bs): 10 preguntas</span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <div style={{ width: '12px', height: '12px', background: '#4facfe', borderRadius: '50%' }}></div>
                            <span>Pro (15.99 Bs): 3 preguntas + 3 min + Adjuntar fotos</span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <div style={{ width: '12px', height: '12px', background: '#43e97b', borderRadius: '50%' }}></div>
                            <span>Premium (29.99 Bs): Ilimitado 24h + 5 min + Adjuntar fotos</span>
                        </div>
                    </div>
                    <div style={{ 
                        marginTop: '10px', 
                        padding: '8px', 
                        background: '#fef3c7', 
                        borderRadius: '6px',
                        fontSize: '12px',
                        color: '#92400e'
                    }}>
                        <strong>💡 Nota:</strong> Solo los planes Pro y Premium permiten adjuntar fotos (JPG, PNG, GIF, WebP, máx. 10MB cada una).
                    </div>
                </div>
            </div>
        </div>
    )
}