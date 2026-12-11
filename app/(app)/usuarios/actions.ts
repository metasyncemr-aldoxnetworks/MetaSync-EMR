'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { exigirRol } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'

export async function actualizarPerfil(formData: FormData) {
  const yo = await exigirRol('medico')
  const id = String(formData.get('id'))
  const supabase = await createClient()

  const cambios: Record<string, unknown> = {
    nombre: String(formData.get('nombre') ?? '').trim(),
    cedula: String(formData.get('cedula') ?? '').trim() || null,
    sede_id: formData.get('sede_id') ? Number(formData.get('sede_id')) : null,
  }
  // El médico no puede quitarse su propio rol ni desactivarse (evita quedar fuera del sistema).
  if (id !== yo.id) {
    cambios.rol = formData.get('rol') || null
    cambios.activo = formData.get('activo') === 'on' && !!formData.get('rol')
  }

  const { error } = await supabase.from('perfiles').update(cambios).eq('id', id)
  if (error) redirect('/usuarios?error=' + encodeURIComponent('No se pudo guardar: ' + error.message))
  revalidatePath('/usuarios')
  redirect('/usuarios?ok=1')
}
