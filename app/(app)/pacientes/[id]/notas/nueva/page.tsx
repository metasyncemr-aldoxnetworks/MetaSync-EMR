import type { Metadata } from 'next'
import CabeceraForm from '@/components/CabeceraForm'
import { exigirRol } from '@/lib/auth'
import { pacienteParaForm } from '@/lib/paginas'
import { createClient } from '@/lib/supabase/server'
import { guardarNota } from '../../../actions'

export const metadata: Metadata = { title: 'Nueva nota' }

export default async function NuevaNota({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  const perfil = await exigirRol('medico')
  const { id } = await params
  const { error } = await searchParams
  const { nombre } = await pacienteParaForm(id)
  const supabase = await createClient()
  const [{ data: sedes }, { count }] = await Promise.all([
    supabase.from('sedes').select('id, nombre').order('id'),
    supabase.from('notas_clinicas').select('id', { count: 'exact', head: true }).eq('paciente_id', id),
  ])

  return (
    <>
      <CabeceraForm titulo="Nueva nota clínica" paciente={nombre} id={id} error={error} />
      <form className="tarjeta" action={guardarNota}>
        <input type="hidden" name="paciente_id" value={id} />
        <fieldset>
          <div className="campos">
            <label>
              Tipo de nota
              <select name="tipo" defaultValue={count ? 'evolucion' : 'primera_vez'}>
                <option value="primera_vez">Primera vez</option>
                <option value="evolucion">Evolución</option>
              </select>
            </label>
            <label>
              Sede
              <select name="sede_id" defaultValue={perfil.sede_id ?? ''}>
                <option value="">—</option>
                {(sedes ?? []).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nombre}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </fieldset>
        <fieldset className="pila" style={{ gap: 14 }}>
          <label>
            Motivo de consulta
            <input name="motivo" />
          </label>
          <label>
            Subjetivo
            <textarea name="subjetivo" placeholder="Padecimiento actual, síntomas, apego, hipoglucemias…" />
          </label>
          <label>
            Objetivo
            <textarea name="objetivo" placeholder="Exploración física. Las mediciones de la preconsulta ya están en el tablero." />
          </label>
          <label>
            Análisis
            <textarea name="analisis" />
          </label>
          <label>
            Plan
            <textarea name="plan" placeholder="Ajustes de tratamiento, estudios, próxima cita…" />
          </label>
          <label>
            Diagnósticos
            <input name="diagnosticos" placeholder="Por ejemplo: E11.9 Diabetes mellitus tipo 2 sin complicaciones" />
          </label>
        </fieldset>
        <div className="acciones">
          <button className="boton" type="submit" name="accion" value="firmar">
            Guardar y firmar
          </button>
          <button className="boton secundario" type="submit" name="accion" value="borrador">
            Guardar borrador
          </button>
        </div>
        <p className="ayuda" style={{ marginTop: 10 }}>
          Una nota firmada ya no puede modificarse. Para corregirla, agrega una nota nueva.
        </p>
      </form>
    </>
  )
}
