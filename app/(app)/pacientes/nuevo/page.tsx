import type { Metadata } from 'next'
import Link from 'next/link'
import { exigirRol } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { crearPaciente } from '../actions'
import CamposPaciente from '@/components/CamposPaciente'

export const metadata: Metadata = { title: 'Nuevo paciente' }

export default async function NuevoPaciente({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const perfil = await exigirRol('administrador', 'medico', 'secretaria')
  const { error } = await searchParams
  const supabase = await createClient()
  const { data: sedes } = await supabase.from('sedes').select('id, nombre').eq('activa', true).order('id')

  return (
    <>
      <div className="encabezado">
        <div>
          <h1>Nuevo paciente</h1>
          <p className="sub">El folio se asigna automáticamente al guardar.</p>
        </div>
        <Link className="boton secundario" href="/pacientes">
          Cancelar
        </Link>
      </div>
      {error && <div className="aviso error">{error}</div>}
      <form className="tarjeta" action={crearPaciente}>
        <CamposPaciente sedes={sedes ?? []} paciente={{ sede_id: perfil.sede_id }} />
        <button className="boton" type="submit">
          Guardar paciente
        </button>
      </form>
    </>
  )
}
