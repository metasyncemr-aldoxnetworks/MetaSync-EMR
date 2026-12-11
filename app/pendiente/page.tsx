import { cerrarSesion } from '../login/actions'

export default function Pendiente() {
  return (
    <main className="login">
      <div className="tarjeta">
        <img src="/logo.png" alt="MetaSync EMR" width={240} height={48} />
        <h1>Tu cuenta está pendiente</h1>
        <p>El médico debe asignarte un rol (secretaria o enfermera) antes de que puedas entrar al sistema.</p>
        <form action={cerrarSesion}>
          <button className="boton secundario" type="submit">
            Cerrar sesión
          </button>
        </form>
      </div>
    </main>
  )
}
