export type PacienteBasico = {
  id: string
  folio: number
  nombre: string
  apellido_paterno: string
  apellido_materno: string | null
  fecha_nacimiento: string | null
  sexo: string | null
}

export function nombreCompleto(p: Pick<PacienteBasico, 'nombre' | 'apellido_paterno' | 'apellido_materno'>) {
  return [p.nombre, p.apellido_paterno, p.apellido_materno].filter(Boolean).join(' ')
}

export function iniciales(p: Pick<PacienteBasico, 'nombre' | 'apellido_paterno'>) {
  return (p.nombre[0] ?? '') + (p.apellido_paterno[0] ?? '')
}

export const ESTADO_CITA: Record<string, { texto: string; clase: string }> = {
  programada: { texto: 'Programada', clase: 'neutra' },
  confirmada: { texto: 'Confirmada', clase: 'ok' },
  en_sala: { texto: 'En sala', clase: 'alerta' },
  atendida: { texto: 'Atendida', clase: 'ok' },
  cancelada: { texto: 'Cancelada', clase: 'mal' },
  no_asistio: { texto: 'No asistió', clase: 'mal' },
}
