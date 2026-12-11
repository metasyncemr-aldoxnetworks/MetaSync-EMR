'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { exigirRol } from '@/lib/auth'
import { localAUtc } from '@/lib/fechas'
import { createClient } from '@/lib/supabase/server'

const texto = (f: FormData, k: string) => {
  const v = String(f.get(k) ?? '').trim()
  return v === '' ? null : v
}
const err = (ruta: string, msg: string) => redirect(`${ruta}?error=${encodeURIComponent(msg)}`)

// Rangos físicamente posibles: atrapan errores de captura (p. ej. 900 kg o HbA1c de 70).
const RANGO_POSIBLE: Record<string, [number, number]> = {
  peso: [2, 400], talla: [40, 230], cintura: [30, 250], cadera: [30, 250], grasa_pct: [2, 75],
  musculo_kg: [5, 120], grasa_visceral: [1, 60], ta_sistolica: [60, 280], ta_diastolica: [30, 180], fc: [25, 220],
  glucosa_capilar: [15, 800], hba1c: [3, 20], glucosa_ayuno: [15, 800], glucosa_pp: [15, 900], insulina: [0.5, 500],
  colesterol_total: [40, 800], ldl: [5, 600], hdl: [5, 200], trigliceridos: [10, 5000], creatinina: [0.1, 20],
  uacr: [0, 10000], alt: [1, 3000], ast: [1, 3000], plaquetas: [5, 1500], tsh: [0.001, 200], t4_libre: [0.05, 10],
}

function leerDatosPaciente(f: FormData) {
  return {
    nombre: texto(f, 'nombre'),
    apellido_paterno: texto(f, 'apellido_paterno'),
    apellido_materno: texto(f, 'apellido_materno'),
    fecha_nacimiento: texto(f, 'fecha_nacimiento'),
    sexo: texto(f, 'sexo'),
    curp: texto(f, 'curp')?.toUpperCase() ?? null,
    telefono: texto(f, 'telefono'),
    email: texto(f, 'email'),
    sede_id: f.get('sede_id') ? Number(f.get('sede_id')) : null,
    notas_administrativas: texto(f, 'notas_administrativas'),
  }
}

export async function crearPaciente(f: FormData) {
  await exigirRol('administrador', 'medico', 'secretaria')
  const datos = leerDatosPaciente(f)
  if (!datos.nombre || !datos.apellido_paterno) err('/pacientes/nuevo', 'Nombre y apellido paterno son obligatorios.')
  const supabase = await createClient()
  const { data, error } = await supabase.from('pacientes').insert(datos).select('id').single()
  if (error) err('/pacientes/nuevo', 'No se pudo guardar: ' + error.message)
  redirect(`/pacientes/${data!.id}?tab=datos&ok=creado`)
}

export async function editarPaciente(f: FormData) {
  await exigirRol('administrador', 'medico', 'secretaria')
  const id = String(f.get('id'))
  const supabase = await createClient()
  const { error } = await supabase.from('pacientes').update(leerDatosPaciente(f)).eq('id', id)
  if (error) err(`/pacientes/${id}/editar`, 'No se pudo guardar: ' + error.message)
  revalidatePath(`/pacientes/${id}`)
  redirect(`/pacientes/${id}?tab=datos&ok=guardado`)
}

// Guarda un grupo de mediciones con la misma fecha (preconsulta o laboratorio).
async function guardarMediciones(f: FormData, campos: string[], origen: 'consultorio' | 'laboratorio', rutaForm: string) {
  const perfil = await exigirRol('medico', 'enfermera')
  const id = String(f.get('paciente_id'))
  const fechaLocal = String(f.get('fecha') ?? '')
  if (!fechaLocal) err(rutaForm, 'Indica la fecha.')
  const medidoEn = localAUtc(fechaLocal.includes('T') ? fechaLocal : `${fechaLocal}T08:00`, perfil.zona_horaria)
  if (new Date(medidoEn).getTime() > Date.now() + 5 * 60000) err(rutaForm, 'La fecha no puede estar en el futuro.')
  const nota = texto(f, 'nota')

  const filas = []
  for (const c of campos) {
    const crudo = String(f.get(c) ?? '').trim().replace(',', '.')
    if (!crudo) continue
    const valor = Number(crudo)
    const [min, max] = RANGO_POSIBLE[c]
    if (!Number.isFinite(valor) || valor < min || valor > max) {
      err(rutaForm, `El valor de ${c.replaceAll('_', ' ')} (${crudo}) está fuera de lo posible. Revisa la captura.`)
    }
    filas.push({ paciente_id: id, indicador: c, valor, medido_en: medidoEn, origen, nota })
  }
  if (!filas.length) err(rutaForm, 'Captura al menos un valor.')

  const supabase = await createClient()
  const { error } = await supabase.from('mediciones').insert(filas)
  if (error) err(rutaForm, 'No se pudo guardar: ' + error.message)
  revalidatePath(`/pacientes/${id}`)
  redirect(`/pacientes/${id}?tab=tablero&ok=${filas.length}`)
}

export async function guardarPreconsulta(f: FormData) {
  const id = String(f.get('paciente_id'))
  await guardarMediciones(
    f,
    ['peso', 'talla', 'cintura', 'cadera', 'grasa_pct', 'musculo_kg', 'grasa_visceral', 'ta_sistolica', 'ta_diastolica', 'fc', 'glucosa_capilar'],
    'consultorio',
    `/pacientes/${id}/preconsulta`,
  )
}

