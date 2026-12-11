import { notFound } from 'next/navigation'
import { createClient } from './supabase/server'
import { nombreCompleto } from './pacientes'

// Datos mínimos del paciente para los encabezados de los formularios.
export async function pacienteParaForm(id: string) {
  const supabase = await createClient()
  const { data } = await supabase.from('pacientes').select('*').eq('id', id).single()
  if (!data) notFound()
  return { paciente: data, nombre: nombreCompleto(data) }
}
