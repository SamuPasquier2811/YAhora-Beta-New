import React, { useState } from 'react'
import { X, Upload, Check, Image as ImageIcon } from 'lucide-react'
import { supabase } from '../lib/supabaseClient'

export default function BenefitsModal({ isOpen, onClose, userId, benefit }) {
    const [file, setFile] = useState(null)
    const [loading, setLoading] = useState(false)
    const [message, setMessage] = useState('')
    const [uploaded, setUploaded] = useState(false)

    // Mapeo de beneficios a imágenes de QR
    const getQRImage = (benefitId) => {
        const qrImages = {
            'free': '/QR7.jpg',      // O la que corresponda para free
            'basic': '/QR7.jpg',     // Básico 6.99 Bs
            'pro': '/QR16.jpg',      // Pro 15.99 Bs
            'premium': '/QR30.jpg'   // Premium 29.99 Bs
        }
        return qrImages[benefitId] || '/QR7.jpg'
    }

    const getPlanDetails = (benefitId) => {
        const plans = {
            'free': { 
                type: 'free', 
                questions: 2,
                response_time: 7,
                duration_days: null,
                price: 0,
                can_upload_files: false
            },
            'basic': { 
                type: 'basic', 
                questions: 10,
                response_time: 7,
                duration_days: null,
                price: 6.99,
                can_upload_files: false,
                qrImage: '/QR7.jpg'
            },
            'pro': { 
                type: 'pro', 
                questions: 3,
                response_time: 3,
                duration_days: null,
                price: 15.99,
                can_upload_files: true,
                qrImage: '/QR16.jpg'
            },
            'premium': { 
                type: 'premium', 
                questions: 999,
                response_time: 5,
                duration_days: 1,
                price: 29.99,
                can_upload_files: true,
                qrImage: '/QR30.jpg'
            }
        }
        return plans[benefitId] || plans['basic']
    }

    const handleFileUpload = (e) => {
        const selectedFile = e.target.files[0]
        if (selectedFile) {
            if (selectedFile.size > 5 * 1024 * 1024) {
                setMessage('El archivo es demasiado grande (máx. 5MB)')
                return
            }
            setFile(selectedFile)
            setUploaded(true)
            setMessage('')
        }
    }

    const handleSubmit = async () => {
        if (!file) {
            setMessage('Debes subir el comprobante primero')
            return
        }

        if (!benefit || !userId) {
            setMessage('Error: Información incompleta')
            return
        }

        setLoading(true)
        setMessage('')

        try {
            const fileExt = file.name.split('.').pop()
            const fileName = `${userId}_${Date.now()}.${fileExt}`
            const filePath = `receipts/${fileName}`

            const { data: uploadData, error: uploadError } = await supabase.storage
                .from('receipts')
                .upload(filePath, file)

            if (uploadError) {
                console.error('Error subiendo archivo:', uploadError)
                throw new Error('Error al subir el comprobante: ' + uploadError.message)
            }

            const { data: { publicUrl } } = supabase.storage
                .from('receipts')
                .getPublicUrl(filePath)

            const planDetails = getPlanDetails(benefit.id)
            
            let validUntil = null
            if (planDetails.duration_days) {
                const expiryDate = new Date()
                expiryDate.setDate(expiryDate.getDate() + planDetails.duration_days)
                validUntil = expiryDate.toISOString()
            }

            const paymentData = {
                user_id: userId,
                plan_type: planDetails.type,
                amount: planDetails.price,
                receipt_url: publicUrl,
                status: 'pending',
                questions_granted: planDetails.questions,
                valid_until: validUntil,
                created_at: new Date().toISOString()
            }

            console.log('Insertando pago:', paymentData)

            const { error: paymentError } = await supabase
                .from('payments')
                .insert([paymentData])

            if (paymentError) {
                console.error('Error insertando pago:', paymentError)
                throw new Error('Error al registrar el pago: ' + paymentError.message)
            }

            // Crear notificación de confirmación
            await supabase
                .from('notifications')
                .insert([{
                    user_id: userId,
                    type: 'system',
                    title: '✅ Pago Registrado',
                    message: 'Tu comprobante ha sido recibido. Está pendiente de verificación. Recibirás una notificación cuando sea aprobado.',
                    data: {
                        plan_type: planDetails.type,
                        amount: planDetails.price,
                        questions: planDetails.questions
                    },
                    created_at: new Date().toISOString()
                }])

            setMessage('✅ Comprobante enviado. Recibirás una notificación cuando sea aprobado.')
            
            setTimeout(() => {
                onClose()
                setFile(null)
                setUploaded(false)
                setMessage('')
            }, 3000)

        } catch (error) {
            console.error('Error:', error)
            setMessage(`❌ ${error.message}`)
        } finally {
            setLoading(false)
        }
    }

    if (!isOpen || !benefit) return null

    const planDetails = getPlanDetails(benefit.id)
    const isProOrPremium = benefit.id === 'pro' || benefit.id === 'premium'
    const qrImageSrc = getQRImage(benefit.id)

    return (
        <div className="modal-overlay" onClick={onClose}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
                <div className="modal-header">
                    <h3 className="modal-title">Adquirir {benefit.title}</h3>
                    <button className="modal-close" onClick={onClose}>
                        <X size={20} />
                    </button>
                </div>

                <div className="modal-body">
                    <div style={{ textAlign: 'center', marginBottom: '24px' }}>
                        <div style={{ 
                            fontSize: '32px', 
                            fontWeight: '800',
                            color: benefit.color,
                            marginBottom: '8px'
                        }}>
                            {benefit.price}
                        </div>
                        <p style={{ 
                            fontSize: '16px',
                            color: '#6b7280',
                            marginBottom: '6px'
                        }}>
                            {benefit.description}
                        </p>
                        {isProOrPremium && (
                            <div style={{
                                display: 'inline-block',
                                padding: '6px 12px',
                                background: '#fef3c7',
                                border: '1px solid #fbbf24',
                                borderRadius: '20px',
                                fontSize: '14px',
                                color: '#92400e',
                                marginTop: '4px',
                                marginBottom: '20px',
                                fontWeight: '600'
                            }}>
                                ⚡ Respuestas más rápidas
                            </div>
                        )}
                    </div>

                    <div className="qr-section">
                        <div className="qr-container">
                            <div style={{
                                width: 'min(310px, 90vw)',  // Máximo 300px, mínimo 90% del ancho de pantalla
                                height: 'min(310px, 90vw)', // Misma lógica para alto
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                justifyContent: 'center',
                                background: '#f8fafc',
                                borderRadius: '8px',
                                color: '#6b7280',
                                fontSize: '12px',
                                textAlign: 'center',
                                padding: '20px',
                                marginTop: '40px',
                                marginBottom: '40px',
                            }}>
                                {/* IMAGEN DE QR PERSONALIZADA */}
                                <div style={{
                                    width: '250px',
                                    height: '300px',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    marginBottom: '16px',
                                    borderRadius: '8px',
                                    overflow: 'hidden',
                                    border: '2px solid #e5e7eb',
                                    backgroundColor: '#f8fafc' 
                                }}>
                                    <img 
                                        src={qrImageSrc}
                                        alt={`QR para pagar ${benefit.title}`}
                                        style={{
                                            width: '100%',
                                            height: '100%',
                                            objectFit: 'contain',
                                            padding: '10px',
                                            backgroundColor: 'white',
                                        }}
                                        onError={(e) => {
                                            console.error(`Error cargando QR: ${qrImageSrc}`);
                                            e.target.onerror = null;
                                            e.target.src = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjAwIiBoZWlnaHQ9IjIwMCIgdmlld0JveD0iMCAwIDIwMCAyMDAiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PHJlY3Qgd2lkdGg9IjIwMCIgaGVpZ2h0PSIyMDAiIGZpbGw9IiNGM0Y0RjYiLz48dGV4dCB4PSI1MCUiIHk9IjUwJSIgZm9udC1mYW1pbHk9IkFyaWFsIiBmb250LXNpemU9IjE0IiBmaWxsPSIjNkI3MjgwIiB0ZXh0LWFuY2hvcj0ibWlkZGxlIiBkeT0iLjNlbSI+UVIgTm8gRGlzcG9uaWJsZTwvdGV4dD48L3N2Zz4=';
                                        }}
                                    />
                                </div>
                                <div style={{ marginTop: '12px' }}>
                                    <strong>ESCANEA PARA PAGAR</strong>
                                </div>
                                <div style={{ fontSize: '11px', marginTop: '4px' }}>
                                    Usa tu app de banca móvil
                                </div>
                            </div>
                        </div>
                        
                        <div className="qr-instructions">
                            <div className="qr-amount">{benefit.price}</div>
                            <p className="qr-description">Escanea el código QR con tu app de pagos</p>
                            
                            <div style={{ 
                                marginTop: '12px',
                                padding: '12px',
                                background: '#f0f9ff',
                                border: '1px solid #bae6fd',
                                borderRadius: '8px',
                                fontSize: '13px'
                            }}>
                                <div style={{ 
                                    display: 'flex', 
                                    alignItems: 'center', 
                                    gap: '8px',
                                    marginBottom: '8px'
                                }}>
                                    <div style={{
                                        width: '24px',
                                        height: '24px',
                                        background: '#3b82f6',
                                        color: 'white',
                                        borderRadius: '6px',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center'
                                    }}>
                                        📋
                                    </div>
                                    <strong style={{ color: '#1e40af' }}>Beneficios que recibirás:</strong>
                                </div>
                                
                                <ul style={{ 
                                    marginTop: '6px', 
                                    paddingLeft: '10px',
                                    listStyleType: 'none'
                                }}>
                                    <li style={{ 
                                        display: 'flex', 
                                        alignItems: 'center', 
                                        gap: '8px',
                                        marginBottom: '6px',
                                        color: '#374151'
                                    }}>
                                        <div style={{
                                            width: '18px',
                                            height: '18px',
                                            background: '#10b981',
                                            color: 'white',
                                            borderRadius: '50%',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            fontSize: '10px'
                                        }}>
                                            ✓
                                        </div>
                                        <span>
                                            <strong>{planDetails.questions === 999 ? 'Preguntas ilimitadas' : `${planDetails.questions} preguntas`}</strong>
                                        </span>
                                    </li>
                                    
                                    <li style={{ 
                                        display: 'flex', 
                                        alignItems: 'center', 
                                        gap: '8px',
                                        marginBottom: '6px',
                                        color: '#374151'
                                    }}>
                                        <div style={{
                                            width: '18px',
                                            height: '18px',
                                            background: '#3b82f6',
                                            color: 'white',
                                            borderRadius: '50%',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            fontSize: '10px'
                                        }}>
                                            ⏱
                                        </div>
                                        <span>
                                            <strong>Respuestas en {planDetails.response_time} minutos</strong>
                                        </span>
                                    </li>
                                    
                                    {planDetails.duration_days && (
                                        <li style={{ 
                                            display: 'flex', 
                                            alignItems: 'center', 
                                            gap: '8px',
                                            marginBottom: '6px',
                                            color: '#374151'
                                        }}>
                                            <div style={{
                                                width: '18px',
                                                height: '18px',
                                                background: '#8b5cf6',
                                                color: 'white',
                                                borderRadius: '50%',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                fontSize: '10px'
                                            }}>
                                                📅
                                            </div>
                                            <span>
                                                <strong>Válido por {planDetails.duration_days} día{planDetails.duration_days !== 1 ? 's' : ''}</strong>
                                            </span>
                                        </li>
                                    )}
                                    
                                    {isProOrPremium && (
                                        <li style={{ 
                                            display: 'flex', 
                                            alignItems: 'center', 
                                            gap: '8px',
                                            marginBottom: '6px',
                                            color: '#374151',
                                            padding: '6px',
                                            background: 'rgba(139, 92, 246, 0.08)',
                                            borderRadius: '6px',
                                            borderLeft: '3px solid #8b5cf6'
                                        }}>
                                            <div style={{
                                                width: '18px',
                                                height: '18px',
                                                background: '#8b5cf6',
                                                color: 'white',
                                                borderRadius: '50%',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                fontSize: '10px'
                                            }}>
                                                <ImageIcon size={10} />
                                            </div>
                                            <span>
                                                <strong>Subir imágenes en preguntas</strong>
                                                <div style={{ 
                                                    fontSize: '11px', 
                                                    color: '#6b7280',
                                                    marginTop: '2px'
                                                }}>
                                                    Adjunta fotos para mayor claridad
                                                </div>
                                            </span>
                                        </li>
                                    )}
                                </ul>
                            </div>
                        </div>
                    </div>

                    {/* SUBIR COMPROBANTE */}
                    <div className="upload-section">
                        <h4 style={{ 
                            fontSize: '16px',
                            fontWeight: '600',
                            marginBottom: '16px'
                        }}>
                            Sube tu comprobante
                        </h4>
                        
                        <label htmlFor="receipt-upload">
                            <div className={`upload-area ${uploaded ? 'dragging' : ''}`}>
                                {uploaded ? (
                                    <div style={{ 
                                        display: 'flex', 
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        gap: '12px'
                                    }}>
                                        <Check size={32} color="#10b981" />
                                        <div>
                                            <div className="upload-text" style={{ color: '#10b981' }}>
                                                Comprobante listo
                                            </div>
                                            <div className="upload-subtext">
                                                {file?.name}
                                            </div>
                                        </div>
                                    </div>
                                ) : (
                                    <>
                                        <div className="upload-icon">📎</div>
                                        <div className="upload-text">
                                            Haz clic para seleccionar archivo
                                        </div>
                                        <div className="upload-subtext">
                                            JPG, PNG o PDF (máx. 5MB)
                                        </div>
                                    </>
                                )}
                            </div>
                        </label>
                        
                        <input
                            id="receipt-upload"
                            type="file"
                            accept="image/*,.pdf"
                            onChange={handleFileUpload}
                            style={{ display: 'none' }}
                        />
                    </div>

                    <button
                        className="button-primary w-full"
                        onClick={handleSubmit}
                        disabled={loading || !uploaded}
                        style={{ 
                            marginTop: '24px',
                            padding: '16px',
                            fontSize: '16px'
                        }}
                    >
                        {loading ? (
                            <>
                                <span className="spinner" style={{ marginRight: '8px' }}></span>
                                Procesando...
                            </>
                        ) : (
                            <>
                                <Upload size={20} style={{ marginRight: '8px' }} />
                                Enviar comprobante
                            </>
                        )}
                    </button>

                    {message && (
                        <div style={{
                            padding: '12px',
                            background: message.includes('✅') ? '#d1fae5' : '#fee2e2',
                            border: `1px solid ${message.includes('✅') ? '#a7f3d0' : '#fecaca'}`,
                            borderRadius: '8px',
                            marginTop: '16px',
                            color: message.includes('✅') ? '#065f46' : '#991b1b',
                            fontSize: '14px',
                            textAlign: 'center'
                        }}>
                            {message}
                        </div>
                    )}

                    <div style={{ 
                        marginTop: '24px',
                        padding: '12px',
                        background: '#f8fafc',
                        border: '1px solid #e2e8f0',
                        borderRadius: '8px',
                        fontSize: '13px',
                        color: '#6b7280',
                        textAlign: 'center'
                    }}>
                        Recibirás una notificación cuando tu pago sea verificado.
                        La verificación suele tomar hasta 30-45 minutos durante horario laboral.
                    </div>
                </div>
            </div>
        </div>
    )
}