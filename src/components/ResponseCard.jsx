import React, { useState } from 'react'
import { Image as ImageIcon, ZoomIn, X } from 'lucide-react'

export default function ResponseCard({ response }) {  // ⚠️ QUITAR questionAttachments del parámetro
    const [lightboxOpen, setLightboxOpen] = useState(false)
    const [selectedImage, setSelectedImage] = useState(null)
    
    // ⚠️ SOLO usar los adjuntos de la RESPUESTA, NO de la pregunta
    const responseAttachments = response?.attachments || []
    
    // Filtrar solo imágenes de la RESPUESTA
    const imageAttachments = responseAttachments.filter(att => 
        att && att.type && att.type.startsWith('image/')
    )

    const openLightbox = (imageUrl) => {
        setSelectedImage(imageUrl)
        setLightboxOpen(true)
    }

    const closeLightbox = () => {
        setLightboxOpen(false)
        setSelectedImage(null)
    }

    // ⚠️ IMPORTANTE: Si NO hay imágenes en ESTA respuesta, mostrar solo texto
    // NO mostrar imágenes de la pregunta
    if (imageAttachments.length === 0) {
        return (
            <div className="response-item">
                <div className="response-header">
                    <div className="response-author">
                        {response?.collaborator_name || 'Colaborador'}
                    </div>
                    <div className="response-time muted small">
                        {response && response.created_at ? 
                            new Date(response.created_at).toLocaleTimeString([], { 
                                hour: '2-digit', 
                                minute: '2-digit' 
                            }) : ''
                        }
                    </div>
                </div>
                <div className="response-body">{response?.body || ''}</div>
            </div>
        )
    }

    // ⚠️ SOLO mostrar imágenes si ESTA respuesta tiene sus propias imágenes
    return (
        <div className="response-item">
            <div className="response-header">
                <div className="response-author">
                    {response?.collaborator_name || 'Colaborador'}
                </div>
                <div className="response-time muted small">
                    {response && response.created_at ? 
                        new Date(response.created_at).toLocaleTimeString([], { 
                            hour: '2-digit', 
                            minute: '2-digit' 
                        }) : ''
                    }
                </div>
            </div>
            <div className="response-body">{response?.body || ''}</div>
            
            {/* ⚠️ SOLO mostrar si esta respuesta tiene imágenes adjuntas */}
            <div style={{ marginTop: '16px' }}>
                <div style={{ 
                    display: 'flex', 
                    alignItems: 'center', 
                    gap: '8px', 
                    marginBottom: '12px',
                    color: '#10b981'  // Color diferente para distinguir de las imágenes de la pregunta
                }}>
                    <ImageIcon size={18} />
                    <strong style={{ fontSize: '15px' }}>
                        {response?.collaborator_name || 'Colaborador'} adjuntó {imageAttachments.length} foto{imageAttachments.length !== 1 ? 's' : ''}
                    </strong>
                </div>
                
                <div style={{ 
                    display: 'flex', 
                    flexWrap: 'wrap', 
                    gap: '12px',
                    marginTop: '8px'
                }}>
                    {imageAttachments.map((img, index) => {
                        const imageUrl = img.thumbnail || img.url || img
                        
                        return (
                            <div 
                                key={index} 
                                style={{
                                    position: 'relative',
                                    width: '100px',
                                    height: '100px',
                                    borderRadius: '8px',
                                    overflow: 'hidden',
                                    cursor: 'pointer',
                                    border: '1px solid #e5e7eb',
                                    transition: 'transform 0.2s, box-shadow 0.2s'
                                }}
                                onMouseEnter={(e) => {
                                    e.currentTarget.style.transform = 'scale(1.03)'
                                    e.currentTarget.style.boxShadow = '0 4px 12px rgba(0, 0, 0, 0.1)'
                                }}
                                onMouseLeave={(e) => {
                                    e.currentTarget.style.transform = 'scale(1)'
                                    e.currentTarget.style.boxShadow = 'none'
                                }}
                                onClick={() => openLightbox(imageUrl)}
                            >
                                <img 
                                    src={imageUrl}
                                    alt={`Imagen de respuesta ${index + 1}`}
                                    style={{
                                        width: '100%',
                                        height: '100%',
                                        objectFit: 'cover'
                                    }}
                                />
                                
                                {/* Overlay con botón para ampliar */}
                                <div style={{
                                    position: 'absolute',
                                    top: 0,
                                    left: 0,
                                    right: 0,
                                    bottom: 0,
                                    background: 'linear-gradient(to top, rgba(0,0,0,0.5) 0%, transparent 50%)',
                                    opacity: 0,
                                    transition: 'opacity 0.2s',
                                    display: 'flex',
                                    alignItems: 'flex-end',
                                    justifyContent: 'center',
                                    padding: '8px'
                                }}
                                onMouseEnter={(e) => {
                                    e.currentTarget.style.opacity = '1'
                                }}
                                onMouseLeave={(e) => {
                                    e.currentTarget.style.opacity = '0'
                                }}
                                >
                                    <div style={{
                                        background: 'rgba(255, 255, 255, 0.9)',
                                        borderRadius: '4px',
                                        padding: '4px 8px',
                                        fontSize: '11px',
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '4px',
                                        fontWeight: '500'
                                    }}>
                                        <ZoomIn size={12} />
                                        Ampliar
                                    </div>
                                </div>
                            </div>
                        )
                    })}
                </div>
            </div>

            {/* LIGHTBOX */}
            {lightboxOpen && selectedImage && (
                <div 
                    style={{
                        position: 'fixed',
                        top: 0,
                        left: 0,
                        right: 0,
                        bottom: 0,
                        background: 'rgba(0, 0, 0, 0.95)',
                        zIndex: 9999,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '20px'
                    }}
                    onClick={closeLightbox}
                >
                    <button 
                        onClick={closeLightbox}
                        style={{
                            position: 'absolute',
                            top: '20px',
                            right: '20px',
                            background: 'rgba(255, 255, 255, 0.2)',
                            color: 'white',
                            border: 'none',
                            borderRadius: '50%',
                            width: '50px',
                            height: '50px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: 'pointer',
                            fontSize: '24px',
                            zIndex: 10000,
                            transition: 'background 0.2s'
                        }}
                        onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(255, 255, 255, 0.3)'}
                        onMouseLeave={(e) => e.currentTarget.style.background = 'rgba(255, 255, 255, 0.2)'}
                    >
                        <X size={28} />
                    </button>
                    
                    <img 
                        src={selectedImage}
                        alt="Imagen de respuesta"
                        style={{
                            maxWidth: '90%',
                            maxHeight: '90%',
                            objectFit: 'contain',
                            borderRadius: '8px',
                            boxShadow: '0 10px 30px rgba(0, 0, 0, 0.5)'
                        }}
                        onClick={(e) => e.stopPropagation()}
                    />
                    
                    <div style={{
                        position: 'absolute',
                        bottom: '20px',
                        left: 0,
                        right: 0,
                        textAlign: 'center',
                        color: 'rgba(255, 255, 255, 0.8)',
                        fontSize: '14px',
                        padding: '10px'
                    }}>
                        Haz clic fuera de la imagen para cerrar
                    </div>
                </div>
            )}
        </div>
    )
}