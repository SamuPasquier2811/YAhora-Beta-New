import React, { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { ToggleLeft } from 'lucide-react'

export default function Collaborators() {
  const [collabs, setCollabs] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    load()
  }, [])

  async function load() {
    setLoading(true)
    try {
      const { data, error } = await supabase
        .from('collaborators')
        .select('*')
        .order('created_at', { ascending: false })

      if (error) throw error
      setCollabs(data || [])
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  async function toggleActive(id, current) {
    try {
      await supabase
        .from('collaborators')
        .update({ is_active: !current })
        .eq('id', id)

      setCollabs(prev =>
        prev.map(c =>
          c.id === id ? { ...c, is_active: !current } : c
        )
      )
    } catch (err) {
      console.error('Error toggle:', err)
    }
  }

  return (
    <div className="p-6">
      <h2 className="text-2xl font-semibold mb-6 tracking-tight">
        Colaboradores
      </h2>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <table className="min-w-full text-sm">
          <thead className="bg-gray-50 border-b">
            <tr>
              {[
                "Nombre",
                "Email",
                "Respuestas",
                "Pendiente (Bs)",
                "Rating",
                "Estado",
                ""
              ].map(h => (
                <th key={h} className="text-left px-4 py-3 font-medium text-gray-600">
                  {h}
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {loading ? (
              <tr>
                <td colSpan="7" className="p-8 text-center text-gray-500">
                  Cargando...
                </td>
              </tr>
            ) : collabs.length === 0 ? (
              <tr>
                <td colSpan="7" className="p-8 text-center text-gray-500">
                  No hay colaboradores.
                </td>
              </tr>
            ) : (
              collabs.map(c => (
                <tr
                  key={c.id}
                  className="border-t hover:bg-gray-50 transition-colors"
                >
                  <td className="px-4 py-3">{c.name}</td>
                  <td className="px-4 py-3">{c.email}</td>
                  <td className="px-4 py-3">{c.total_responses ?? 0}</td>
                  <td className="px-4 py-3">
                    {(c.earnings_pending || 0).toFixed
                      ? (c.earnings_pending || 0).toFixed(2)
                      : c.earnings_pending}
                  </td>
                  <td className="px-4 py-3">{c.rating ?? "-"}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`px-3 py-1 rounded-full text-xs font-medium ${
                        c.is_active
                          ? "bg-green-100 text-green-700"
                          : "bg-gray-200 text-gray-600"
                      }`}
                    >
                      {c.is_active ? "Activo" : "Inactivo"}
                    </span>
                  </td>

                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => toggleActive(c.id, c.is_active)}
                      className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm border hover:bg-gray-100 transition-all active:scale-95"
                    >
                      <ToggleLeft size={17} />
                      {c.is_active ? "Desactivar" : "Activar"}
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
