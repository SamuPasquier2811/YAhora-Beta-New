import React, { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { 
    Search, RefreshCw, Filter, User, 
    Crown, Zap, Sparkles, Download,
    ChevronUp, ChevronDown
} from 'lucide-react'

export default function UsersY() {
    const [users, setUsers] = useState([])
    const [loading, setLoading] = useState(true)
    const [search, setSearch] = useState('')
    const [filter, setFilter] = useState('all')
    const [sortConfig, setSortConfig] = useState({ key: 'last_updated', direction: 'desc' })
    const [stats, setStats] = useState({
        total: 0,
        premium: 0,
        withCredits: 0
    })

    useEffect(() => {
        loadUsers()
    }, [])

    async function loadUsers() {
        setLoading(true)
        try {
            const { data, error } = await supabase
                .from('user_credits')
                .select('*')
                .order('last_updated', { ascending: false })

            if (error) throw error
            
            setUsers(data || [])
            calculateStats(data || [])
        } catch (err) {
            console.error('Error cargando usuarios:', err)
        } finally {
            setLoading(false)
        }
    }

    function calculateStats(usersData) {
        const total = usersData.length
        const premium = usersData.filter(u => u.premium_until && new Date(u.premium_until) > new Date()).length
        const withCredits = usersData.filter(u => u.paid_questions_available > 0).length
        
        setStats({ total, premium, withCredits })
    }

    // Función de ordenamiento
    const handleSort = (key) => {
        let direction = 'asc'
        if (sortConfig.key === key && sortConfig.direction === 'asc') {
            direction = 'desc'
        }
        setSortConfig({ key, direction })
    }

    // Aplicar filtros y ordenamiento
    const filteredAndSorted = users
        .filter(user => {
            // Filtro por búsqueda
            if (search) {
                const searchLower = search.toLowerCase()
                return (
                    user.user_id.toLowerCase().includes(searchLower) ||
                    String(user.paid_questions_available).includes(search) ||
                    String(user.free_questions_used).includes(search)
                )
            }
            return true
        })
        .filter(user => {
            // Filtro por tipo
            if (filter === 'premium') {
                return user.premium_until && new Date(user.premium_until) > new Date()
            }
            if (filter === 'with_credits') {
                return user.paid_questions_available > 0
            }
            if (filter === 'no_credits') {
                return user.paid_questions_available === 0
            }
            return true
        })
        .sort((a, b) => {
            // Ordenamiento
            const aValue = a[sortConfig.key] || 0
            const bValue = b[sortConfig.key] || 0
            
            if (sortConfig.key === 'user_id') {
                // Ordenamiento alfabético para IDs
                const aStr = String(aValue).toLowerCase()
                const bStr = String(bValue).toLowerCase()
                return sortConfig.direction === 'asc' 
                    ? aStr.localeCompare(bStr)
                    : bStr.localeCompare(aStr)
            } else {
                // Ordenamiento numérico para cantidades
                const aNum = Number(aValue)
                const bNum = Number(bValue)
                return sortConfig.direction === 'asc' 
                    ? aNum - bNum
                    : bNum - aNum
            }
        })

    const formatDate = (dateString) => {
        if (!dateString) return '-'
        const date = new Date(dateString)
        return date.toLocaleDateString('es-BO', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        })
    }

    const isPremiumActive = (premiumUntil) => {
        if (!premiumUntil) return false
        return new Date(premiumUntil) > new Date()
    }

    const getPremiumStatus = (premiumUntil) => {
        if (!premiumUntil) return null
        
        const now = new Date()
        const expiry = new Date(premiumUntil)
        const diffHours = Math.floor((expiry - now) / (1000 * 60 * 60))
        
        if (diffHours <= 0) return 'expired'
        if (diffHours <= 24) return 'expiring'
        return 'active'
    }

    const exportToCSV = () => {
        const headers = ['ID Usuario', 'Preguntas Gratis Usadas', 'Preguntas Pagadas Disponibles', 'Premium Hasta', 'Última Actualización']
        const rows = users.map(u => [
            u.user_id,
            u.free_questions_used || 0,
            u.paid_questions_available || 0,
            u.premium_until ? new Date(u.premium_until).toLocaleDateString() : 'No',
            new Date(u.last_updated).toLocaleDateString()
        ])
        
        const csvContent = [
            headers.join(','),
            ...rows.map(row => row.join(','))
        ].join('\n')
        
        const blob = new Blob([csvContent], { type: 'text/csv' })
        const url = window.URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `usuarios_${new Date().toISOString().split('T')[0]}.csv`
        document.body.appendChild(a)
        a.click()
        document.body.removeChild(a)
    }

    const SortIcon = ({ column }) => {
        if (sortConfig.key !== column) return <ChevronUp size={14} className="opacity-30" />
        return sortConfig.direction === 'asc' ? 
            <ChevronUp size={14} className="text-indigo-600" /> : 
            <ChevronDown size={14} className="text-indigo-600" />
    }

    return (
        <div className="p-4 md:p-6">
            {/* HEADER */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
                <div>
                    <h1 className="text-2xl md:text-3xl font-bold text-gray-800 mb-2">Gestión de Usuarios</h1>
                    <p className="text-gray-600">Administra usuarios y sus créditos disponibles</p>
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
                        onClick={loadUsers}
                        className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-medium flex items-center gap-2 transition-colors"
                    >
                        <RefreshCw size={18} />
                        Actualizar
                    </button>
                </div>
            </div>

            {/* STATS CARDS */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-5">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm text-gray-600 mb-1">Total Usuarios</p>
                            <p className="text-2xl font-bold text-indigo-600">{stats.total}</p>
                        </div>
                        <div className="w-12 h-12 bg-indigo-100 rounded-full flex items-center justify-center">
                            <User size={24} className="text-indigo-600" />
                        </div>
                    </div>
                </div>
                
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-5">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm text-gray-600 mb-1">Premium Activos</p>
                            <p className="text-2xl font-bold text-green-600">{stats.premium}</p>
                        </div>
                        <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center">
                            <Crown size={24} className="text-green-600" />
                        </div>
                    </div>
                </div>
                
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-5">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm text-gray-600 mb-1">Con Créditos</p>
                            <p className="text-2xl font-bold text-blue-600">{stats.withCredits}</p>
                        </div>
                        <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
                            <Zap size={24} className="text-blue-600" />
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
                                placeholder="Buscar por ID de usuario, créditos..."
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
                                <option value="all">Todos los usuarios</option>
                                <option value="premium">Premium activos</option>
                                <option value="with_credits">Con créditos</option>
                                <option value="no_credits">Sin créditos</option>
                            </select>
                        </div>
                    </div>
                </div>
            </div>

            {/* TABLA DE USUARIOS */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                <div className="p-5 border-b">
                    <div className="flex items-center justify-between">
                        <h2 className="text-lg font-semibold text-gray-800">
                            Lista de Usuarios ({filteredAndSorted.length})
                        </h2>
                        <div className="text-sm text-gray-500">
                            Mostrando {filteredAndSorted.length} de {users.length}
                        </div>
                    </div>
                </div>
                
                <div className="p-4">
                    {loading ? (
                        <div className="py-12 text-center">
                            <div className="spinner mx-auto" style={{ width: '50px', height: '50px', borderWidth: '3px' }}></div>
                            <p className="text-gray-600 mt-4">Cargando usuarios...</p>
                        </div>
                    ) : filteredAndSorted.length === 0 ? (
                        <div className="py-12 text-center">
                            <div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                                <User size={32} className="text-gray-400" />
                            </div>
                            <h3 className="text-lg font-medium text-gray-700 mb-2">No hay usuarios encontrados</h3>
                            <p className="text-gray-500 max-w-md mx-auto">
                                {search || filter !== 'all' 
                                    ? 'No se encontraron usuarios con los filtros actuales.' 
                                    : 'Aún no hay usuarios registrados en el sistema.'}
                            </p>
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full">
                                <thead className="bg-gray-50">
                                    <tr>
                                        <th 
                                            className="text-left p-4 font-medium text-gray-600 cursor-pointer hover:bg-gray-100 transition-colors"
                                            onClick={() => handleSort('user_id')}
                                        >
                                            <div className="flex items-center gap-2">
                                                ID de Usuario
                                                <SortIcon column="user_id" />
                                            </div>
                                        </th>
                                        <th 
                                            className="text-left p-4 font-medium text-gray-600 cursor-pointer hover:bg-gray-100 transition-colors"
                                            onClick={() => handleSort('free_questions_used')}
                                        >
                                            <div className="flex items-center gap-2">
                                                Gratis usadas
                                                <SortIcon column="free_questions_used" />
                                            </div>
                                        </th>
                                        <th 
                                            className="text-left p-4 font-medium text-gray-600 cursor-pointer hover:bg-gray-100 transition-colors"
                                            onClick={() => handleSort('paid_questions_available')}
                                        >
                                            <div className="flex items-center gap-2">
                                                Pagadas disponibles
                                                <SortIcon column="paid_questions_available" />
                                            </div>
                                        </th>
                                        <th className="text-left p-4 font-medium text-gray-600">
                                            Premium
                                        </th>
                                        <th 
                                            className="text-left p-4 font-medium text-gray-600 cursor-pointer hover:bg-gray-100 transition-colors"
                                            onClick={() => handleSort('last_updated')}
                                        >
                                            <div className="flex items-center gap-2">
                                                Última actualización
                                                <SortIcon column="last_updated" />
                                            </div>
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-200">
                                    {filteredAndSorted.map(user => {
                                        const premiumStatus = getPremiumStatus(user.premium_until)
                                        const isPremium = isPremiumActive(user.premium_until)
                                        
                                        return (
                                            <tr key={user.id} className="hover:bg-gray-50 transition-colors">
                                                <td className="p-4">
                                                    <div className="font-mono text-sm font-medium text-gray-800 break-all">
                                                        {user.user_id}
                                                    </div>
                                                </td>
                                                
                                                <td className="p-4">
                                                    <div className="flex items-center gap-3">
                                                        <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                                                            user.free_questions_used >= 2 ? 
                                                            'bg-green-100' : 
                                                            'bg-blue-100'
                                                        }`}>
                                                            <Sparkles size={18} className={
                                                                user.free_questions_used >= 2 ? 
                                                                'text-green-600' : 
                                                                'text-blue-600'
                                                            } />
                                                        </div>
                                                        <div>
                                                            <div className="font-bold text-lg">
                                                                {user.free_questions_used || 0}/2
                                                            </div>
                                                            <div className="text-xs text-gray-500">
                                                                preguntas gratis
                                                            </div>
                                                        </div>
                                                    </div>
                                                </td>
                                                
                                                <td className="p-4">
                                                    <div className="flex items-center gap-3">
                                                        <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                                                            user.paid_questions_available > 0 ? 
                                                            'bg-purple-100' : 
                                                            'bg-gray-100'
                                                        }`}>
                                                            <Zap size={18} className={
                                                                user.paid_questions_available > 0 ? 
                                                                'text-purple-600' : 
                                                                'text-gray-400'
                                                            } />
                                                        </div>
                                                        <div>
                                                            <div className="font-bold text-lg">
                                                                {user.paid_questions_available || 0}
                                                            </div>
                                                            <div className="text-xs text-gray-500">
                                                                preguntas pagadas
                                                            </div>
                                                        </div>
                                                    </div>
                                                </td>
                                                
                                                <td className="p-4">
                                                    {isPremium ? (
                                                        <div className="inline-flex flex-col gap-1">
                                                            <span className="px-3 py-1 bg-gradient-to-r from-green-100 to-emerald-100 text-green-800 rounded-full text-xs font-bold flex items-center gap-2">
                                                                <Crown size={12} />
                                                                Premium Activo
                                                            </span>
                                                            <div className="text-xs text-gray-600">
                                                                Hasta: {formatDate(user.premium_until)}
                                                            </div>
                                                            {premiumStatus === 'expiring' && (
                                                                <div className="text-xs text-yellow-600 font-medium">
                                                                    ⚠ Pronto expira
                                                                </div>
                                                            )}
                                                        </div>
                                                    ) : user.premium_until ? (
                                                        <span className="px-3 py-1 bg-gray-100 text-gray-600 rounded-full text-xs font-medium">
                                                            Premium Expirado
                                                        </span>
                                                    ) : (
                                                        <span className="px-3 py-1 bg-gray-100 text-gray-500 rounded-full text-xs font-medium">
                                                            Sin Premium
                                                        </span>
                                                    )}
                                                </td>
                                                
                                                <td className="p-4">
                                                    <div className="text-sm">
                                                        <div className="font-medium">
                                                            {formatDate(user.last_updated)}
                                                        </div>
                                                    </div>
                                                </td>
                                            </tr>
                                        )
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </div>
        </div>
    )
}