export async function guardarLaboratorio(f: FormData) {
  const id = String(f.get('paciente_id'))
  await guardarMediciones(
    f,
    ['hba1c', 'glucosa_ayuno', 'glucosa_pp', 'insulina', 'colesterol_total', 'ldl', 'hdl', 'trigliceridos', 'creatinina', 'uacr', 'alt', 'ast', 'plaquetas', 'tsh', 't4_libre'],
    'laboratorio',
    `/pacientes/${id}/laboratorio`,
  )
}

export async function guardarNota(f: FormData) {
  const perfil = await exigirRol('medico')
  const id = String(f.get('paciente_id'))
  const firmar = f.get('accion') === 'firmar'
  const datos = {
    paciente_id: id,
    tipo: texto(f, 'tipo') ?? 'evolucion',
    sede_id: f.get('sede_id') ? Number(f.get('sede_id')) : perfil.sede_id,
    motivo: texto(f, 'motivo'),
    subjetivo: texto(f, 'subjetivo'),
    objetivo: texto(f, 'objetivo'),
    analisis: texto(f, 'analisis'),
    plan: texto(f, 'plan'),
    diagnosticos: texto(f, 'diagnosticos'),
    firmada: firmar,
  }
  if (!datos.motivo && !datos.subjetivo && !datos.plan) err(`/pacientes/${id}/notas/nueva`, 'La nota está vacía.')
  const supabase = await createClient()
  const { error } = await supabase.from('notas_clinicas').insert(datos)
  if (error) err(`/pacientes/${id}/notas/nueva`, 'No se pudo guardar: ' + error.message)
  revalidatePath(`/pacientes/${id}`)
  redirect(`/pacientes/${id}?tab=notas&ok=${firmar ? 'firmada' : 'borrador'}`)
}

export async function firmarNota(f: FormData) {
  await exigirRol('medico')
  const id = String(f.get('paciente_id'))
  const supabase = await createClient()
  const { error } = await supabase.from('notas_clinicas').update({ firmada: true }).eq('id', String(f.get('nota_id')))
  if (error) err(`/pacientes/${id}`, 'No se pudo firmar: ' + error.message)
  revalidatePath(`/pacientes/${id}`)
  redirect(`/pacientes/${id}?tab=notas&ok=firmada`)
}

export async function guardarMeta(f: FormData) {
  await exigirRol('medico')
  const id = String(f.get('paciente_id'))
  const indicador = String(f.get('indicador'))
  const num = (k: string) => {
    const v = String(f.get(k) ?? '').trim().replace(',', '.')
    return v === '' ? null : Number(v)
  }
  const meta_min = num('meta_min')
  const meta_max = num('meta_max')
  const supabase = await createClient()
  const ruta = `/pacientes/${id}/metas`
  if ((meta_min != null && !Number.isFinite(meta_min)) || (meta_max != null && !Number.isFinite(meta_max))) err(ruta, 'Valor de meta no válido.')
  if (meta_min != null && meta_max != null && meta_min > meta_max) err(ruta, 'El mínimo no puede ser mayor que el máximo.')

  const { error } =
    meta_min == null && meta_max == null
      ? // Sin valores: vuelve a la meta del catálogo dejando constancia del cambio
        await supabase.from('metas_paciente').upsert({ paciente_id: id, indicador, meta_min: null, meta_max: null, motivo: texto(f, 'motivo') ?? 'Sin meta' })
      : await supabase.from('metas_paciente').upsert({ paciente_id: id, indicador, meta_min, meta_max, motivo: texto(f, 'motivo') })
  if (error) err(ruta, 'No se pudo guardar: ' + error.message)
  revalidatePath(`/pacientes/${id}`)
  redirect(`${ruta}?ok=1`)
}

export async function agregarTratamiento(f: FormData) {
  await exigirRol('medico')
  const id = String(f.get('paciente_id'))
  const medicamento = texto(f, 'medicamento')
  if (!medicamento) err(`/pacientes/${id}`, 'Indica el medicamento.')
  const supabase = await createClient()
  const { error } = await supabase.from('tratamientos').insert({
    paciente_id: id,
    medicamento,
    dosis: texto(f, 'dosis'),
    inicio: texto(f, 'inicio') ?? undefined,
    nota: texto(f, 'nota'),
  })
  if (error) err(`/pacientes/${id}`, 'No se pudo guardar: ' + error.message)
  revalidatePath(`/pacientes/${id}`)
  redirect(`/pacientes/${id}?tab=tratamiento&ok=tratamiento`)
}

export async function terminarTratamiento(f: FormData) {
  await exigirRol('medico')
  const id = String(f.get('paciente_id'))
  const supabase = await createClient()
  const { error } = await supabase
    .from('tratamientos')
    .update({ fin: texto(f, 'fin') ?? new Date().toISOString().slice(0, 10) })
    .eq('id', String(f.get('tratamiento_id')))
  if (error) err(`/pacientes/${id}`, 'No se pudo guardar: ' + error.message)
  revalidatePath(`/pacientes/${id}`)
  redirect(`/pacientes/${id}?tab=tratamiento&ok=tratamiento`)
}
