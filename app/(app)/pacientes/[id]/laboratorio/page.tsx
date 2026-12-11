import type { Metadata } from 'next'
import CabeceraForm from '@/components/CabeceraForm'
import { exigirRol } from '@/lib/auth'
import { hoyLocal } from '@/lib/fechas'
import { pacienteParaForm } from '@/lib/paginas'
import { guardarLaboratorio } from '../../actions'

export const metadata: Metadata = { title: 'Laboratorio' }

const GRUPOS: { titulo: string; campos: { k: string; t: string; u: string }[] }[] = [
  {
    titulo: 'Glucemia',
    campos: [
      { k: 'hba1c', t: 'HbA1c', u: '%' },
      { k: 'glucosa_ayuno', t: 'Glucosa en ayuno', u: 'mg/dl' },
      { k: 'glucosa_pp', t: 'Glucosa posprandial', u: 'mg/dl' },
      { k: 'insulina', t: 'Insulina en ayuno', u: 'µU/ml' },
    ],
  },
  {
    titulo: 'Perfil de lípidos',
    campos: [
      { k: 'colesterol_total', t: 'Colesterol total', u: 'mg/dl' },
      { k: 'ldl', t: 'LDL', u: 'mg/dl' },
      { k: 'hdl', t: 'HDL', u: 'mg/dl' },
      { k: 'trigliceridos', t: 'Triglicéridos', u: 'mg/dl' },
    ],
  },
  {
    titulo: 'Función renal',
    campos: [
      { k: 'creatinina', t: 'Creatinina', u: 'mg/dl' },
      { k: 'uacr', t: 'Albúmina/creatinina en orina', u: 'mg/g' },
    ],
  },
  {
    titulo: 'Función hepática (para FIB-4)',
    campos: [
      { k: 'alt', t: 'ALT', u: 'U/l' },
      { k: 'ast', t: 'AST', u: 'U/l' },
      { k: 'plaquetas', t: 'Plaquetas', u: '10³/µl' },
    ],
  },
  {
    titulo: 'Tiroides',
    campos: [
      { k: 'tsh', t: 'TSH', u: 'µUI/ml' },
      { k: 't4_libre', t: 'T4 libre', u: 'ng/dl' },
    ],
  },
]

export default async function Laboratorio({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  const perfil = await exigirRol('medico', 'enfermera')
  const { id } = await params
  const { error } = await searchParams
  const { nombre } = await pacienteParaForm(id)

  return (
    <>
      <CabeceraForm titulo="Resultados de laboratorio" paciente={nombre} id={id} error={error} sub="Captura solo lo que viene en el reporte" />
      <form className="tarjeta" action={guardarLaboratorio}>
        <input type="hidden" name="paciente_id" value={id} />
        <fieldset>
          <div className="campos">
            <label>
              Fecha de toma de muestra
              <input name="fecha" type="date" required defaultValue={hoyLocal(perfil.zona_horaria)} />
            </label>
            <label>
              Laboratorio
              <input name="nota" placeholder="Nombre del laboratorio" />
            </label>
          </div>
        </fieldset>
        {GRUPOS.map((g) => (
          <fieldset key={g.titulo}>
            <legend>{g.titulo}</legend>
            <div className="campos">
              {g.campos.map((c) => (
                <label key={c.k}>
                  {c.t} ({c.u})
                  <input name={c.k} type="number" inputMode="decimal" step="any" min="0" />
                </label>
              ))}
            </div>
          </fieldset>
        ))}
        <p className="ayuda" style={{ marginBottom: 16 }}>
          La TFGe, el FIB-4 y el HOMA-IR se calculan solos en el tablero.
        </p>
        <button className="boton" type="submit">
          Guardar resultados
        </button>
      </form>
    </>
  )
}
