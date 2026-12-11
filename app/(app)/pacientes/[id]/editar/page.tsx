import type { Metadata } from 'next'
import CabeceraForm from '@/components/CabeceraForm'
import CamposPaciente from '@/components/CamposPaciente'
import { exigirRol } from '@/lib/auth'
import { pacienteParaForm } from '@/lib/paginas'
import { createClient } from '@/lib/supabase/server'
import { editarPaciente } from '../../actions'

export const metadata: Metadata = { title: 'Editar paciente' }

export default async function Editar({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  await exigirRol('administrador', 'medico', 'secretaria')
  const { id } = await params
  const { error } = await searchParams
  const { paciente, nombre } = await pacienteParaForm(id)
  const supabase = await createClient()
  const { data: sedes } = await supabase.from('sedes').select('id, nombre').order('id')

  return (
    <>
      <CabeceraForm titulo="Editar datos generales" paciente={nombre} id={id} error={error} />
      <form className="tarjeta" action={editarPaciente}>
        <input type="hidden" name="id" value={id} />
        <CamposPaciente sedes={sedes ?? []} paciente={paciente} />
        <button className="boton" type="submit">
          Guardar cambios
        </button>
      </form>
    </>
  )
}
