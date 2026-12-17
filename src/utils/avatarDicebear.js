const claveSemilla = uid => `gastosEnOrden_avatar_seed_v1_${uid || 'local'}`
const claveEstilo = uid => `gastosEnOrden_avatar_style_v1_${uid || 'local'}`
const estiloPredeterminado = 'lorelei'

export const estilosAvatares = [
  { id: 'lorelei', nombre: 'Trazos' },
  { id: 'notionists', nombre: 'Minimalista' },
  { id: 'pixel-art', nombre: 'Pixel' },
  { id: 'bottts', nombre: 'Robot' },
  { id: 'adventurer', nombre: 'Aventurero' },
  { id: 'avataaars', nombre: 'Cartoon' },
  { id: 'big-smile', nombre: 'Sonrisa' },
  { id: 'thumbs', nombre: 'Pulgares' }
]

const uidDe = usuario => usuario?.uid || 'local'
const nuevaSemilla = () => globalThis.crypto?.randomUUID?.() || `perfil-${Date.now()}-${Math.random().toString(36).slice(2)}`

export function estiloAvatarActual(usuario) {
  try {
    const guardado = localStorage.getItem(claveEstilo(uidDe(usuario)))
    return estilosAvatares.some(estilo => estilo.id === guardado) ? guardado : estiloPredeterminado
  } catch {
    return estiloPredeterminado
  }
}

function avisarCambio(usuario) {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new CustomEvent('gastos-en-orden:avatar-cambiado', { detail: { uid: uidDe(usuario) } }))
}

export function guardarEstiloAvatar(usuario, estilo) {
  if (!estilosAvatares.some(item => item.id === estilo)) return
  try { localStorage.setItem(claveEstilo(uidDe(usuario)), estilo) }
  catch { /* La selección se mantiene en pantalla aunque el navegador bloquee el guardado. */ }
  avisarCambio(usuario)
}

export function regenerarAvatar(usuario) {
  try { localStorage.setItem(claveSemilla(uidDe(usuario)), nuevaSemilla()) }
  catch { /* Si no se puede guardar, se conserva el avatar disponible. */ }
  avisarCambio(usuario)
}

export function avatarDicebear(usuario, estilo = estiloAvatarActual(usuario)) {
  let seed = 'gastos-en-orden-perfil'
  try {
    const clave = claveSemilla(uidDe(usuario))
    seed = localStorage.getItem(clave) || ''
    if (!seed) {
      seed = nuevaSemilla()
      localStorage.setItem(clave, seed)
    }
  } catch {
    // Si el navegador no permite guardar la semilla, mostramos un avatar fijo.
  }
  const estiloValido = estilosAvatares.some(item => item.id === estilo) ? estilo : estiloPredeterminado
  return `https://api.dicebear.com/11.x/${estiloValido}/svg?seed=${encodeURIComponent(seed)}&backgroundColor=edf5f0`
}
