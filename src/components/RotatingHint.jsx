import React, { useState, useEffect } from 'react'
import { MessageSquare, Users, Clock, HelpCircle } from 'lucide-react'

export default function RotatingHint() {
    const [currentHint, setCurrentHint] = useState(0)
    
    const hints = [
        {
            icon: <MessageSquare size={40} />,
            title: "Haz tu pregunta",
            description: "Escribe lo que necesitas saber en el cuadro de la izquierda",
            color: "#4f46e5"
        },
        {
            icon: <Users size={40} />,
            title: "Comunidad activa",
            description: "Recibe respuestas de personas dispuestas a ayudar",
            color: "#7c3aed"
        },
        {
            icon: <Clock size={40} />,
            title: "Respuestas rápidas",
            description: "Tiempo promedio de respuesta: 5-7 minutos",
            color: "#8b5cf6"
        },
        {
            icon: <HelpCircle size={40} />,
            title: "Fácil de usar",
            description: "Interfaz simple y directa para obtener ayuda",
            color: "#a78bfa"
        }
    ]

    useEffect(() => {
        const interval = setInterval(() => {
            setCurrentHint((prev) => (prev + 1) % hints.length)
        }, 4000)
        return () => clearInterval(interval)
    }, [])

    return (
        <div className="rotating-hint">
            <div className="hint-icon" style={{ color: hints[currentHint].color }}>
                {hints[currentHint].icon}
            </div>
            
            <h3 className="hint-title">{hints[currentHint].title}</h3>
            <p className="hint-description">{hints[currentHint].description}</p>
            
            <div className="dots-container">
                {hints.map((_, index) => (
                    <div
                        key={index}
                        className={`dot ${index === currentHint ? 'active' : ''}`}
                        onClick={() => setCurrentHint(index)}
                    />
                ))}
            </div>
        </div>
    )
}