import React, { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { 
    Filter, Eye, RefreshCw, Search, MessageSquare, 
    User, Clock, CheckCircle, XCircle, AlertCircle,
    Image as ImageIcon, ChevronDown, ChevronUp
} from 'lucide-react'

export default function Questions() {
    const [questions, setQuestions] = useState([])
    const [loading, setLoading] = useState(true)
    const [statusFilter, setStatusFilter] = useState('all')
    const [categoryFilter, setCategoryFilter] = useState('all')
    const [search, setSearch] = useState('')
    const [expandedQuestion, setExpandedQuestion] = useState(null)
    const [questionDetails, setQuestionDetails] = useState({})

    useEffect(() => {
        load()
    }, [])

    async function load() {
        setLoading(true)
        try {
            // Traer preguntas con respuestas anidadas
            const { data, error } = await supabase
                .from('questions')
                .select('*, responses (*)')
                .order('created_at', { ascending: false })
                .limit(200)

            if (error) throw error
            setQuestions(data || [])
        } catch (err) {
            console.error('Error cargando preguntas:', err)
        } finally {
            setLoading(false)
        }
    }

    // Cargar detalles completos de una pregunta (incluyendo attachments completos)
    const loadQuestionDetails = async (questionId) => {
        try {
            const { data, error } = await supabase
                .from('questions')
                .select('*')
                .eq('id', questionId)
                .single()

            if (error) throw error
            setQuestionDetails(prev => ({
                ...prev,
                [questionId]: data
            }))
            return data
        } catch (error) {
            console.error('Error cargando detalles:', error)
            return null
        }
    }

    // Toggle para expandir/colapsar pregunta
    const toggleQuestion = async (questionId) => {
        if (expandedQuestion === questionId) {
            setExpandedQuestion(null)
        } else {
            setExpandedQuestion(questionId)
            // Cargar detalles si no los tenemos
            if (!questionDetails[questionId]) {
                await loadQuestionDetails(questionId)
            }
        }
    }

    // Filtrar preguntas
    const filtered = questions.filter(q => {
        // Filtro por estado
        if (statusFilter !== 'all' && q.status !== statusFilter) return false
        
        // Filtro por categoría
        if (categoryFilter !== 'all' && q.category !== categoryFilter) return false
        
        // Filtro por búsqueda
        if (search) {
            const searchLower = search.toLowerCase()
            return (
                q.body.toLowerCase().includes(searchLower) ||
                q.user_id.toLowerCase().includes(searchLower) ||
                q.category?.toLowerCase().includes(searchLower)
            )
        }
        
        return true
    })

    // Obtener estadísticas
    const stats = {
        total: questions.length,
        pending: questions.filter(q => q.status === 'pending').length,
        answered: questions.filter(q => q.status === 'answered').length,
        expired: questions.filter(q => q.status === 'expired').length
    }

    // Categorías únicas
    const categories = Array.from(new Set(
        questions.map(q => q.category).filter(Boolean)
    ))

    // Formatear fecha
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

    // Obtener color según estado
    const getStatusColor = (status) => {
        switch(status) {
            case 'answered': return 'bg-green-100 text-green-800'
            case 'pending': return 'bg-yellow-100 text-yellow-800'
            case 'expired': return 'bg-red-100 text-red-800'
            default: return 'bg-gray-100 text-gray-800'
        }
    }

    // Obtener icono según estado
    const getStatusIcon = (status) => {
        switch(status) {
            case 'answered': return <CheckCircle size={14} />
            case 'pending': return <AlertCircle size={14} />
            case 'expired': return <XCircle size={14} />
            default: return <AlertCircle size={14} />
        }
    }

    // Verificar si hay imágenes
    const hasImages = (questionId) => {
        const question = questionDetails[questionId] || questions.find(q => q.id === questionId)
        return question?.attachments && question.attachments.length > 0
    }

    // Manejar clic en imagen
    const handleImageClick = (imageUrl) => {
        window.open(imageUrl, '_blank', 'noopener,noreferrer')
    }

    return (
        <div className="p-4 md:p-6">
            {/* HEADER */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
                <div>
                    <h1 className="text-2xl md:text-3xl font-bold text-gray-800 mb-2">Gestión de Preguntas</h1>
                    <p className="text-gray-600">Administra todas las preguntas del sistema</p>
                </div>
                
                <button
                    onClick={load}
                    className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-medium flex items-center gap-2 transition-colors"
                >
                    <RefreshCw size={18} />
                    Actualizar
                </button>
            </div>

            {/* STATS CARDS */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-5">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm text-gray-600 mb-1">Total</p>
                            <p className="text-2xl font-bold text-indigo-600">{stats.total}</p>
                        </div>
                        <div className="w-12 h-12 bg-indigo-100 rounded-full flex items-center justify-center">
                            <MessageSquare size={24} className="text-indigo-600" />
                        </div>
                    </div>
                </div>
                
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
                            <p className="text-sm text-gray-600 mb-1">Respondidas</p>
                            <p className="text-2xl font-bold text-green-600">{stats.answered}</p>
                        </div>
                        <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center">
                            <CheckCircle size={24} className="text-green-600" />
                        </div>
                    </div>
                </div>
                
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-5">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm text-gray-600 mb-1">Expiradas</p>
                            <p className="text-2xl font-bold text-red-600">{stats.expired}</p>
                        </div>
                        <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center">
                            <XCircle size={24} className="text-red-600" />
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
                                placeholder="Buscar por pregunta, usuario o categoría..."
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
                                value={statusFilter}
                                onChange={(e) => setStatusFilter(e.target.value)}
                                className="px-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all"
                            >
                                <option value="all">Todos los estados</option>
                                <option value="pending">Pendientes</option>
                                <option value="answered">Respondidas</option>
                                <option value="expired">Expiradas</option>
                            </select>
                        </div>
                        
                        <div className="flex items-center gap-2">
                            <Filter size={18} className="text-gray-500" />
                            <select
                                value={categoryFilter}
                                onChange={(e) => setCategoryFilter(e.target.value)}
                                className="px-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all min-w-[180px]"
                            >
                                <option value="all">Todas las categorías</option>
                                {categories.map(cat => (
                                    <option key={cat} value={cat}>{cat}</option>
                                ))}
                            </select>
                        </div>
                    </div>
                </div>
            </div>

            {/* TABLA DE PREGUNTAS */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                <div className="p-5 border-b">
                    <div className="flex items-center justify-between">
                        <h2 className="text-lg font-semibold text-gray-800">
                            Lista de Preguntas ({filtered.length})
                        </h2>
                        <div className="text-sm text-gray-500">
                            Mostrando {filtered.length} de {questions.length}
                        </div>
                    </div>
                </div>
                
                <div className="p-4">
                    {loading ? (
                        <div className="py-12 text-center">
                            <div className="spinner mx-auto" style={{ width: '50px', height: '50px', borderWidth: '3px' }}></div>
                            <p className="text-gray-600 mt-4">Cargando preguntas...</p>
                        </div>
                    ) : filtered.length === 0 ? (
                        <div className="py-12 text-center">
                            <div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                                <MessageSquare size={32} className="text-gray-400" />
                            </div>
                            <h3 className="text-lg font-medium text-gray-700 mb-2">No hay preguntas encontradas</h3>
                            <p className="text-gray-500 max-w-md mx-auto">
                                {search || statusFilter !== 'all' || categoryFilter !== 'all' 
                                    ? 'No se encontraron preguntas con los filtros actuales.' 
                                    : 'Aún no hay preguntas en el sistema.'}
                            </p>
                        </div>
                    ) : (
                        <div className="space-y-4">
                            {filtered.map(question => {
                                const isExpanded = expandedQuestion === question.id
                                const hasQuestionImages = hasImages(question.id)
                                const questionWithDetails = questionDetails[question.id] || question
                                
                                return (
                                    <div 
                                        key={question.id}
                                        className="border border-gray-200 rounded-lg overflow-hidden hover:border-gray-300 transition-colors"
                                    >
                                        {/* CABECERA DE LA PREGUNTA */}
                                        <div 
                                            className="p-4 cursor-pointer hover:bg-gray-50 transition-colors"
                                            onClick={() => toggleQuestion(question.id)}
                                        >
                                            <div className="flex justify-between items-start">
                                                <div className="flex-1 min-w-0">
                                                    <div className="flex items-center gap-3 mb-3">
                                                        <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg ${getStatusColor(question.status)}`}>
                                                            {getStatusIcon(question.status)}
                                                            <span className="font-medium text-sm capitalize">
                                                                {question.status === 'answered' ? 'Respondida' : 
                                                                 question.status === 'pending' ? 'Pendiente' : 
                                                                 question.status === 'expired' ? 'Expirada' : question.status}
                                                            </span>
                                                        </div>
                                                        
                                                        {question.category && (
                                                            <span className="px-3 py-1 bg-gray-100 text-gray-700 rounded-full text-xs font-medium">
                                                                {question.category}
                                                            </span>
                                                        )}
                                                        
                                                        <div className="flex items-center gap-2 text-xs text-gray-500">
                                                            <Clock size={12} />
                                                            <span>{question.response_time_minutes || 7} min</span>
                                                        </div>
                                                        
                                                        {hasQuestionImages && (
                                                            <div className="flex items-center gap-1 text-xs text-blue-600">
                                                                <ImageIcon size={12} />
                                                                <span>Con imágenes</span>
                                                            </div>
                                                        )}
                                                    </div>
                                                    
                                                    <div className="mb-3">
                                                        <p className="text-gray-800 font-medium leading-relaxed line-clamp-2">
                                                            {question.body}
                                                        </p>
                                                    </div>
                                                    
                                                    <div className="flex flex-wrap items-center gap-4 text-sm text-gray-600">
                                                        <div className="flex items-center gap-2">
                                                            <User size={14} />
                                                            <span className="font-mono">{question.user_id}</span>
                                                        </div>
                                                        
                                                        <div className="flex items-center gap-2">
                                                            <MessageSquare size={14} />
                                                            <span>{question.responses?.length || 0} respuesta(s)</span>
                                                        </div>
                                                        
                                                        <div className="text-gray-500">
                                                            {formatDate(question.created_at)}
                                                        </div>
                                                    </div>
                                                </div>
                                                
                                                <div className="ml-4 flex items-center gap-3">
                                                    <div className="text-right">
                                                        <div className="text-sm font-medium text-gray-700">
                                                            {(question.responses || []).length} respuesta(s)
                                                        </div>
                                                    </div>
                                                    
                                                    {isExpanded ? 
                                                        <ChevronUp size={20} className="text-gray-400" /> : 
                                                        <ChevronDown size={20} className="text-gray-400" />
                                                    }
                                                </div>
                                            </div>
                                        </div>
                                        
                                        {/* DETALLES EXPANDIDOS */}
                                        {isExpanded && (
                                            <div className="border-t border-gray-200 p-5 bg-gray-50">
                                                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                                                    {/* DETALLES DE LA PREGUNTA */}
                                                    <div>
                                                        <h4 className="text-lg font-semibold text-gray-800 mb-4">Detalles de la Pregunta</h4>
                                                        
                                                        <div className="space-y-4">
                                                            <div className="bg-white p-4 rounded-lg border border-gray-200">
                                                                <h5 className="font-medium text-gray-700 mb-2">Pregunta completa:</h5>
                                                                <p className="text-gray-800">{question.body}</p>
                                                            </div>
                                                            
                                                            <div className="grid grid-cols-2 gap-4">
                                                                <div className="bg-white p-4 rounded-lg border border-gray-200">
                                                                    <div className="text-sm text-gray-500 mb-1">Usuario</div>
                                                                    <div className="font-mono text-sm">{question.user_id}</div>
                                                                </div>
                                                                
                                                                <div className="bg-white p-4 rounded-lg border border-gray-200">
                                                                    <div className="text-sm text-gray-500 mb-1">Tiempo de respuesta</div>
                                                                    <div className="font-medium">{question.response_time_minutes || 7} minutos</div>
                                                                </div>
                                                                
                                                                <div className="bg-white p-4 rounded-lg border border-gray-200">
                                                                    <div className="text-sm text-gray-500 mb-1">Categoría</div>
                                                                    <div className="font-medium">{question.category || 'General'}</div>
                                                                </div>
                                                                
                                                                <div className="bg-white p-4 rounded-lg border border-gray-200">
                                                                    <div className="text-sm text-gray-500 mb-1">Creada</div>
                                                                    <div className="font-medium">{formatDate(question.created_at)}</div>
                                                                </div>
                                                            </div>
                                                        </div>
                                                        
                                                        {/* IMÁGENES DE LA PREGUNTA */}
                                                        {hasQuestionImages && (
                                                            <div className="mt-6">
                                                                <div className="flex items-center gap-2 mb-3">
                                                                    <ImageIcon size={18} className="text-blue-600" />
                                                                    <h5 className="font-semibold text-gray-700">Imágenes adjuntas ({questionWithDetails.attachments.length})</h5>
                                                                </div>
                                                                
                                                                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-3">
                                                                    {questionWithDetails.attachments.map((img, index) => {
                                                                        const imageUrl = img.thumbnail || img.url || img
                                                                        
                                                                        return (
                                                                            <div 
                                                                                key={index}
                                                                                className="relative aspect-square rounded-lg overflow-hidden border border-gray-300 cursor-pointer hover:border-blue-500 transition-colors"
                                                                                onClick={() => handleImageClick(imageUrl)}
                                                                                title="Haz clic para ver en tamaño completo"
                                                                            >
                                                                                <img 
                                                                                    src={imageUrl}
                                                                                    alt={`Imagen adjunta ${index + 1}`}
                                                                                    className="w-full h-full object-cover"
                                                                                    onError={(e) => {
                                                                                        e.target.onerror = null
                                                                                        e.target.src = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTAwIiBoZWlnaHQ9IjEwMCIgdmlld0JveD0iMCAwIDEwMCAxMDAiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PHJlY3Qgd2lkdGg9IjEwMCIgaGVpZ2h0PSIxMDAiIGZpbGw9IiNGM0Y0RjYiLz48Y2lyY2xlIGN4PSI1MCIgY3k9IjM1IiByPSIxMCIgZmlsbD0iI0QxRDVEMyIvPjxwYXRoIGQ9Ik03MCA3MEw3MCA3MEw3MCA3MEw3MCA3MFoiIGZpbGw9IiNENERERkQiLz48L3N2Zz4K'
                                                                                    }}
                                                                                />
                                                                                
                                                                                <div className="absolute top-1 right-1 bg-black bg-opacity-60 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center">
                                                                                    {index + 1}
                                                                                </div>
                                                                            </div>
                                                                        )
                                                                    })}
                                                                </div>
                                                            </div>
                                                        )}
                                                    </div>
                                                    
                                                    {/* RESPUESTAS */}
                                                    <div>
                                                        <h4 className="text-lg font-semibold text-gray-800 mb-4">
                                                            Respuestas ({(question.responses || []).length})
                                                        </h4>
                                                        
                                                        {(question.responses || []).length === 0 ? (
                                                            <div className="bg-white p-6 rounded-lg border border-gray-200 text-center">
                                                                <div className="w-12 h-12 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-3">
                                                                    <MessageSquare size={24} className="text-gray-400" />
                                                                </div>
                                                                <p className="text-gray-600">Aún no hay respuestas para esta pregunta</p>
                                                            </div>
                                                        ) : (
                                                            <div className="space-y-4 max-h-[400px] overflow-y-auto pr-2">
                                                                {question.responses.map(response => (
                                                                    <div key={response.id} className="bg-white p-4 rounded-lg border border-gray-200">
                                                                        <div className="flex justify-between items-start mb-3">
                                                                            <div className="flex items-center gap-3">
                                                                                <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                                                                                    <User size={18} className="text-blue-600" />
                                                                                </div>
                                                                                <div>
                                                                                    <div className="font-medium text-gray-800">
                                                                                        {response.collaborator_name || 'Colaborador'}
                                                                                    </div>
                                                                                    <div className="text-xs text-gray-500">
                                                                                        {formatDate(response.created_at)}
                                                                                    </div>
                                                                                </div>
                                                                            </div>
                                                                            
                                                                            {response.earnings && (
                                                                                <div className="px-3 py-1 bg-green-100 text-green-800 rounded-full text-sm font-medium">
                                                                                    {response.earnings} Bs
                                                                                </div>
                                                                            )}
                                                                        </div>
                                                                        
                                                                        <div className="text-gray-700 leading-relaxed">
                                                                            {response.body}
                                                                        </div>
                                                                        
                                                                        {response.attachments && response.attachments.length > 0 && (
                                                                            <div className="mt-3 pt-3 border-t border-gray-100">
                                                                                <div className="flex items-center gap-2 mb-2 text-sm text-blue-600">
                                                                                    <ImageIcon size={14} />
                                                                                    <span>{response.attachments.length} imagen(es) adjunta(s)</span>
                                                                                </div>
                                                                                <div className="flex flex-wrap gap-2">
                                                                                    {response.attachments.map((img, idx) => {
                                                                                        const imgUrl = img.thumbnail || img.url || img
                                                                                        return (
                                                                                            <div 
                                                                                                key={idx}
                                                                                                className="w-16 h-16 rounded border border-gray-300 overflow-hidden cursor-pointer"
                                                                                                onClick={() => handleImageClick(imgUrl)}
                                                                                            >
                                                                                                <img 
                                                                                                    src={imgUrl}
                                                                                                    alt={`Imagen ${idx + 1}`}
                                                                                                    className="w-full h-full object-cover"
                                                                                                />
                                                                                            </div>
                                                                                        )
                                                                                    })}
                                                                                </div>
                                                                            </div>
                                                                        )}
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                )
                            })}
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
                
                .line-clamp-2 {
                    display: -webkit-box;
                    -webkit-line-clamp: 2;
                    -webkit-box-orient: vertical;
                    overflow: hidden;
                }
            `}</style>
        </div>
    )
}