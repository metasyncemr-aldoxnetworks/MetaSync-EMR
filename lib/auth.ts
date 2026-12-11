import { redirect } from 'next/navigation'
import { createClient } from './supabase/server'

export type Rol = 'medico' | 'secretaria' | 'enfermera' | 'paciente'

export type Perfil = {
  id: string
  nombre: string
  email: string | null
  rol: Rol | null
  activo: boolean
  sede_id: number | null
  zona_horaria: string
}

export const NOMBRE_ROL: Record<Rol, string> = {
  medico: 'Médico',
  secretaria: 'Secretaria',
  enfermera: 'Enfermera',
  paciente: 'Paciente',
}

// Devuelve el perfil del usuario con sesión. Sin sesión → login; sin rol activo → pendiente.
export async function obtenerPerfil(): Promise<Perfil> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data } = await supabase
    .from('perfiles')
    .select('id, nombre, email, rol, activo, sede_id, sedes(zona_horaria)')
    .eq('id', user.id)
    .single()

  if (!data || !data.activo || !data.rol || data.rol === 'paciente') redirect('/pendiente')

  const sede = data.sedes as unknown as { zona_horaria: string } | null
  return {
    id: data.id,
    nombre: data.nombre || user.email || 'Usuario',
    email: data.email,
    rol: data.rol as Rol,
    activo: data.activo,
    sede_id: data.sede_id,
    zona_horaria: sede?.zona_horaria ?? 'America/Mazatlan',
  }
}

// Exige uno de los roles; si no, regresa al inicio.
export async function exigirRol(...roles: Rol[]): Promise<Perfil> {
  const perfil = await obtenerPerfil()
  if (!perfil.rol || !roles.includes(perfil.rol)) redirect('/?aviso=sin-permiso')
  return perfil
}

export const esClinico = (rol: Rol | null) => rol === 'medico' || rol === 'enfermera'
