import Link from 'next/link'

export default function CabeceraForm({ titulo, paciente, id, error, sub }: { titulo: string; paciente: string; id: string; error?: string; sub?: string }) {
  return (
    <>
      <div className="encabezado">
        <div>
          <h1>{titulo}</h1>
          <p className="sub">
            {paciente}
            {sub && ` · ${sub}`}
          </p>
        </div>
        <Link className="boton secundario" href={`/pacientes/${id}`}>
          Volver al expediente
        </Link>
      </div>
      {error && <div className="aviso error">{error}</div>}
    </>
  )
}
