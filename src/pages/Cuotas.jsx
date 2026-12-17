import { useMemo, useState } from 'react'
import { CreditCard, ChevronDown, ChevronUp } from 'lucide-react'

const ars = valor => Number(valor || 0).toLocaleString('es-AR', {
  style: 'currency', currency: 'ARS', minimumFractionDigits: 2, maximumFractionDigits: 2
})

const nombrePeriodo = periodo => {
  if (!periodo) return 'Período sin definir'
  const [anio, mes] = periodo.split('-').map(Number)
  return new Date(anio, mes - 1, 1).toLocaleDateString('es-AR', { month: 'long', year: 'numeric' })
}

function generarCuotas(gasto, estadosCuotas = {}) {
  const cantidad = Math.max(1, Number(gasto.cantidadCuotas) || 1)
  const totalCentavos = Math.round(Number(gasto.importe || 0) * 100)
  const base = Math.floor(totalCentavos / cantidad)
  const resto = totalCentavos - base * cantidad
  const primerPeriodo = gasto.primerPeriodo || gasto.fecha?.slice(0, 7)
  if (!primerPeriodo) return []
  const [anioInicial, mesInicial] = primerPeriodo.split('-').map(Number)

  return Array.from({ length: cantidad }, (_, indice) => {
    const fecha = new Date(anioInicial, mesInicial - 1 + indice, 1)
    const periodo = `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, '0')}`
    return {
      numero: indice + 1,
      periodo,
      importe: (base + (indice < resto ? 1 : 0)) / 100,
      pagada: Boolean(estadosCuotas[indice])
    }
  })
}

