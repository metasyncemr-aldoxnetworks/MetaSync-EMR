# MetaSync EMR

Sistema electrónico de registro médico y gestión administrativa para la consulta de Endocrinología, Diabetes y Control de Peso del Dr. Fausto Bustamante (Tepic y Puerto Vallarta).

**Versión 0.1 — base del sistema.** Next.js 16 + Supabase (PostgreSQL, Auth, Storage) + Vercel.

## Qué incluye esta versión

| Módulo | Qué hace | Quién lo usa |
| --- | --- | --- |
| Acceso | Inicio de sesión con correo y contraseña. Quien no tiene rol asignado no entra. | Todos |
| Personal | Alta de cuentas con contraseña inicial, rol, sede y cédula; restablecer contraseñas; desactivar cuentas. Cada persona cambia su contraseña al entrar por primera vez. | Administrador |
| Pacientes | Alta, búsqueda por nombre o folio y edición de datos generales. | Médico, secretaria |
| Agenda | Citas por sede y día, en la hora local de cada sede; evita empalmes; estados de la cita. | Médico, secretaria (la enfermera cambia estados) |
| Preconsulta | Peso, talla, cintura, cadera, bioimpedancia, TA, FC y glucosa capilar. | Médico, enfermera |
| Laboratorio | HbA1c, glucosas, insulina, lípidos, creatinina, albuminuria, ALT/AST, plaquetas, TSH, T4L. | Médico, enfermera |
| Tablero metabólico | Tarjetas con último valor, cambio y estado frente a la meta; gráficas con banda de meta y cambios de tratamiento; recordatorios de estudios vencidos. | Médico, enfermera |
| Cálculos automáticos | IMC, TFGe (CKD-EPI 2021), categoría y riesgo KDIGO, FIB-4, HOMA-IR, % de peso perdido. | — |
| Metas por paciente | El médico ajusta la meta de cada indicador para un paciente, con motivo. | Médico |
| Notas clínicas | Primera vez y evolución en formato SOAP. Una nota firmada ya no se puede modificar. | Médico |
| Tratamiento | Medicamentos con inicio y suspensión; se marcan en las gráficas. | Médico (la enfermera los ve) |

## Seguridad

- **Reglas por rol en la base de datos (RLS):** aunque alguien manipule la app, la base solo entrega lo que su rol permite. La secretaria no ve información clínica.
- **Nada se borra:** no existen permisos de borrado en tablas clínicas.
- **Bitácora:** cada alta y cambio queda registrado con usuario, fecha, valor anterior y valor nuevo.
- **Notas firmadas inmutables** (NOM-004).
- **El rol nunca lo elige el usuario:** lo asigna el administrador.
- **Cuentas creadas en el servidor:** el alta de personal pasa por una función de Supabase que verifica que quien la pide sea administrador; la llave de servicio nunca sale de Supabase.
- Las pruebas de seguridad están en `supabase/pruebas/` (12 casos: qué puede y qué no puede hacer cada rol).

## Instalación (una sola vez)

### 1. Supabase

1. Crea un proyecto en [supabase.com](https://supabase.com). Región sugerida: **East US (North Virginia)** o la más cercana disponible.
2. Abre **SQL Editor** y ejecuta, en orden, los archivos de `supabase/migrations/` (0001 a 0004). Despliega la función `supabase/functions/gestionar-usuario`.
3. En **Authentication › Providers › Email**, desactiva *Allow new users to sign up*. Así solo entra el personal que tú invites.
4. En **Authentication › Users › Invite user**, invita al Dr. Fausto con su correo. Cuando acepte y defina su contraseña, ejecuta en SQL Editor:

   ```sql
   update public.perfiles
   set rol = 'medico', activo = true, nombre = 'Dr. Jorge Fausto Bustamante Martínez'
   where email = 'CORREO-DEL-DOCTOR';
   ```

5. Para el resto del personal: invítalos igual y el Dr. les asigna rol en la sección **Personal** del sistema.

### 2. GitHub y Vercel

1. Sube esta carpeta a un repositorio privado de GitHub (sin `node_modules` ni `.next`).
2. En [vercel.com](https://vercel.com), **Add New › Project** e importa el repositorio.
3. En **Environment Variables** agrega (los valores están en Supabase › Project Settings › API):
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` (la llave pública *anon* o *publishable*)
4. **Deploy.** Cada cambio que guardes en GitHub se publica solo.
5. En Supabase › Authentication › URL Configuration, pon la dirección de Vercel en **Site URL** para que funcionen las invitaciones.

## Estructura

```
app/
  login/                 Inicio de sesión
  pendiente/             Cuenta sin rol asignado
  (app)/                 Todo lo que requiere sesión
    page.tsx             Inicio: citas de hoy y buscador
    agenda/              Agenda por sede
    pacientes/           Lista, alta y expediente
      [id]/              Expediente con pestañas (tablero, notas, tratamiento, mediciones, datos)
        preconsulta/  laboratorio/  notas/nueva/  metas/  editar/
    usuarios/            Personal (solo médico)
components/              Tablero, gráfica de tendencia, menú, formularios
lib/
  clinica.ts             Calculadoras y reglas del tablero
  fechas.ts              Zonas horarias por sede (Tepic: Pacífico; Vallarta: Centro)
  auth.ts                Sesión y roles
supabase/
  migrations/            Esquema de la base de datos
  pruebas/               Pruebas de seguridad
proxy.ts                 Renueva la sesión y protege todas las páginas
```

## Siguientes fases

1. Migración del historial de ARMED (Tepic y Puerto Vallarta).
2. Archivos del expediente: fotos de progreso, estudios y videos (la tabla y el almacenamiento ya existen).
3. App del paciente: citas con anticipo, recordatorios, registros en casa y notas de evolución.
4. Receta digital con firma electrónica y factura CFDI.
5. Lectura automática de PDF de laboratorio y reportes de sensores de glucosa.

Las calculadoras apoyan la decisión clínica; las decisiones son del médico tratante.
