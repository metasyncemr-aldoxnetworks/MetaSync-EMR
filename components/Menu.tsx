'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

type Item = { href: string; texto: string }

export default function Menu({ items }: { items: Item[] }) {
  const ruta = usePathname()
  return (
    <nav className="menu" aria-label="Principal">
      {items.map((i) => {
        const activo = i.href === '/' ? ruta === '/' : ruta.startsWith(i.href)
        return (
          <Link key={i.href} href={i.href} className={activo ? 'activo' : undefined} aria-current={activo ? 'page' : undefined}>
            {i.texto}
          </Link>
        )
      })}
    </nav>
  )
}
