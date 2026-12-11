import { redirect } from 'next/navigation'
import { createClient } from './supabase/server'

export type Rol = 'administrador' | 'medico' | 'secretaria' | 'enfermera' | 'paciente'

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
  administrador: 'Administrador',
  medico: 'Médico',
  secretaria: 'Secretaria',
  enfermera: 'Enfermera',
  paciente: 'Paciente',
}

// Devuelve el perfil del usuario con sesión.
// Sin sesión → login; sin rol activo → pendiente; contraseña inicial → cambiarla.
export async function obtenerPerfil(): Promise<Perfil> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data } = await supabase
    .from('perfiles')
    .select('id, nombre, email, rol, activo, sede_id, debe_cambiar_contrasena, sedes(zona_horaria)')
    .eq('id', user.id)
    .single()

  if (!data || !data.activo || !data.rol || data.rol === 'paciente') redirect('/pendiente')
  if (data.debe_cambiar_contrasena) redirect('/cambiar-contrasena')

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

// Captura datos clínicos (preconsulta, laboratorio)
export const esClinico = (rol: Rol | null) => rol === 'medico' || rol === 'enfermera'
// Puede ver información clínica
export const veClinico = (rol: Rol | null) => rol === 'medico' || rol === 'enfermera' || rol === 'administrador'
// Tareas administrativas: pacientes y agenda
export const esAdministrativo = (rol: Rol | null) => rol === 'administrador' || rol === 'medico' || rol === 'secretaria'
