import { useEffect, useMemo, useState } from 'react'
import { Plus, Pencil, Trash2, X, Check, RefreshCw } from 'lucide-react'

const inicial = { nombre: '', importe: '', moneda: 'USD', periodicidad: 'Mensual', categoria: 'Streaming', titular: '', proximoCobro: '', notas: '' }
const ars = n => Number(n || 0).toLocaleString('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 2 })
const usd = n => Number(n || 0).toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 })

export default function Suscripciones({ personas = [] }) {
  const [items, setItems] = useState([])
  const [form, setForm] = useState(inicial)
  const [abierto, setAbierto] = useState(false)
  const [editando, setEditando] = useState(null)
  const [cotizacion, setCotizacion] = useState(null)
  const [error, setError] = useState('')

  async function cargarCotizacion() {
    setError('')
    try {
      const r = await fetch('https://monedapi.ar/api/v2/usd/tarjeta')
      if (!r.ok) throw new Error('Cotización no disponible')
      const d = await r.json()
      if (typeof d.sell !== 'number' || d.sell <= 0) throw new Error('Cotización no publicada')
      setCotizacion(d)
    } catch { setError('No se pudo consultar el dólar tarjeta. Los importes en pesos se pueden estimar manualmente desde Gastos.') }
  }
  useEffect(() => { cargarCotizacion() }, [])

  const resumen = useMemo(() => items.reduce((acc, item) => {
    const mensual = item.periodicidad === 'Anual' ? Number(item.importe) / 12 : item.periodicidad === 'Semanal' ? Number(item.importe) * 4.333 : Number(item.importe)
    if (item.moneda === 'USD') acc.usd += mensual
    else acc.ars += mensual
    return acc
  }, { usd: 0, ars: 0 }), [items])

  function guardar(e) {
    e.preventDefault()
    const dato = { ...form, nombre: form.nombre.trim(), importe: Number(form.importe) }
    if (editando) setItems(prev => prev.map(x => x.id === editando ? { ...dato, id: editando } : x))
    else setItems(prev => [...prev, { ...dato, id: Date.now() }])
    setForm(inicial); setEditando(null); setAbierto(false)
  }
  function editar(item) { setEditando(item.id); setForm({ ...inicial, ...item, importe: String(item.importe) }); setAbierto(true) }
  function eliminar(id) { if (window.confirm('¿Eliminar esta suscripción?')) setItems(prev => prev.filter(x => x.id !== id)) }

  return <main className="main-content">
    <header className="topbar"><div><h1>Suscripciones</h1><p>Controlá los servicios que se cobran de forma recurrente.</p></div></header>
    <section className="welcome"><div><h2>Servicios mensuales</h2><p>Netflix, Spotify, almacenamiento, aplicaciones y más.</p></div><button className="add-button" onClick={() => { setEditando(null); setForm({ ...inicial, titular: personas[0]?.nombre || '' }); setAbierto(true) }}><Plus size={17} /> Agregar suscripción</button></section>
    <section className="summary-grid">
      <div className="summary-card"><span>Total mensual en USD</span><h2>{usd(resumen.usd)}</h2><small>Equivalente mensual de cargos en dólares</small></div>
      <div className="summary-card"><span>Total mensual en ARS</span><h2>{ars(resumen.ars)}</h2><small>Servicios facturados en pesos</small></div>
      <div className="summary-card"><span>Referencia dólar tarjeta</span><h2>{cotizacion ? ars(cotizacion.sell) : 'No disponible'}</h2><small>{cotizacion ? `Actualizada ${new Date(cotizacion.lastScrapedAt || cotizacion.updatedAt).toLocaleString('es-AR')}` : 'No se usa para cargos ya facturados en ARS'}</small></div>
    </section>
    {error && <section className="panel"><p style={{ color: '#b45309' }}>{error}</p></section>}
    <section className="panel" style={{ marginBottom: 18, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
      <span>La cotización es orientativa; el banco puede aplicar impuestos y un tipo de cambio distinto.</span><button type="button" onClick={cargarCotizacion}><RefreshCw size={16} /> Actualizar cotización</button>
    </section>
    {abierto && <section className="panel">
      <div className="panel-header"><h3>{editando ? 'Editar suscripción' : 'Nueva suscripción'}</h3><button type="button" onClick={() => setAbierto(false)}><X size={19} /></button></div>
      <form onSubmit={guardar} className="card-form">
        <label>Servicio<input value={form.nombre} onChange={e => setForm({ ...form, nombre: e.target.value })} placeholder="Ej. Netflix" required /></label>
        <label>Importe<input type="number" min="0.01" step="0.01" value={form.importe} onChange={e => setForm({ ...form, importe: e.target.value })} required /></label>
        <label>Moneda facturada<select value={form.moneda} onChange={e => setForm({ ...form, moneda: e.target.value })}><option value="USD">USD</option><option value="ARS">ARS</option></select></label>
        <label>Periodicidad<select value={form.periodicidad} onChange={e => setForm({ ...form, periodicidad: e.target.value })}><option>Mensual</option><option>Anual</option><option>Semanal</option></select></label>
        <label>Categoría<select value={form.categoria} onChange={e => setForm({ ...form, categoria: e.target.value })}><option>Streaming</option><option>Software</option><option>Almacenamiento</option><option>Telefonía</option><option>Otro</option></select></label>
        <label>Titular<select value={form.titular} onChange={e => setForm({ ...form, titular: e.target.value })} required><option value="">Seleccionar persona</option>{personas.map(p => <option key={p.id} value={p.nombre}>{p.nombre} {p.apellido || ''}</option>)}</select></label>
        <label>Próximo cobro (opcional)<input type="date" value={form.proximoCobro} onChange={e => setForm({ ...form, proximoCobro: e.target.value })} /></label>
        <label>Notas<input value={form.notas} onChange={e => setForm({ ...form, notas: e.target.value })} /></label>
        <div style={{ gridColumn: '1 / -1', display: 'flex', gap: 10 }}><button className="add-button" type="submit"><Check size={17} /> Guardar suscripción</button><button type="button" onClick={() => setAbierto(false)}>Cancelar</button></div>
      </form>
    </section>}
    <section className="panel"><h3>Mis suscripciones</h3>
      {items.length === 0 ? <div className="empty-state" style={{ padding: 28 }}><h3>Todavía no cargaste suscripciones</h3><p>Agregá tus servicios recurrentes para tenerlos agrupados.</p></div> :
        <div style={{ display: 'grid', gap: 10 }}>{items.map(item => <article key={item.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', padding: 14, background: '#f8fafc', borderRadius: 10 }}>
          <div><strong>{item.nombre}</strong><div style={{ color: '#64748b', fontSize: 13 }}>{item.categoria} · {item.periodicidad} · {item.titular}{item.proximoCobro ? ` · Próximo cobro: ${item.proximoCobro.split('-').reverse().join('/')}` : ''}</div>{item.notas && <small>{item.notas}</small>}</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}><strong>{item.moneda === 'USD' ? usd(item.importe) : ars(item.importe)}</strong><button type="button" aria-label="Editar" onClick={() => editar(item)}><Pencil size={16} /></button><button type="button" aria-label="Eliminar" onClick={() => eliminar(item.id)}><Trash2 size={16} /></button></div>
        </article>)}</div>}
    </section>
    <p style={{ fontSize: 12, color: '#7b8794', marginTop: 18 }}>Prototipo temporal: las suscripciones todavía no generan gastos automáticamente ni se guardan de forma permanente.</p>
  </main>
}
