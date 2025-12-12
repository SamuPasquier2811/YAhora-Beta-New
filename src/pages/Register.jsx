import React, { useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import { useNavigate, Link } from 'react-router-dom'
import { UserPlus } from 'lucide-react'

export default function Register() {
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [loading, setLoading] = useState(false)
    const [message, setMessage] = useState('')
    const navigate = useNavigate()

    const handleRegister = async (e) => {
        e.preventDefault()
        setLoading(true)
        setMessage('')
        try {
            const { error } = await supabase.auth.signUp({ 
                email, 
                password 
            })
            if (error) throw error
            setMessage('✅ Cuenta creada correctamente. Inicia Sesión con tus credenciales.')
            setTimeout(() => {
                navigate('/login')
            }, 3000)
        } catch (err) {
            setMessage(err.message)
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className="auth-container">
            <div className="auth-card">
                <h2 className="auth-title">Crear cuenta</h2>
                <p className="auth-subtitle">
                    Regístrate para empezar a usar YAhora?
                </p>
                
                <form onSubmit={handleRegister} className="auth-form">
                    <input
                        type="email"
                        placeholder="Correo electrónico"
                        className="auth-input"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                    />
                    
                    <input
                        type="password"
                        placeholder="Contraseña"
                        className="auth-input"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                    />
                    
                    <button 
                        type="submit" 
                        className="auth-button"
                        disabled={loading}
                    >
                        {loading ? (
                            <>
                                <span className="spinner"></span>
                                <span>Creando cuenta...</span>
                            </>
                        ) : (
                            <>
                                <UserPlus size={20} />
                                <span>Crear cuenta</span>
                            </>
                        )}
                    </button>
                </form>
                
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
                
                <div className="auth-link">
                    ¿Ya tienes cuenta? <Link to="/login">Inicia sesión aquí</Link>
                </div>
            </div>
        </div>
    )
}