import type { Metadata } from 'next'
import CabeceraForm from '@/components/CabeceraForm'
import { exigirRol } from '@/lib/auth'
import { metaEfectiva, textoMeta, type Indicador, type Meta } from '@/lib/clinica'
import { pacienteParaForm } from '@/lib/paginas'
import { createClient } from '@/lib/supabase/server'
import { guardarMeta } from '../../actions'

export const metadata: Metadata = { title: 'Metas' }

const CON_META = ['hba1c', 'glucosa_ayuno', 'glucosa_pp', 'peso', 'cintura', 'ta_sistolica', 'ta_diastolica', 'ldl', 'hdl', 'trigliceridos', 'colesterol_total', 'uacr', 'tsh', 'grasa_pct']

export default async function Metas({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; ok?: string }> }) {
  await exigirRol('medico')
  const { id } = await params
  const { error, ok } = await searchParams
  const { nombre } = await pacienteParaForm(id)
  const supabase = await createClient()
  const [{ data: ind }, { data: metas }] = await Promise.all([
    supabase.from('indicadores').select('*').in('codigo', CON_META).order('orden'),
    supabase.from('metas_paciente').select('indicador, meta_min, meta_max, motivo').eq('paciente_id', id),
  ])

  return (
    <>
      <CabeceraForm titulo="Metas del paciente" paciente={nombre} id={id} error={error} sub="Sustituyen la meta general solo para este paciente" />
      {ok && <div className="aviso exito">Meta guardada.</div>}
      <div className="tarjeta tabla-caja">
        <table>
          <thead>
            <tr>
              <th>Indicador</th>
              <th>Meta general</th>
              <th>Meta del paciente</th>
              <th>Mínimo</th>
              <th>Máximo</th>
              <th>Motivo</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {((ind ?? []) as Indicador[]).map((i) => {
              const m = metaEfectiva(i, (metas ?? []) as Meta[])
              const formId = `meta-${i.codigo}`
              return (
                <tr key={i.codigo}>
                  <td>
                    {i.nombre} <span className="ayuda">({i.unidad})</span>
                    <form id={formId} action={guardarMeta}>
                      <input type="hidden" name="paciente_id" value={id} />
                      <input type="hidden" name="indicador" value={i.codigo} />
                    </form>
                  </td>
                  <td>{i.meta_texto ?? '—'}</td>
                  <td>{m.propia ? <span className="etiqueta neutra">{textoMeta(m.min, m.max, i.decimales) ?? 'Sin meta'}</span> : '—'}</td>
                  <td>
                    <input form={formId} name="meta_min" type="number" step="any" defaultValue={m.propia ? (m.min ?? '') : ''} aria-label={`Mínimo de ${i.nombre}`} style={{ width: 100 }} />
                  </td>
                  <td>
                    <input form={formId} name="meta_max" type="number" step="any" defaultValue={m.propia ? (m.max ?? '') : ''} aria-label={`Máximo de ${i.nombre}`} style={{ width: 100 }} />
                  </td>
                  <td>
                    <input form={formId} name="motivo" defaultValue={m.motivo ?? ''} placeholder="Adulto mayor, riesgo de hipoglucemia…" aria-label={`Motivo de la meta de ${i.nombre}`} />
                  </td>
                  <td>
                    <button form={formId} className="boton secundario chico" type="submit">
                      Guardar
                    </button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </>
  )
}
