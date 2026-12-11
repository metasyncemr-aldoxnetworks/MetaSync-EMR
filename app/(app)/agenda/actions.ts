'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { exigirRol } from '@/lib/auth'
import { localAUtc } from '@/lib/fechas'
import { createClient } from '@/lib/supabase/server'

export async function crearCita(f: FormData) {
  await exigirRol('administrador', 'medico', 'secretaria')
  const sedeId = Number(f.get('sede_id'))
  const dia = String(f.get('dia') ?? '')
  const volver = `/agenda?dia=${dia}&sede=${sedeId}`
  const err = (m: string) => redirect(`${volver}&error=${encodeURIComponent(m)}`)

  const supabase = await createClient()
  const folio = Number(f.get('folio'))
  const { data: paciente } = await supabase.from('pacientes').select('id').eq('folio', folio).single()
  if (!paciente) err(`No existe un paciente con folio ${folio}.`)

  const { data: sede } = await supabase.from('sedes').select('zona_horaria').eq('id', sedeId).single()
  if (!sede) err('Sede no válida.')

  const inicio = localAUtc(`${dia}T${String(f.get('hora'))}`, sede!.zona_horaria)
  const fin = new Date(new Date(inicio).getTime() + Number(f.get('minutos') ?? 30) * 60000).toISOString()

  // Evita empalmes en la misma sede
  const { count } = await supabase
    .from('citas')
    .select('id', { count: 'exact', head: true })
    .eq('sede_id', sedeId)
    .not('estado', 'in', '(cancelada,no_asistio)')
    .lt('inicio', fin)
    .gt('fin', inicio)
  if (count) err('Ese horario se empalma con otra cita.')

  const { error } = await supabase.from('citas').insert({
    paciente_id: paciente!.id,
    sede_id: sedeId,
    inicio,
    fin,
    motivo: String(f.get('motivo') ?? ''),
  })
  if (error) err('No se pudo guardar: ' + error.message)
  revalidatePath('/agenda')
  redirect(`${volver}&ok=1`)
}

export async function cambiarEstadoCita(f: FormData) {
  await exigirRol('administrador', 'medico', 'secretaria', 'enfermera')
  const volver = String(f.get('volver') ?? '/agenda')
  const supabase = await createClient()
  const { error } = await supabase.from('citas').update({ estado: String(f.get('estado')) }).eq('id', String(f.get('cita_id')))
  if (error) redirect(`${volver}&error=${encodeURIComponent('No se pudo actualizar: ' + error.message)}`)
  revalidatePath('/agenda')
  redirect(volver.startsWith('/agenda') ? volver : '/agenda')
}
