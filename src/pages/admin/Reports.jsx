import React, { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'

export default function Reports() {
  const [loading, setLoading] = useState(true)
  const [questionsPerDay, setQuestionsPerDay] = useState([])
  const [topCollaborators, setTopCollaborators] = useState([])
  const [earningsSummary, setEarningsSummary] = useState({ totalEarnings: 0, months: [] })

  useEffect(() => {
    loadAll()
    // eslint-disable-next-line
  }, [])

  async function loadAll() {
    setLoading(true)
    try {
      // Preguntas por día (últimos 14 días)
      const since = new Date()
      since.setDate(since.getDate() - 13)
      const { data: qdata } = await supabase
        .from('questions')
        .select('created_at')
        .gte('created_at', since.toISOString())
      const grouped = {}
      (qdata || []).forEach(q => {
        const d = new Date(q.created_at).toLocaleDateString()
        grouped[d] = (grouped[d] || 0) + 1
      })
      setQuestionsPerDay(Object.entries(grouped).map(([day, count]) => ({ day, count })))

      // Top colaboradores por respuestas
      const { data: resp } = await supabase
        .from('responses')
        .select('collaborator_id, collaborator_name, count: id')
      // If API doesn't support count alias, compute manually:
      const map = {}
      (resp || []).forEach(r => {
        const key = r.collaborator_id || r.collaborator_name || 'anon'
        map[key] = (map[key] || 0) + 1
      })
      const top = Object.entries(map).map(([k, v]) => ({ collaborator: k, responses: v })).sort((a,b)=>b.responses-a.responses).slice(0,10)
      setTopCollaborators(top)

      // Earnings total
      const { data: responses } = await supabase.from('responses').select('earnings')
      const totalEarnings = (responses || []).reduce((s, r) => s + (r.earnings || 0), 0)
      setEarningsSummary({ totalEarnings, months: [] })
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="p-6">
      <h2 className="text-2xl font-semibold mb-4">Reportes y estadísticas</h2>

      {loading ? <p>Cargando...</p> : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
            <div className="bg-white rounded p-4 shadow">
              <h3 className="font-semibold mb-2">Preguntas (últimos 14 días)</h3>
              {questionsPerDay.length === 0 ? <p>No hay datos.</p> : (
                <div className="space-y-1">
                  {questionsPerDay.map(q => (
                    <div key={q.day} className="flex justify-between">
                      <div className="text-sm text-gray-600">{q.day}</div>
                      <div className="font-medium">{q.count}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white rounded p-4 shadow">
              <h3 className="font-semibold mb-2">Ganancias totales</h3>
              <div className="text-3xl font-bold">{earningsSummary.totalEarnings.toFixed(2)} Bs</div>
              <p className="text-sm text-gray-500">Basado en los campos "earnings" de respuestas.</p>
            </div>
          </div>

          <div className="bg-white rounded p-4 shadow mb-6">
            <h3 className="font-semibold mb-3">Top colaboradores (por respuestas)</h3>
            {topCollaborators.length === 0 ? <p>No hay datos.</p> : (
              <ul className="space-y-2">
                {topCollaborators.map(t => (
                  <li key={t.collaborator} className="flex justify-between">
                    <div className="text-sm">{t.collaborator}</div>
                    <div className="font-medium">{t.responses}</div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </div>
  )
}
