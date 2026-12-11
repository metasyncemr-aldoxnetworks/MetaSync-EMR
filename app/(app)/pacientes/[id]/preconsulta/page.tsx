import type { Metadata } from 'next'
import CabeceraForm from '@/components/CabeceraForm'
import { exigirRol } from '@/lib/auth'
import { ahoraLocal } from '@/lib/fechas'
import { pacienteParaForm } from '@/lib/paginas'
import { guardarPreconsulta } from '../../actions'

export const metadata: Metadata = { title: 'Preconsulta' }

const GRUPOS: { titulo: string; campos: { k: string; t: string; u: string; paso?: string }[] }[] = [
  {
    titulo: 'Somatometría',
    campos: [
      { k: 'peso', t: 'Peso', u: 'kg', paso: '0.1' },
      { k: 'talla', t: 'Talla', u: 'cm', paso: '0.5' },
      { k: 'cintura', t: 'Cintura', u: 'cm', paso: '0.5' },
      { k: 'cadera', t: 'Cadera', u: 'cm', paso: '0.5' },
    ],
  },
  {
    titulo: 'Composición corporal (bioimpedancia)',
    campos: [
      { k: 'grasa_pct', t: 'Grasa corporal', u: '%', paso: '0.1' },
      { k: 'musculo_kg', t: 'Masa muscular', u: 'kg', paso: '0.1' },
      { k: 'grasa_visceral', t: 'Grasa visceral', u: 'nivel', paso: '1' },
    ],
  },
  {
    titulo: 'Signos vitales',
    campos: [
      { k: 'ta_sistolica', t: 'TA sistólica', u: 'mmHg', paso: '1' },
      { k: 'ta_diastolica', t: 'TA diastólica', u: 'mmHg', paso: '1' },
      { k: 'fc', t: 'Frecuencia cardiaca', u: 'lpm', paso: '1' },
      { k: 'glucosa_capilar', t: 'Glucosa capilar', u: 'mg/dl', paso: '1' },
    ],
  },
]

export default async function Preconsulta({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  const perfil = await exigirRol('medico', 'enfermera')
  const { id } = await params
  const { error } = await searchParams
  const { nombre } = await pacienteParaForm(id)

  return (
    <>
      <CabeceraForm titulo="Preconsulta" paciente={nombre} id={id} error={error} sub="Deja vacío lo que no se midió" />
      <form className="tarjeta" action={guardarPreconsulta}>
        <input type="hidden" name="paciente_id" value={id} />
        <fieldset>
          <div className="campos">
            <label>
              Fecha y hora
              <input name="fecha" type="datetime-local" required defaultValue={ahoraLocal(perfil.zona_horaria)} />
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
                  <input name={c.k} type="number" inputMode="decimal" step={c.paso ?? 'any'} min="0" />
                </label>
              ))}
            </div>
          </fieldset>
        ))}
        <fieldset>
          <label>
            Nota
            <input name="nota" placeholder="Por ejemplo: medido sin zapatos, en ayuno" />
          </label>
        </fieldset>
        <button className="boton" type="submit">
          Guardar preconsulta
        </button>
      </form>
    </>
  )
}