export default function Cuotas({ gastos = [], estadosCuotas = {}, onCambiarEstadoCuota }) {
  const [periodo, setPeriodo] = useState(new Date().toISOString().slice(0, 7))
  const [abiertas, setAbiertas] = useState({})

  // Cuotas is a read-only projection of purchases recorded once in Gastos.
  const compras = useMemo(() => gastos
    .filter(gasto => gasto.medioPago === 'Tarjeta de crédito' && gasto.esCuotas && Number(gasto.cantidadCuotas) > 1)
    .map(gasto => ({
      ...gasto,
      cuotas: generarCuotas(gasto, estadosCuotas[gasto.id] || {})
    })), [gastos, estadosCuotas])

  const cuotasPeriodo = compras.flatMap(compra =>
    compra.cuotas.filter(cuota => cuota.periodo === periodo).map(cuota => ({ ...cuota, compra }))
  )
  const compromisoPeriodo = cuotasPeriodo.reduce((suma, item) => suma + item.importe, 0)
  const pendientePeriodo = cuotasPeriodo.filter(item => !item.pagada).reduce((suma, item) => suma + item.importe, 0)
  const pendienteFuturo = compras.reduce((suma, compra) =>
    suma + compra.cuotas.filter(cuota => !cuota.pagada && cuota.periodo >= periodo).reduce((s, cuota) => s + cuota.importe, 0), 0)
  const totalCompras = compras.reduce((suma, compra) => suma + Number(compra.importe || 0), 0)

  return (
    <main className="main-content">
      <header className="topbar"><div><h1>Cuotas</h1><p>Visualizá los compromisos de tus compras financiadas.</p></div></header>

      <section className="welcome">
        <div><h2>Seguimiento de cuotas</h2><p>Las compras se registran una sola vez, desde Gastos.</p></div>
      </section>

      <section className="summary-grid">
        <div className="summary-card"><span>Compromiso del período</span><h2>{ars(compromisoPeriodo)}</h2><small>{cuotasPeriodo.length} cuota(s) previstas</small></div>
        <div className="summary-card"><span>Pendiente del período</span><h2>{ars(pendientePeriodo)}</h2><small>Cuotas aún no marcadas como pagadas</small></div>
        <div className="summary-card"><span>Compromisos futuros pendientes</span><h2>{ars(pendienteFuturo)}</h2><small>Desde el período seleccionado</small></div>
        <div className="summary-card"><span>Total de compras financiadas</span><h2>{ars(totalCompras)}</h2><small>{compras.length} compra(s) registradas en Gastos</small></div>
      </section>

      <section className="panel" style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap', marginBottom: 18 }}>
        <label>Período <input type="month" value={periodo} onChange={e => setPeriodo(e.target.value)} /></label>
      </section>

      <section className="panel">
        <h3>Cuotas del período · {nombrePeriodo(periodo)}</h3>
        {cuotasPeriodo.length === 0
          ? <div className="empty-state" style={{ padding: 28 }}><CreditCard size={32} /><h3>No hay cuotas para este período</h3><p>Las compras en cuotas que registres en Gastos aparecerán acá automáticamente.</p></div>
          : <div style={{ display: 'grid', gap: 9, marginTop: 14 }}>
            {cuotasPeriodo.map(item => <article key={`${item.compra.id}-${item.numero}`} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', padding: 13, background: '#f8fafc', borderRadius: 10 }}>
              <div><strong>{item.compra.concepto}</strong><div style={{ color: '#64748b', fontSize: 13 }}>{item.compra.tarjeta} {item.compra.ultimos4 ? `•••• ${item.compra.ultimos4}` : ''} · {item.compra.titular} · Cuota {item.numero}/{item.compra.cantidadCuotas}</div></div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}><strong>{ars(item.importe)}</strong><label style={{ display: 'flex', alignItems: 'center', gap: 7 }}><input type="checkbox" checked={item.pagada} onChange={e => onCambiarEstadoCuota?.(item.compra.id, item.numero - 1, e.target.checked)} /> Pagada</label></div>
            </article>)}
          </div>}
      </section>

      <section className="panel" style={{ marginTop: 18 }}>
        <h3>Compras financiadas registradas en Gastos</h3>
        {compras.length === 0
          ? <div className="empty-state" style={{ padding: 28 }}><p>Todavía no hay compras en cuotas. Registrá una desde el módulo Gastos.</p></div>
          : <div style={{ display: 'grid', gap: 12, marginTop: 14 }}>
            {compras.map(compra => {
              const abierta = Boolean(abiertas[compra.id])
              const pagado = compra.cuotas.filter(c => c.pagada).reduce((s, c) => s + c.importe, 0)
              const pendiente = compra.cuotas.reduce((s, c) => s + (c.pagada ? 0 : c.importe), 0)
              return <article key={compra.id} style={{ border: '1px solid #e5e7eb', borderRadius: 12, overflow: 'hidden' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', padding: 15, background: '#f8fafc' }}>
                  <div><strong>{compra.concepto}</strong><div style={{ color: '#64748b', fontSize: 13 }}>{compra.tarjeta} {compra.ultimos4 ? `•••• ${compra.ultimos4}` : ''} · {compra.cantidadCuotas} cuotas · Total {ars(compra.importe)}</div><small>Pagado: {ars(pagado)} · Pendiente: {ars(pendiente)}</small></div>
                  <button type="button" onClick={() => setAbiertas(actual => ({ ...actual, [compra.id]: !actual[compra.id] }))}>{abierta ? <ChevronUp size={18} /> : <ChevronDown size={18} />}</button>
                </div>
                {abierta && <div style={{ padding: 14, display: 'grid', gap: 7 }}>
                  {compra.cuotas.map(cuota => <div key={cuota.numero} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', padding: 8, borderBottom: '1px solid #eef2f7' }}>
                    <span>{cuota.numero}/{compra.cantidadCuotas} · {nombrePeriodo(cuota.periodo)}</span><strong>{ars(cuota.importe)}</strong><span>{cuota.pagada ? 'Pagada' : 'Pendiente'}</span>
                  </div>)}
                </div>}
              </article>
            })}
          </div>}
      </section>

      <p style={{ fontSize: 12, color: '#7b8794', marginTop: 18 }}>Las compras se cargan únicamente en Gastos. Este módulo solo proyecta las cuotas y permite marcarlas como seguimiento; no crea movimientos ni duplica consumos. Los datos siguen siendo temporales.</p>
    </main>
  )
}
