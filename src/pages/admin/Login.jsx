import React, { useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { useNavigate } from 'react-router-dom'
import { Shield, Lock, AlertCircle } from 'lucide-react'

export default function AdminLogin() {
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

            // 2. Verificar que sea ADMIN
            const { data: admin, error: adminError } = await supabase
                .from('admins')
                .select('id, name, role, permissions')
                .eq('auth_user_id', authData.user.id)
                .single()

            if (adminError || !admin) {
                await supabase.auth.signOut()
                throw new Error('Acceso denegado. No tienes permisos de administrador.')
            }

            // 3. Actualizar último login
            await supabase
                .from('admins')
                .update({ last_login: new Date().toISOString() })
                .eq('id', admin.id)

            // 4. Redirigir al dashboard
            navigate('/admin/dashboard')
            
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
                        background: 'linear-gradient(135deg, #111827 0%, #374151 100%)',
                        borderRadius: '50%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        margin: '0 auto 20px'
                    }}>
                        <Shield size={40} color="white" />
                    </div>
                    <h2 className="auth-title">Panel de Administración</h2>
                    <p className="auth-subtitle">
                        Acceso restringido a administradores autorizados
                    </p>
                </div>

                <form onSubmit={handleLogin} className="auth-form">
                    <input
                        type="email"
                        placeholder="Correo de administrador"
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
                        style={{ background: 'linear-gradient(135deg, #111827 0%, #374151 100%)' }}
                    >
                        {loading ? (
                            <>
                                <span className="spinner"></span>
                                <span>Verificando credenciales...</span>
                            </>
                        ) : (
                            <>
                                <Lock size={20} />
                                <span>Acceder como Administrador</span>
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
                        <AlertCircle size={20} />
                        <span>{error}</span>
                    </div>
                )}

                <div className="auth-link" style={{ marginTop: '24px' }}>
                    <p style={{ fontSize: '12px', color: '#6b7280' }}>
                        <strong>⚠️ Advertencia:</strong> Este panel es solo para personal autorizado.
                        Cualquier acceso no autorizado será registrado.
                    </p>
                </div>
            </div>
        </div>
    )
}