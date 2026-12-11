type Sede = { id: number; nombre: string }
type Datos = Partial<{
  nombre: string
  apellido_paterno: string
  apellido_materno: string | null
  fecha_nacimiento: string | null
  sexo: string | null
  curp: string | null
  telefono: string | null
  email: string | null
  sede_id: number | null
  notas_administrativas: string | null
}>

export default function CamposPaciente({ sedes, paciente = {} }: { sedes: Sede[]; paciente?: Datos }) {
  return (
    <>
      <fieldset>
        <legend>Identificación</legend>
        <div className="campos">
          <label>
            Nombre(s)
            <input name="nombre" required defaultValue={paciente.nombre ?? ''} />
          </label>
          <label>
            Apellido paterno
            <input name="apellido_paterno" required defaultValue={paciente.apellido_paterno ?? ''} />
          </label>
          <label>
            Apellido materno
            <input name="apellido_materno" defaultValue={paciente.apellido_materno ?? ''} />
          </label>
          <label>
            Fecha de nacimiento
            <input name="fecha_nacimiento" type="date" required defaultValue={paciente.fecha_nacimiento ?? ''} />
          </label>
          <label>
            Sexo
            <select name="sexo" required defaultValue={paciente.sexo ?? ''}>
              <option value="" disabled>
                Selecciona
              </option>
              <option value="F">Femenino</option>
              <option value="M">Masculino</option>
            </select>
            <span className="ayuda">Necesario para calcular la TFGe.</span>
          </label>
          <label>
            CURP
            <input name="curp" maxLength={18} defaultValue={paciente.curp ?? ''} style={{ textTransform: 'uppercase' }} />
          </label>
        </div>
      </fieldset>
      <fieldset>
        <legend>Contacto</legend>
        <div className="campos">
          <label>
            Celular
            <input name="telefono" type="tel" defaultValue={paciente.telefono ?? ''} />
          </label>
          <label>
            Correo
            <input name="email" type="email" defaultValue={paciente.email ?? ''} />
          </label>
          <label>
            Sede
            <select name="sede_id" defaultValue={paciente.sede_id ?? ''}>
              <option value="">Sin sede</option>
              {sedes.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nombre}
                </option>
              ))}
            </select>
          </label>
        </div>
      </fieldset>
      <fieldset>
        <label>
          Notas administrativas
          <textarea name="notas_administrativas" defaultValue={paciente.notas_administrativas ?? ''} />
          <span className="ayuda">Visibles para todo el personal. No escribas aquí información clínica.</span>
        </label>
      </fieldset>
    </>
  )
}
