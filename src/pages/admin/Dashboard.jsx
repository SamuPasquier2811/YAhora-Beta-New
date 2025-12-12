import React, { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { useNavigate } from 'react-router-dom'
import UsersY from "./UsersY";
import Collaborators from "./Collaborators";
import Questions from "./Questions";
import Payments from "./Payments";
import Reports from "./Reports";
import { 
    Users, UserCheck, MessageSquare, DollarSign, 
    BarChart3, Settings, LogOut, AlertCircle,
    TrendingUp, Clock, Shield
} from 'lucide-react'

export default function AdminDashboard() {
    const [admin, setAdmin] = useState(null)
    const [stats, setStats] = useState({
        totalUsers: 0,
        totalCollaborators: 0,
        totalQuestions: 0,
        pendingQuestions: 0,
        totalEarnings: 0,
        pendingPayments: 0
    })
    const [loading, setLoading] = useState(true)
    const [activeTab, setActiveTab] = useState('dashboard')
    const navigate = useNavigate()

    useEffect(() => {
        const fetchAdminData = async () => {
            try {
                const { data: { user } } = await supabase.auth.getUser()
                if (!user) {
                    navigate('/admin/login')
                    return
                }

                // Verificar que sea admin
                const { data: adminData, error } = await supabase
                    .from('admins')
                    .select('*')
                    .eq('auth_user_id', user.id)
                    .single()

                if (error || !adminData) {
                    await supabase.auth.signOut()
                    navigate('/admin/login')
                    return
                }

                setAdmin(adminData)

                // Cargar estadísticas
                await loadStats()

            } catch (error) {
                console.error('Error:', error)
                navigate('/admin/login')
            } finally {
                setLoading(false)
            }
        }

        fetchAdminData()
    }, [navigate])

    const loadStats = async () => {
        try {
            // TOTAL USUARIOS - Método alternativo sin usar auth.users
            const { count: totalUsers } = await supabase
                .from('user_credits')
                .select('*', { count: 'exact', head: true })

            // Total colaboradores
            const { count: totalCollaborators } = await supabase
                .from('collaborators')
                .select('*', { count: 'exact', head: true })

            // Total preguntas
            const { count: totalQuestions } = await supabase
                .from('questions')
                .select('*', { count: 'exact', head: true })

            // Preguntas pendientes
            const { count: pendingQuestions } = await supabase
                .from('questions')
                .select('*', { count: 'exact', head: true })
                .eq('status', 'pending')

            // Ganancias totales
            const { data: earningsData } = await supabase
                .from('responses')
                .select('earnings')

            const totalEarnings = earningsData?.reduce((sum, r) => sum + (r.earnings || 0), 0) || 0

            // Pagos pendientes
            const { count: pendingPayments } = await supabase
                .from('payments')
                .select('*', { count: 'exact', head: true })
                .eq('status', 'pending')

            setStats({
                totalUsers: totalUsers || 0,
                totalCollaborators: totalCollaborators || 0,
                totalQuestions: totalQuestions || 0,
                pendingQuestions: pendingQuestions || 0,
                totalEarnings,
                pendingPayments: pendingPayments || 0
            })

        } catch (error) {
            console.error('Error cargando estadísticas:', error)
        }
    }

    const handleLogout = async () => {
        await supabase.auth.signOut()
        navigate('/admin/login')
    }

    if (loading) {
        return (
            <div style={{
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                height: '100vh',
                background: '#fafafa'
            }}>
                <div className="spinner" style={{ width: '50px', height: '50px' }}></div>
            </div>
        )
    }

    if (!admin) return null

    return (
        <div style={{ minHeight: '100vh', background: '#f8fafc' }}>
            {/* SIDEBAR */}
            <div style={{
                width: '250px',
                height: '100vh',
                position: 'fixed',
                left: 0,
                top: 0,
                background: '#111827',
                color: 'white',
                padding: '24px 0'
            }}>
                <div style={{ padding: '0 24px', marginBottom: '32px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <Shield size={28} />
                        <h1 style={{ fontSize: '20px', fontWeight: '700' }}>YAhora? Admin</h1>
                    </div>
                    <div style={{ fontSize: '14px', color: '#9ca3af', marginTop: '4px' }}>
                        {admin.name} • {admin.role}
                    </div>
                </div>

                <nav style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <SidebarItem 
                        icon={<BarChart3 size={20} />}
                        label="Dashboard"
                        active={activeTab === 'dashboard'}
                        onClick={() => setActiveTab('dashboard')}
                    />
                    <SidebarItem 
                        icon={<Users size={20} />}
                        label="Usuarios"
                        active={activeTab === 'users'}
                        onClick={() => setActiveTab('users')}
                    />
                    <SidebarItem 
                        icon={<UserCheck size={20} />}
                        label="Colaboradores"
                        active={activeTab === 'collaborators'}
                        onClick={() => setActiveTab('collaborators')}
                    />
                    <SidebarItem 
                        icon={<MessageSquare size={20} />}
                        label="Preguntas"
                        active={activeTab === 'questions'}
                        onClick={() => setActiveTab('questions')}
                    />
                    <SidebarItem 
                        icon={<DollarSign size={20} />}
                        label="Pagos"
                        active={activeTab === 'payments'}
                        onClick={() => setActiveTab('payments')}
                    />
                    <SidebarItem 
                        icon={<TrendingUp size={20} />}
                        label="Reportes"
                        active={activeTab === 'reports'}
                        onClick={() => setActiveTab('reports')}
                    />
                    <SidebarItem 
                        icon={<Settings size={20} />}
                        label="Configuración"
                        active={activeTab === 'settings'}
                        onClick={() => setActiveTab('settings')}
                    />
                </nav>

                <div style={{ position: 'absolute', bottom: '24px', left: '24px', right: '24px' }}>
                    <button
                        onClick={handleLogout}
                        style={{
                            width: '100%',
                            padding: '12px',
                            background: 'rgba(255, 255, 255, 0.1)',
                            border: '1px solid rgba(255, 255, 255, 0.2)',
                            borderRadius: '8px',
                            color: 'white',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '8px',
                            cursor: 'pointer',
                            fontSize: '14px',
                            fontWeight: '500'
                        }}
                    >
                        <LogOut size={18} />
                        Cerrar sesión
                    </button>
                </div>
            </div>

            {/* CONTENIDO PRINCIPAL */}
            <div style={{ marginLeft: '250px', padding: '32px' }}>
                <div style={{ marginBottom: '32px' }}>
                    <h2 style={{ fontSize: '28px', fontWeight: '700', color: '#111827' }}>
                        Panel de Administración
                    </h2>
                    <p style={{ color: '#6b7280', marginTop: '8px' }}>
                        Bienvenido, {admin.name}. Aquí puedes gestionar toda la plataforma.
                    </p>
                </div>

                {/* ESTADÍSTICAS RÁPIDAS */}
                <div style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
                    gap: '24px',
                    marginBottom: '40px'
                }}>
                    <StatCard
                        icon={<Users size={24} />}
                        title="Usuarios Totales"
                        value={stats.totalUsers}
                        color="#3b82f6"
                        change="+12%"
                    />
                    <StatCard
                        icon={<UserCheck size={24} />}
                        title="Colaboradores"
                        value={stats.totalCollaborators}
                        color="#10b981"
                        change="+5%"
                    />
                    <StatCard
                        icon={<MessageSquare size={24} />}
                        title="Preguntas Totales"
                        value={stats.totalQuestions}
                        color="#8b5cf6"
                        change="+23%"
                    />
                    <StatCard
                        icon={<AlertCircle size={24} />}
                        title="Pendientes"
                        value={stats.pendingQuestions}
                        color="#f59e0b"
                        change="+8%"
                    />
                    <StatCard
                        icon={<DollarSign size={24} />}
                        title="Ganancias Totales"
                        value={`${stats.totalEarnings.toFixed(2)} Bs`}
                        color="#ef4444"
                        change="+15%"
                    />
                    <StatCard
                        icon={<Clock size={24} />}
                        title="Pagos Pendientes"
                        value={stats.pendingPayments}
                        color="#06b6d4"
                        change="+3"
                    />
                </div>

                {/* CONTENIDO DE LA PESTAÑA ACTIVA */}
                <div style={{ 
                    background: 'white', 
                    borderRadius: '12px', 
                    padding: '32px',
                    border: '1px solid #e5e7eb',
                    boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.1)'
                }}>
                    {activeTab === 'dashboard' && (
                        <div>
                            <h3 style={{ fontSize: '20px', fontWeight: '600', marginBottom: '24px' }}>
                                Resumen General
                            </h3>
                            <p style={{ color: '#6b7280' }}>
                                Aquí irá un dashboard más detallado con gráficos y actividad reciente.
                            </p>
                            <div style={{ marginTop: '24px', padding: '20px', background: '#f9fafb', borderRadius: '8px' }}>
                                <p style={{ fontSize: '14px', color: '#6b7280' }}>
                                    <strong>Próximas funcionalidades:</strong>
                                </p>
                                <ul style={{ marginTop: '12px', paddingLeft: '20px', color: '#6b7280' }}>
                                    <li>Gráfico de preguntas por día</li>
                                    <li>Top colaboradores</li>
                                    <li>Actividad reciente</li>
                                    <li>Ingresos mensuales</li>
                                </ul>
                            </div>
                        </div>
                    )}

                    {activeTab === 'users' && (
                        <UsersY/>
                    )}

                    {activeTab === 'collaborators' && (
                        <Collaborators/>
                    )}

                    {activeTab === 'questions' && (
                        <Questions/>
                    )}

                    {activeTab === 'payments' && (
                        <Payments/>
                    )}

                    {activeTab === 'reports' && (
                        <Reports/>
                    )}

                    {activeTab === 'settings' && (
                        <div>
                            <h3 style={{ fontSize: '20px', fontWeight: '600', marginBottom: '24px' }}>
                                Configuración
                            </h3>
                            <p style={{ color: '#6b7280' }}>Ajustes de la plataforma.</p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    )
}

// Componente para items del sidebar
function SidebarItem({ icon, label, active, onClick }) {
    return (
        <button
            onClick={onClick}
            style={{
                width: '100%',
                padding: '12px 24px',
                background: active ? 'rgba(255, 255, 255, 0.1)' : 'transparent',
                border: 'none',
                color: active ? 'white' : '#d1d5db',
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                cursor: 'pointer',
                fontSize: '14px',
                fontWeight: active ? '600' : '500',
                transition: 'all 0.2s ease'
            }}
        >
            {icon}
            {label}
        </button>
    )
}

// Componente para tarjetas de estadísticas
function StatCard({ icon, title, value, color, change }) {
    return (
        <div style={{
            background: 'white',
            borderRadius: '12px',
            padding: '24px',
            border: '1px solid #e5e7eb',
            display: 'flex',
            alignItems: 'center',
            gap: '20px',
            boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.1)'
        }}>
            <div style={{
                width: '60px',
                height: '60px',
                background: `${color}20`,
                borderRadius: '12px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
            }}>
                <div style={{ color }}>
                    {icon}
                </div>
            </div>
            
            <div>
                <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '4px' }}>
                    {title}
                </div>
                <div style={{ fontSize: '24px', fontWeight: '700', color: '#111827' }}>
                    {value}
                </div>
                <div style={{ 
                    fontSize: '12px', 
                    color: change.startsWith('+') ? '#10b981' : '#ef4444',
                    marginTop: '4px'
                }}>
                    {change} este mes
                </div>
            </div>
        </div>
    )
}