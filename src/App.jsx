import React, { useEffect, useState } from 'react'
import { Routes, Route, useNavigate } from 'react-router-dom'
import { supabase } from './lib/supabaseClient'

// Importar componentes principales
import Header from './components/Header.jsx'
import Home from './pages/Home.jsx'
import Login from './pages/Login.jsx'
import Register from './pages/Register.jsx'
import Profile from './pages/Profile.jsx'
import Notifications from './pages/Notifications.jsx'
// Importar componentes de colaboradores
import CollaboratorLogin from './pages/collaborator/Login.jsx'
import CollaboratorDashboard from './pages/collaborator/Dashboard.jsx'
// Agrega estas importaciones con las otras
import AdminLogin from './pages/admin/Login.jsx'
import AdminDashboard from './pages/admin/Dashboard.jsx'

// Componente para proteger rutas
const ProtectedRoute = ({ children, session, role = 'user' }) => {
    const navigate = useNavigate()
    
    useEffect(() => {
        if (!session) {
            navigate('/login')
        }
        // Aquí podrías añadir lógica para verificar roles específicos
    }, [session, navigate])
    
    return session ? children : null
}

// Componente para proteger rutas de colaboradores
const CollaboratorRoute = ({ children, session }) => {
    const navigate = useNavigate()
    const [isCollaborator, setIsCollaborator] = useState(false)
    const [loading, setLoading] = useState(true)
    
    useEffect(() => {
        const verifyCollaborator = async () => {
            if (!session) {
                navigate('/collaborator/login')
                return
            }
            
            try {
                const { data, error } = await supabase
                    .from('collaborators')
                    .select('id, is_active')
                    .eq('auth_user_id', session.user.id)
                    .single()
                
                if (error || !data || !data.is_active) {
                    navigate('/collaborator/login')
                } else {
                    setIsCollaborator(true)
                }
            } catch (error) {
                console.error('Error verificando colaborador:', error)
                navigate('/collaborator/login')
            } finally {
                setLoading(false)
            }
        }
        
        verifyCollaborator()
    }, [session, navigate])
    
    if (loading) {
        return (
            <div style={{
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                height: '100vh'
            }}>
                <div className="spinner" style={{ width: '40px', height: '40px' }}></div>
            </div>
        )
    }
    
    return isCollaborator ? children : null
}

// Componente para proteger rutas de admin
const AdminRoute = ({ children, session }) => {
    const navigate = useNavigate()
    const [isAdmin, setIsAdmin] = useState(false)
    const [loading, setLoading] = useState(true)
    
    useEffect(() => {
        const verifyAdmin = async () => {
            if (!session) {
                navigate('/admin/login')
                return
            }
            
            try {
                const { data, error } = await supabase
                    .from('admins')
                    .select('id')
                    .eq('auth_user_id', session.user.id)
                    .single()
                
                if (error || !data) {
                    navigate('/admin/login')
                } else {
                    setIsAdmin(true)
                }
            } catch (error) {
                console.error('Error verificando admin:', error)
                navigate('/admin/login')
            } finally {
                setLoading(false)
            }
        }
        
        verifyAdmin()
    }, [session, navigate])
    
    if (loading) {
        return (
            <div style={{
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                height: '100vh'
            }}>
                <div className="spinner" style={{ width: '40px', height: '40px' }}></div>
            </div>
        )
    }
    
    return isAdmin ? children : null
}

export default function App() {
    const [session, setSession] = useState(null)
    const [loading, setLoading] = useState(true)
    const navigate = useNavigate()

    useEffect(() => {
        // Obtener sesión inicial
        supabase.auth.getSession().then(({ data: { session } }) => {
            setSession(session)
            setLoading(false)
        })

        // Escuchar cambios de autenticación
        const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
            setSession(session)
            
            // Redirigir si no hay sesión
            if (!session) {
                const currentPath = window.location.pathname
                // Solo redirigir si no está en login/register
                if (!currentPath.includes('/login') && !currentPath.includes('/register')) {
                    navigate('/login')
                }
            }
        })

        return () => subscription.unsubscribe()
    }, [navigate])

    if (loading) {
        return (
            <div style={{
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                height: '100vh',
                background: '#fafafa'
            }}>
                <div className="spinner" style={{ width: '40px', height: '40px' }}></div>
            </div>
        )
    }

    return (
        <>
            {/* Solo mostrar Header si no está en rutas de colaborador */}
            {!window.location.pathname.includes('/collaborator') && (
                <Header session={session} />
            )}
            
            <Routes>
                {/* Rutas principales */}
                <Route path="/" element={<Home session={session} />} />
                <Route path="/login" element={<Login />} />
                <Route path="/register" element={<Register />} />
                <Route path="/notifications" element={<Notifications session={session} />} />
                <Route path="/profile" element={
                    <ProtectedRoute session={session}>
                        <Profile session={session} />
                    </ProtectedRoute>
                } />

                {/* Rutas de colaboradores */}
                <Route path="/collaborator/login" element={<CollaboratorLogin />} />
                <Route path="/collaborator/dashboard" element={
                    <CollaboratorRoute session={session}>
                        <CollaboratorDashboard />
                    </CollaboratorRoute>
                } />
                
                {/* Ruta por defecto */}
                <Route path="*" element={
                    <div style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        height: '60vh',
                        textAlign: 'center'
                    }}>
                        <h2 style={{ fontSize: '32px', marginBottom: '16px' }}>404</h2>
                        <p style={{ color: 'var(--text-light)', marginBottom: '24px' }}>
                            Página no encontrada
                        </p>
                        <a href="/" style={{
                            padding: '12px 24px',
                            background: 'var(--accent)',
                            color: 'white',
                            borderRadius: '8px',
                            textDecoration: 'none',
                            fontWeight: '500'
                        }}>
                            Volver al inicio
                        </a>
                    </div>
                } />
                {/* Rutas de administrador */}
                <Route path="/admin/login" element={<AdminLogin />} />
                <Route path="/admin/dashboard" element={
                    <AdminRoute session={session}>
                        <AdminDashboard />
                    </AdminRoute>
                } />
            </Routes>
        </>
    )
}