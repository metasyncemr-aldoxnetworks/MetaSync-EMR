import type { Metadata } from 'next'
import Link from 'next/link'
import { obtenerPerfil } from '@/lib/auth'
import { edadEn } from '@/lib/fechas'
import { nombreCompleto } from '@/lib/pacientes'
import { createClient } from '@/lib/supabase/server'

export const metadata: Metadata = { title: 'Pacientes' }

export default async function Pacientes({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const perfil = await obtenerPerfil()
  const { q = '' } = await searchParams
  const supabase = await createClient()

  let consulta = supabase
    .from('pacientes')
    .select('id, folio, nombre, apellido_paterno, apellido_materno, fecha_nacimiento, sexo, telefono, sedes(nombre)')
    .eq('archivado', false)
    .order('creado_en', { ascending: false })
    .limit(50)

  const texto = q.trim()
  if (/^\d+$/.test(texto)) {
    consulta = consulta.eq('folio', Number(texto))
  } else if (texto) {
    // Solo letras y espacios, para que la búsqueda no altere el filtro
    const limpio = texto.replace(/[^\p{L}\s]/gu, '').trim()
    for (const palabra of limpio.split(/\s+/).filter(Boolean)) {
      consulta = consulta.or(`nombre.ilike.%${palabra}%,apellido_paterno.ilike.%${palabra}%,apellido_materno.ilike.%${palabra}%`)
    }
  }
  const { data: pacientes } = await consulta
  const puedeCrear = perfil.rol === 'medico' || perfil.rol === 'secretaria'

  return (
    <>
      <div className="encabezado">
        <div>
          <h1>Pacientes</h1>
          <p className="sub">{texto ? `Resultados para «${texto}»` : 'Los 50 más recientes'}</p>
        </div>
        <div className="acciones">
          <form action="/pacientes" className="acciones" role="search">
            <input name="q" defaultValue={q} placeholder="Nombre o folio" aria-label="Buscar paciente" />
            <button className="boton secundario" type="submit">
              Buscar
            </button>
          </form>
          {puedeCrear && (
            <Link className="boton" href="/pacientes/nuevo">
              Nuevo paciente
            </Link>
          )}
        </div>
      </div>

      <div className="tarjeta tabla-caja">
        {!pacientes?.length ? (
          <p className="vacio">No se encontraron pacientes.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Folio</th>
                <th>Nombre</th>
                <th>Edad</th>
                <th>Sexo</th>
                <th>Teléfono</th>
                <th>Sede</th>
              </tr>
            </thead>
            <tbody>
              {pacientes.map((p) => (
                <tr key={p.id}>
                  <td>{p.folio}</td>
                  <td>
                    <Link href={`/pacientes/${p.id}`}>{nombreCompleto(p)}</Link>
                  </td>
                  <td>{edadEn(p.fecha_nacimiento) ?? '—'}</td>
                  <td>{p.sexo ?? '—'}</td>
                  <td>{p.telefono ?? '—'}</td>
                  <td>{(p.sedes as unknown as { nombre: string } | null)?.nombre ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  )
}
