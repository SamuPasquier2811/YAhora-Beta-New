import React, { useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import { useNavigate, Link } from 'react-router-dom'
import { LogIn } from 'lucide-react'

export default function Login() {
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [loading, setLoading] = useState(false)
    const [message, setMessage] = useState('')
    const navigate = useNavigate()

    const handleLogin = async (e) => {
        e.preventDefault()
        setLoading(true)
        setMessage('')
        try {
            const { error } = await supabase.auth.signInWithPassword({ 
                email, 
                password 
            })
            if (error) throw error
            navigate('/')
        } catch (err) {
            setMessage(err.message)
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className="auth-container">
            <div className="auth-card">
                <h2 className="auth-title">Iniciar sesión</h2>
                <p className="auth-subtitle">
                    Ingresa a tu cuenta para continuar
                </p>
                
                <form onSubmit={handleLogin} className="auth-form">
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
                                <span>Iniciando sesión...</span>
                            </>
                        ) : (
                            <>
                                <LogIn size={20} />
                                <span>Iniciar sesión</span>
                            </>
                        )}
                    </button>
                </form>
                
                {message && (
                    <div style={{
                        padding: '12px',
                        background: '#fee2e2',
                        border: '1px solid #fecaca',
                        borderRadius: '8px',
                        marginTop: '16px',
                        color: '#991b1b',
                        fontSize: '14px',
                        textAlign: 'center'
                    }}>
                        {message}
                    </div>
                )}
                
                <div className="auth-link">
                    ¿No tienes cuenta? <Link to="/register">Regístrate aquí</Link>
                </div>
            </div>
        </div>
    )
}