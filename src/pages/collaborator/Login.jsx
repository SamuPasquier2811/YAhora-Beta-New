import React, { useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { useNavigate } from 'react-router-dom'
import { LogIn, UserCheck, Shield } from 'lucide-react'

export default function CollaboratorLogin() {
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')
    const navigate = useNavigate()

    const handleLogin = async (e) => {
        e.preventDefault()
        setLoading(true)
        setError('')

        try {
            // 1. Login normal
            const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
                email,
                password
            })

            if (authError) throw authError

            // 2. Verificar que sea colaborador
            const { data: collaborator, error: collabError } = await supabase
                .from('collaborators')
                .select('id, name, role, is_active')
                .eq('auth_user_id', authData.user.id)
                .single()

            if (collabError || !collaborator) {
                await supabase.auth.signOut()
                throw new Error('No tienes permisos de colaborador')
            }

            if (!collaborator.is_active) {
                throw new Error('Tu cuenta de colaborador está desactivada')
            }

            // 3. Redirigir al dashboard
            navigate('/collaborator/dashboard')
            
        } catch (err) {
            setError(err.message)
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className="auth-container">
            <div className="auth-card" style={{ maxWidth: '450px' }}>
                <div style={{ textAlign: 'center', marginBottom: '32px' }}>
                    <div style={{
                        width: '80px',
                        height: '80px',
                        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                        borderRadius: '50%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        margin: '0 auto 20px'
                    }}>
                        <UserCheck size={40} color="white" />
                    </div>
                    <h2 className="auth-title">Acceso Colaboradores</h2>
                    <p className="auth-subtitle">
                        Panel exclusivo para colaboradores verificados
                    </p>
                </div>

                <form onSubmit={handleLogin} className="auth-form">
                    <input
                        type="email"
                        placeholder="Correo registrado"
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
                        style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' }}
                    >
                        {loading ? (
                            <>
                                <span className="spinner"></span>
                                <span>Verificando...</span>
                            </>
                        ) : (
                            <>
                                <LogIn size={20} />
                                <span>Acceder como Colaborador</span>
                            </>
                        )}
                    </button>
                </form>

                {error && (
                    <div style={{
                        padding: '16px',
                        background: '#fee2e2',
                        border: '1px solid #fecaca',
                        borderRadius: '10px',
                        marginTop: '20px',
                        color: '#991b1b',
                        fontSize: '14px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px'
                    }}>
                        <Shield size={20} />
                        <span>{error}</span>
                    </div>
                )}

                <div className="auth-link">
                    <p>¿Eres usuario regular? <a href="/login">Accede aquí</a></p>
                </div>
            </div>
        </div>
    )
}