import React, { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { DollarSign, Calendar, TrendingUp, Download } from 'lucide-react'

export default function Earnings({ collaboratorId }) {
    const [earnings, setEarnings] = useState({
        pending: 0,
        paid: 0,
        total: 0,
        thisMonth: 0,
        lastMonth: 0
    })
    const [transactions, setTransactions] = useState([])
    const [loading, setLoading] = useState(true)
    const [requesting, setRequesting] = useState(false)

    useEffect(() => {
        const fetchEarningsData = async () => {
            try {
                // Obtener datos del colaborador
                const { data: collabData } = await supabase
                    .from('collaborators')
                    .select('earnings_pending, earnings_paid')
                    .eq('id', collaboratorId)
                    .single()

                // Obtener respuestas de este mes
                const now = new Date()
                const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString()
                
                const { data: responsesData } = await supabase
                    .from('responses')
                    .select('earnings, created_at')
                    .eq('collaborator_id', collaboratorId)
                    .gte('created_at', startOfMonth)

                // Obtener transacciones de pago
                const { data: paymentsData } = await supabase
                    .from('collaborator_payments')
                    .select('*')
                    .eq('collaborator_id', collaboratorId)
                    .order('created_at', { ascending: false })

                // Calcular ganancias del mes actual
                const thisMonthEarnings = responsesData?.reduce((sum, r) => sum + (r.earnings || 0), 0) || 0

                setEarnings({
                    pending: collabData?.earnings_pending || 0,
                    paid: collabData?.earnings_paid || 0,
                    total: (collabData?.earnings_pending || 0) + (collabData?.earnings_paid || 0),
                    thisMonth: thisMonthEarnings,
                    lastMonth: 0 // Podrías calcular el mes pasado también
                })

                setTransactions(paymentsData || [])

            } catch (error) {
                console.error('Error:', error)
            } finally {
                setLoading(false)
            }
        }

        fetchEarningsData()
    }, [collaboratorId])

    const handleRequestPayment = async () => {
        if (earnings.pending < 10) {
            alert('Mínimo 10 Bs para retirar')
            return
        }

        if (!confirm(`¿Retirar ${earnings.pending} Bs? Se aplicará 10% de recargo: ${(earnings.pending * 0.1).toFixed(2)} Bs`)) {
            return
        }

        setRequesting(true)
        try {
            // 1. Crear solicitud de pago
            const { error } = await supabase
                .from('collaborator_payments')
                .insert([{
                    collaborator_id: collaboratorId,
                    amount: earnings.pending,
                    status: 'pending',
                    payment_method: 'transferencia',
                    created_at: new Date().toISOString()
                }])

            if (error) throw error

            // 2. Actualizar ganancias del colaborador (mover de pendiente a pagado)
            const { error: updateError } = await supabase
                .from('collaborators')
                .update({
                    earnings_pending: 0,
                    earnings_paid: earnings.paid + (earnings.pending * 0.9) // 90% por el recargo
                })
                .eq('id', collaboratorId)

            if (updateError) throw updateError

            alert('✅ Solicitud enviada. El pago se procesará en 24-48 horas.')
            
            // Recargar datos
            window.location.reload()

        } catch (error) {
            console.error('Error:', error)
            alert('❌ Error al procesar la solicitud')
        } finally {
            setRequesting(false)
        }
    }

    const formatDate = (date) => {
        return new Date(date).toLocaleDateString('es-BO', {
            day: '2-digit',
            month: 'short',
            hour: '2-digit',
            minute: '2-digit'
        })
    }

    if (loading) {
        return (
            <div style={{ textAlign: 'center', padding: '40px' }}>
                <div className="spinner" style={{ width: '40px', height: '40px', margin: '0 auto' }}></div>
            </div>
        )
    }

    return (
        <div>
            <h3 style={{ fontSize: '20px', fontWeight: '600', marginBottom: '24px' }}>
                Mis Ganancias
            </h3>

            {/* RESUMEN DE GANANCIAS */}
            <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                gap: '20px',
                marginBottom: '32px'
            }}>
                <div className="card">
                    <div className="card-content" style={{ padding: '20px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                            <div style={{
                                width: '50px',
                                height: '50px',
                                background: 'linear-gradient(135deg, #10b981 0%, #34d399 100%)',
                                borderRadius: '12px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center'
                            }}>
                                <DollarSign size={24} color="white" />
                            </div>
                            <div>
                                <div style={{ fontSize: '28px', fontWeight: '700', color: '#10b981' }}>
                                    {earnings.pending.toFixed(2)} Bs
                                </div>
                                <div style={{ fontSize: '14px', color: 'var(--text-light)' }}>
                                    Pendientes
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="card">
                    <div className="card-content" style={{ padding: '20px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                            <div style={{
                                width: '50px',
                                height: '50px',
                                background: 'linear-gradient(135deg, #3b82f6 0%, #60a5fa 100%)',
                                borderRadius: '12px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center'
                            }}>
                                <Calendar size={24} color="white" />
                            </div>
                            <div>
                                <div style={{ fontSize: '28px', fontWeight: '700' }}>
                                    {earnings.thisMonth.toFixed(2)} Bs
                                </div>
                                <div style={{ fontSize: '14px', color: 'var(--text-light)' }}>
                                    Este mes
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="card">
                    <div className="card-content" style={{ padding: '20px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                            <div style={{
                                width: '50px',
                                height: '50px',
                                background: 'linear-gradient(135deg, #8b5cf6 0%, #a78bfa 100%)',
                                borderRadius: '12px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center'
                            }}>
                                <TrendingUp size={24} color="white" />
                            </div>
                            <div>
                                <div style={{ fontSize: '28px', fontWeight: '700' }}>
                                    {earnings.total.toFixed(2)} Bs
                                </div>
                                <div style={{ fontSize: '14px', color: 'var(--text-light)' }}>
                                    Total ganado
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* BOTÓN DE RETIRO */}
            <div className="card" style={{ marginBottom: '32px' }}>
                <div className="card-content" style={{ padding: '24px' }}>
                    <div style={{ 
                        display: 'flex', 
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: '20px'
                    }}>
                        <div>
                            <h4 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '8px' }}>
                                Solicitar pago
                            </h4>
                            <p style={{ color: 'var(--text-light)', fontSize: '14px' }}>
                                Retira tus ganancias pendientes. Mínimo 10 Bs. <strong>10% de recargo por retiro anticipado.</strong>
                            </p>
                        </div>
                        
                        <button
                            onClick={handleRequestPayment}
                            disabled={requesting || earnings.pending < 10}
                            style={{
                                padding: '14px 28px',
                                background: earnings.pending >= 10 ? '#10b981' : '#9ca3af',
                                color: 'white',
                                border: 'none',
                                borderRadius: '10px',
                                fontWeight: '600',
                                cursor: earnings.pending >= 10 ? 'pointer' : 'not-allowed',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '8px',
                                minWidth: '200px',
                                justifyContent: 'center'
                            }}
                        >
                            {requesting ? (
                                <>
                                    <span className="spinner"></span>
                                    Procesando...
                                </>
                            ) : (
                                <>
                                    <DollarSign size={20} />
                                    <span>Retirar {earnings.pending.toFixed(2)} Bs</span>
                                </>
                            )}
                        </button>
                    </div>
                </div>
            </div>

            {/* HISTORIAL DE TRANSACCIONES */}
            <div>
                <h4 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '20px' }}>
                    Historial de pagos
                </h4>

                {transactions.length === 0 ? (
                    <div style={{ 
                        textAlign: 'center', 
                        padding: '40px',
                        border: '1px solid var(--border)',
                        borderRadius: '12px',
                        background: 'white',
                        color: 'var(--text-light)'
                    }}>
                        <Download size={48} style={{ marginBottom: '16px', opacity: 0.5 }} />
                        <div>No hay transacciones registradas</div>
                    </div>
                ) : (
                    <div style={{ display: 'grid', gap: '12px' }}>
                        {transactions.map(tx => (
                            <div 
                                key={tx.id}
                                style={{
                                    padding: '20px',
                                    border: '1px solid var(--border)',
                                    borderRadius: '12px',
                                    background: 'white',
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center'
                                }}
                            >
                                <div>
                                    <div style={{ 
                                        fontSize: '16px', 
                                        fontWeight: '600',
                                        marginBottom: '4px'
                                    }}>
                                        {tx.amount.toFixed(2)} Bs
                                    </div>
                                    <div style={{ 
                                        fontSize: '13px', 
                                        color: 'var(--text-light)',
                                        marginBottom: '8px'
                                    }}>
                                        {formatDate(tx.created_at)} • {tx.payment_method || 'No especificado'}
                                    </div>
                                    <div style={{
                                        display: 'inline-block',
                                        padding: '4px 12px',
                                        borderRadius: '20px',
                                        fontSize: '12px',
                                        fontWeight: '500',
                                        background: tx.status === 'paid' ? '#d1fae5' :
                                                  tx.status === 'processing' ? '#fef3c7' :
                                                  '#fee2e2',
                                        color: tx.status === 'paid' ? '#065f46' :
                                              tx.status === 'processing' ? '#92400e' :
                                              '#991b1b'
                                    }}>
                                        {tx.status === 'paid' ? 'Pagado' :
                                         tx.status === 'processing' ? 'Procesando' :
                                         tx.status === 'pending' ? 'Pendiente' : tx.status}
                                    </div>
                                </div>
                                
                                {tx.receipt_url && (
                                    <a
                                        href={tx.receipt_url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        style={{
                                            padding: '8px 16px',
                                            background: '#3b82f6',
                                            color: 'white',
                                            borderRadius: '8px',
                                            textDecoration: 'none',
                                            fontSize: '14px',
                                            fontWeight: '500',
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '6px'
                                        }}
                                    >
                                        <Download size={14} />
                                        Comprobante
                                    </a>
                                )}
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    )
}