import React, { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { 
    Check, X, Clock, MessageSquare, DollarSign, 
    Users, Eye, Filter, Download, RefreshCw,
    AlertCircle, CheckCircle, XCircle, User, Search
} from 'lucide-react'

export default function Payments() {
    const [payments, setPayments] = useState([])
    const [collPayments, setCollPayments] = useState([])
    const [loading, setLoading] = useState(true)
    const [processing, setProcessing] = useState(null)
    const [filter, setFilter] = useState('all')
    const [search, setSearch] = useState('')
    const [stats, setStats] = useState({
        pending: 0,
        approved: 0,
        rejected: 0,
        totalRevenue: 0
    })

    useEffect(() => {
        load()
    }, [])

    async function load() {
        setLoading(true)
        try {
            // Cargar pagos de usuarios
            const { data: userPayments, error: e1 } = await supabase
                .from('payments')
                .select('*')
                .order('created_at', { ascending: false })
                .limit(100)

            if (e1) throw e1

            // Cargar pagos a colaboradores
            const { data: cPayments, error: e2 } = await supabase
                .from('collaborator_payments')
                .select('*')
                .order('created_at', { ascending: false })

            if (e2) throw e2

            setPayments(userPayments || [])
            setCollPayments(cPayments || [])
            
            // Calcular estadísticas
            calculateStats(userPayments || [])
            
        } catch (err) {
            console.error('Error cargando pagos:', err)
        } finally {
            setLoading(false)
        }
    }

    function calculateStats(paymentsData) {
        const pending = paymentsData.filter(p => p.status === 'pending').length
        const approved = paymentsData.filter(p => p.status === 'approved').length
        const rejected = paymentsData.filter(p => p.status === 'rejected').length
        const totalRevenue = paymentsData
            .filter(p => p.status === 'approved')
            .reduce((sum, p) => sum + (p.amount || 0), 0)
        
        setStats({ pending, approved, rejected, totalRevenue })
    }

    // Filtrar pagos
    const filteredPayments = payments.filter(payment => {
        // Filtro por estado
        if (filter !== 'all' && payment.status !== filter) return false
        
        // Filtro por búsqueda
        if (search) {
            const searchLower = search.toLowerCase()
            return (
                payment.user_id.toLowerCase().includes(searchLower) ||
                payment.plan_type.toLowerCase().includes(searchLower) ||
                payment.amount.toString().includes(search)
            )
        }
        
        return true
    })

    // Función para crear notificación
    async function createNotification(userId, type, title, message, data = null) {
        try {
            const { error } = await supabase
                .from('notifications')
                .insert([{
                    user_id: userId,
                    type: type,
                    title: title,
                    message: message,
                    data: data,
                    created_at: new Date().toISOString()
                }])

            if (error) throw error
            return true
        } catch (error) {
            console.error('Error creando notificación:', error)
            return false
        }
    }

    async function applyBenefitToUser(payment) {
        const planDetails = {
            'basic': { 
                questions: 10, 
                response_time: 7,
                duration_days: null,
                plan_name: 'Básico',
                can_upload_files: false
            },
            'pro': { 
                questions: 3, 
                response_time: 3,
                duration_days: null,
                plan_name: 'Pro',
                can_upload_files: true
            },
            'premium': { 
                questions: 999,
                response_time: 5,
                duration_days: 1,
                plan_name: 'Premium',
                can_upload_files: true
            }
        }
        
        const plan = planDetails[payment.plan_type] || planDetails.basic
        
        try {
            // Verificar si ya existe el registro
            const { data: existingCredits, error: fetchError } = await supabase
                .from('user_credits')
                .select('*')
                .eq('user_id', payment.user_id)
                .maybeSingle()
            
            if (fetchError && fetchError.code !== 'PGRST116') {
                throw new Error('Error verificando créditos del usuario')
            }
            
            let result
            if (existingCredits) {
                // Actualizar registro existente
                result = await supabase
                    .from('user_credits')
                    .update({
                        paid_questions_available: (existingCredits.paid_questions_available || 0) + plan.questions,
                        premium_until: plan.duration_days ? 
                            new Date(Date.now() + plan.duration_days * 24 * 60 * 60 * 1000).toISOString() : 
                            existingCredits.premium_until,
                        response_time_preference: plan.response_time,
                        last_updated: new Date().toISOString()
                    })
                    .eq('user_id', payment.user_id)
            } else {
                // Crear nuevo registro
                result = await supabase
                    .from('user_credits')
                    .insert([{
                        user_id: payment.user_id,
                        paid_questions_available: plan.questions,
                        premium_until: plan.duration_days ? 
                            new Date(Date.now() + plan.duration_days * 24 * 60 * 60 * 1000).toISOString() : 
                            null,
                        response_time_preference: plan.response_time,
                        free_questions_used: 0,
                        last_updated: new Date().toISOString()
                    }])
            }
            
            if (result.error) {
                throw new Error(`Error en base de datos: ${result.error.message}`)
            }
            
            return plan
        } catch (error) {
            console.error('Error en applyBenefitToUser:', error)
            throw error
        }
    }

    async function approvePayment(id) {
        setProcessing(id)
        try {
            const payment = payments.find(p => p.id === id)
            if (!payment) return
            
            // Aplicar el beneficio al usuario
            const plan = await applyBenefitToUser(payment)
            
            if (!plan) {
                throw new Error('No se pudo aplicar el beneficio')
            }
            
            // Actualizar estado del pago
            const { error: updateError } = await supabase
                .from('payments')
                .update({ 
                    status: 'approved',
                    approved_at: new Date().toISOString() 
                })
                .eq('id', id)

            if (updateError) {
                throw new Error(`Error actualizando estado: ${updateError.message}`)
            }
            
            // Crear notificación para el usuario
            const notificationData = {
                payment_id: payment.id,
                plan_type: payment.plan_type,
                amount: payment.amount,
                response_time: plan.response_time,
                questions_granted: plan.questions
            }
            
            let notificationMessage = ''
            if (payment.plan_type === 'premium') {
                notificationMessage = `¡Plan Premium activado! Disfruta de preguntas ilimitadas por 24 horas con respuestas en ${plan.response_time} minutos.`
            } else {
                notificationMessage = `¡Plan ${plan.plan_name} activado! Has recibido ${plan.questions} pregunta(s) con respuestas en ${plan.response_time} minutos.`
            }
            
            await createNotification(
                payment.user_id,
                'payment_approved',
                '✅ Pago Aprobado',
                notificationMessage,
                notificationData
            )
            
            // Actualizar estado local
            setPayments(prev => prev.map(p => 
                p.id === id ? { 
                    ...p, 
                    status: 'approved',
                    approved_at: new Date().toISOString() 
                } : p
            ))
            
            calculateStats(payments.map(p => p.id === id ? { ...p, status: 'approved' } : p))
            
            alert('✅ Pago aprobado y beneficio aplicado. Notificación enviada al usuario.')
            
        } catch (err) {
            console.error(err)
            alert('❌ Error al aprobar el pago')
        } finally {
            setProcessing(null)
        }
    }

    async function rejectPayment(id) {
        if (!confirm('¿Estás seguro de rechazar este pago? Se enviará una notificación al usuario.')) return
        
        setProcessing(id)
        try {
            const payment = payments.find(p => p.id === id)
            if (!payment) return
            
            // Actualizar estado del pago
            await supabase
                .from('payments')
                .update({ 
                    status: 'rejected',
                    rejected_at: new Date().toISOString() 
                })
                .eq('id', id)
            
            // Crear notificación para el usuario
            const notificationData = {
                payment_id: payment.id,
                plan_type: payment.plan_type,
                amount: payment.amount
            }
            
            await createNotification(
                payment.user_id,
                'payment_rejected',
                '❌ Pago Rechazado',
                'Tu comprobante de pago no pudo ser verificado. Por favor, verifica que el comprobante sea legible y el monto coincida. Si crees que esto es un error, contáctanos.',
                notificationData
            )
            
            // Actualizar estado local
            setPayments(prev => prev.map(p => 
                p.id === id ? { 
                    ...p, 
                    status: 'rejected',
                    rejected_at: new Date().toISOString() 
                } : p
            ))
            
            calculateStats(payments.map(p => p.id === id ? { ...p, status: 'rejected' } : p))
            
            alert('❌ Pago rechazado. Notificación enviada al usuario.')
            
        } catch (err) {
            console.error(err)
            alert('❌ Error al rechazar el pago')
        } finally {
            setProcessing(null)
        }
    }

    const formatAmount = (amount) => {
        return typeof amount === 'number' ? amount.toFixed(2) : amount
    }

    const getPlanName = (planType) => {
        const planNames = {
            'free': 'Gratis',
            'basic': 'Básico',
            'pro': 'Pro',
            'premium': 'Premium'
        }
        return planNames[planType] || planType
    }

    const getPlanColor = (planType) => {
        const colors = {
            'basic': 'bg-purple-100 text-purple-800',
            'pro': 'bg-blue-100 text-blue-800',
            'premium': 'bg-green-100 text-green-800',
            'free': 'bg-gray-100 text-gray-800'
        }
        return colors[planType] || 'bg-gray-100 text-gray-800'
    }

    const getStatusIcon = (status) => {
        switch(status) {
            case 'approved': return <CheckCircle size={16} />
            case 'rejected': return <XCircle size={16} />
            default: return <AlertCircle size={16} />
        }
    }

    const getStatusColor = (status) => {
        switch(status) {
            case 'approved': return 'bg-green-50 text-green-700 border-green-200'
            case 'rejected': return 'bg-red-50 text-red-700 border-red-200'
            default: return 'bg-yellow-50 text-yellow-700 border-yellow-200'
        }
    }

    const exportToCSV = () => {
        const headers = ['ID', 'Usuario', 'Plan', 'Monto', 'Estado', 'Fecha', 'Aprobado/Rechazado']
        const rows = payments.map(p => [
            p.id.substring(0, 8),
            p.user_id,
            getPlanName(p.plan_type),
            `${formatAmount(p.amount)} Bs`,
            p.status === 'approved' ? 'Aprobado' : p.status === 'rejected' ? 'Rechazado' : 'Pendiente',
            new Date(p.created_at).toLocaleDateString(),
            p.approved_at ? new Date(p.approved_at).toLocaleDateString() : 
            p.rejected_at ? new Date(p.rejected_at).toLocaleDateString() : 'N/A'
        ])
        
        const csvContent = [
            headers.join(','),
            ...rows.map(row => row.join(','))
        ].join('\n')
        
        const blob = new Blob([csvContent], { type: 'text/csv' })
        const url = window.URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `pagos_${new Date().toISOString().split('T')[0]}.csv`
        document.body.appendChild(a)
        a.click()
        document.body.removeChild(a)
    }

    return (
        <div className="p-4 md:p-6">
            {/* HEADER */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
                <div>
                    <h1 className="text-2xl md:text-3xl font-bold text-gray-800 mb-2">Gestión de Pagos</h1>
                    <p className="text-gray-600">Administra y aprueba pagos de usuarios y colaboradores</p>
                </div>
                
                <div className="flex flex-wrap gap-3">
                    <button
                        onClick={exportToCSV}
                        className="px-4 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg font-medium flex items-center gap-2 transition-colors"
                    >
                        <Download size={18} />
                        Exportar CSV
                    </button>
                    
                    <button
                        onClick={load}
                        className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-medium flex items-center gap-2 transition-colors"
                    >
                        <RefreshCw size={18} />
                        Actualizar
                    </button>
                </div>
            </div>

            {/* STATS CARDS */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-5">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm text-gray-600 mb-1">Pendientes</p>
                            <p className="text-2xl font-bold text-yellow-600">{stats.pending}</p>
                        </div>
                        <div className="w-12 h-12 bg-yellow-100 rounded-full flex items-center justify-center">
                            <AlertCircle size={24} className="text-yellow-600" />
                        </div>
                    </div>
                </div>
                
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-5">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm text-gray-600 mb-1">Aprobados</p>
                            <p className="text-2xl font-bold text-green-600">{stats.approved}</p>
                        </div>
                        <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center">
                            <CheckCircle size={24} className="text-green-600" />
                        </div>
                    </div>
                </div>
                
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-5">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm text-gray-600 mb-1">Rechazados</p>
                            <p className="text-2xl font-bold text-red-600">{stats.rejected}</p>
                        </div>
                        <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center">
                            <XCircle size={24} className="text-red-600" />
                        </div>
                    </div>
                </div>
                
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-5">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm text-gray-600 mb-1">Ingresos</p>
                            <p className="text-2xl font-bold text-blue-600">{formatAmount(stats.totalRevenue)} Bs</p>
                        </div>
                        <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
                            <DollarSign size={24} className="text-blue-600" />
                        </div>
                    </div>
                </div>
            </div>

            {/* FILTROS Y BÚSQUEDA */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 mb-6">
                <div className="flex flex-col md:flex-row gap-4">
                    <div className="flex-1">
                        <div className="relative">
                            <input
                                type="text"
                                placeholder="Buscar por ID de usuario, plan o monto..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                className="w-full px-4 py-2.5 pl-11 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all"
                            />
                            <Search className="absolute left-3 top-2.5 text-gray-400" size={20} />
                        </div>
                    </div>
                    
                    <div className="flex flex-wrap gap-3">
                        <div className="flex items-center gap-2">
                            <Filter size={18} className="text-gray-500" />
                            <select
                                value={filter}
                                onChange={(e) => setFilter(e.target.value)}
                                className="px-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all"
                            >
                                <option value="all">Todos los estados</option>
                                <option value="pending">Pendientes</option>
                                <option value="approved">Aprobados</option>
                                <option value="rejected">Rechazados</option>
                            </select>
                        </div>
                    </div>
                </div>
            </div>

            {/* TABLA DE PAGOS */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden mb-8">
                <div className="p-5 border-b">
                    <div className="flex items-center justify-between">
                        <h2 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
                            <Users size={20} />
                            Pagos de Usuarios ({filteredPayments.length})
                        </h2>
                        <div className="text-sm text-gray-500">
                            Mostrando {filteredPayments.length} de {payments.length}
                        </div>
                    </div>
                </div>
                
                <div className="p-4">
                    {loading ? (
                        <div className="py-12 text-center">
                            <div className="spinner mx-auto" style={{ width: '50px', height: '50px', borderWidth: '3px' }}></div>
                            <p className="text-gray-600 mt-4">Cargando pagos...</p>
                        </div>
                    ) : filteredPayments.length === 0 ? (
                        <div className="py-12 text-center">
                            <div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                                <DollarSign size={32} className="text-gray-400" />
                            </div>
                            <h3 className="text-lg font-medium text-gray-700 mb-2">No hay pagos encontrados</h3>
                            <p className="text-gray-500 max-w-md mx-auto">
                                {search || filter !== 'all' 
                                    ? 'No se encontraron pagos con los filtros actuales.' 
                                    : 'Aún no hay pagos registrados en el sistema.'}
                            </p>
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full">
                                <thead className="bg-gray-50">
                                    <tr>
                                        <th className="text-left p-4 font-medium text-gray-600">Usuario</th>
                                        <th className="text-left p-4 font-medium text-gray-600">Plan</th>
                                        <th className="text-left p-4 font-medium text-gray-600">Monto</th>
                                        <th className="text-left p-4 font-medium text-gray-600">Fecha</th>
                                        <th className="text-left p-4 font-medium text-gray-600">Estado</th>
                                        <th className="text-left p-4 font-medium text-gray-600">Acciones</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-200">
                                    {filteredPayments.map(payment => (
                                        <tr key={payment.id} className="hover:bg-gray-50 transition-colors">
                                            <td className="p-4">
                                                <div className="flex items-center gap-3">
                                                    <div className="w-10 h-10 bg-indigo-100 rounded-lg flex items-center justify-center">
                                                        <User size={18} className="text-indigo-600" />
                                                    </div>
                                                    <div>
                                                        <div className="font-mono text-sm font-medium text-gray-800">
                                                            {payment.user_id}
                                                        </div>
                                                        <div className="text-xs text-gray-500">
                                                            ID: {payment.id.substring(0, 8)}...
                                                        </div>
                                                    </div>
                                                </div>
                                            </td>
                                            
                                            <td className="p-4">
                                                <span className={`px-3 py-1 rounded-full text-xs font-bold ${getPlanColor(payment.plan_type)}`}>
                                                    {getPlanName(payment.plan_type)}
                                                </span>
                                            </td>
                                            
                                            <td className="p-4">
                                                <div className="font-bold text-lg text-gray-800">
                                                    {formatAmount(payment.amount)} Bs
                                                </div>
                                            </td>
                                            
                                            <td className="p-4">
                                                <div className="text-sm">
                                                    <div>{new Date(payment.created_at).toLocaleDateString()}</div>
                                                    <div className="text-gray-500">
                                                        {new Date(payment.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                    </div>
                                                </div>
                                            </td>
                                            
                                            <td className="p-4">
                                                <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg ${getStatusColor(payment.status)}`}>
                                                    {getStatusIcon(payment.status)}
                                                    <span className="font-medium">
                                                        {payment.status === 'approved' ? 'Aprobado' : 
                                                         payment.status === 'rejected' ? 'Rechazado' : 
                                                         'Pendiente'}
                                                    </span>
                                                </div>
                                                {payment.approved_at && (
                                                    <div className="text-xs text-gray-500 mt-1">
                                                        Aprobado: {new Date(payment.approved_at).toLocaleDateString()}
                                                    </div>
                                                )}
                                                {payment.rejected_at && (
                                                    <div className="text-xs text-gray-500 mt-1">
                                                        Rechazado: {new Date(payment.rejected_at).toLocaleDateString()}
                                                    </div>
                                                )}
                                            </td>
                                            
                                            <td className="p-4">
                                                <div className="flex flex-col gap-2">
                                                    {payment.receipt_url && (
                                                        <a 
                                                            href={payment.receipt_url} 
                                                            target="_blank" 
                                                            rel="noreferrer" 
                                                            className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-sm flex items-center gap-2 transition-colors"
                                                        >
                                                            <Eye size={14} />
                                                            Comprobante
                                                        </a>
                                                    )}
                                                    
                                                    {payment.status === 'pending' && (
                                                        <div className="flex gap-2">
                                                            <button 
                                                                onClick={() => approvePayment(payment.id)}
                                                                disabled={processing === payment.id}
                                                                className="flex-1 px-3 py-1.5 bg-green-600 hover:bg-green-700 text-white rounded-lg flex items-center justify-center gap-2 text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                                                            >
                                                                {processing === payment.id ? (
                                                                    <div className="spinner" style={{ width: '14px', height: '14px', borderWidth: '2px' }}></div>
                                                                ) : (
                                                                    <>
                                                                        <Check size={14} />
                                                                        Aprobar
                                                                    </>
                                                                )}
                                                            </button>
                                                            <button 
                                                                onClick={() => rejectPayment(payment.id)}
                                                                disabled={processing === payment.id}
                                                                className="flex-1 px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-lg flex items-center justify-center gap-2 text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                                                            >
                                                                <X size={14} />
                                                                Rechazar
                                                            </button>
                                                        </div>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </div>

            {/* PAGOS A COLABORADORES */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                <div className="p-5 border-b">
                    <h2 className="text-lg font-semibold text-gray-800">Pagos a Colaboradores</h2>
                </div>
                
                <div className="p-4">
                    {collPayments.length === 0 ? (
                        <div className="py-8 text-center">
                            <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                                <Users size={24} className="text-gray-400" />
                            </div>
                            <p className="text-gray-500">No hay pagos a colaboradores registrados</p>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {collPayments.map(payment => (
                                <div key={payment.id} className="border border-gray-200 rounded-lg p-4 hover:border-gray-300 transition-colors">
                                    <div className="flex justify-between items-start mb-3">
                                        <div>
                                            <div className="font-medium mb-1">Colaborador</div>
                                            <div className="font-mono text-sm text-gray-600">
                                                {payment.collaborator_id}
                                            </div>
                                        </div>
                                        <span className={`px-2 py-1 rounded text-xs font-medium ${
                                            payment.status === 'approved' ? 'bg-green-100 text-green-800' :
                                            payment.status === 'rejected' ? 'bg-red-100 text-red-800' :
                                            'bg-yellow-100 text-yellow-800'
                                        }`}>
                                            {payment.status === 'approved' ? 'Pagado' : 
                                             payment.status === 'rejected' ? 'Rechazado' : 
                                             'Pendiente'}
                                        </span>
                                    </div>
                                    
                                    <div className="space-y-2 text-sm">
                                        <div className="flex justify-between">
                                            <span className="text-gray-600">Monto:</span>
                                            <span className="font-semibold">{payment.amount} Bs</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="text-gray-600">Método:</span>
                                            <span className="font-medium">{payment.payment_method}</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="text-gray-600">Fecha:</span>
                                            <span className="text-gray-600">{new Date(payment.created_at).toLocaleDateString()}</span>
                                        </div>
                                    </div>
                                    
                                    <div className="mt-4 flex gap-2">
                                        {payment.receipt_url && (
                                            <a 
                                                href={payment.receipt_url} 
                                                target="_blank" 
                                                rel="noreferrer" 
                                                className="flex-1 px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-sm text-center transition-colors"
                                            >
                                                Ver comprobante
                                            </a>
                                        )}
                                        {payment.status === 'pending' && (
                                            <button 
                                                onClick={async () => {
                                                    await supabase.from('collaborator_payments').update({ status: 'approved' }).eq('id', payment.id)
                                                    setCollPayments(prev => prev.map(x => x.id === payment.id ? { ...x, status: 'approved' } : x))
                                                }}
                                                className="flex-1 px-3 py-1.5 bg-green-600 hover:bg-green-700 text-white rounded-lg text-sm transition-colors"
                                            >
                                                Marcar como pagado
                                            </button>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            {/* ESTILOS */}
            <style>{`
                .spinner {
                    border: 2px solid #f3f3f3;
                    border-top: 2px solid #4f46e5;
                    border-radius: 50%;
                    animation: spin 1s linear infinite;
                }
                
                @keyframes spin {
                    0% { transform: rotate(0deg); }
                    100% { transform: rotate(360deg); }
                }
            `}</style>
        </div>
    )
}