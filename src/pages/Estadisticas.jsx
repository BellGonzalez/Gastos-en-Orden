import { useMemo, useState } from 'react'
import {
  ChartNoAxesCombined, TrendingUp, TrendingDown, CreditCard, Store,
  CalendarDays, Search, Info
} from 'lucide-react'

const moneda = valor => Number(valor || 0).toLocaleString('es-AR', {
  style: 'currency', currency: 'ARS', maximumFractionDigits: 0
})
const porcentaje = valor => `${valor > 0 ? '+' : ''}${Number(valor || 0).toFixed(1).replace('.', ',')}%`
const mesActual = new Date().toISOString().slice(0, 7)

function importeARS(gasto) {
  if (gasto.monedaOriginal === 'USD') {
    return Number(gasto.importeFinalARS ?? gasto.equivalenteARS ?? 0)
  }
  return Number(gasto.importe || 0)
}
function nombreMes(periodo) {
  const [anio, mes] = periodo.split('-').map(Number)
  return new Date(anio, mes - 1, 1).toLocaleDateString('es-AR', { month: 'short', year: '2-digit' })
}
function normalizar(texto = '') {
  return String(texto).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
}
function comercio(gasto) {
  return gasto.grupo?.trim() || gasto.comercio?.trim() || gasto.concepto?.trim() || 'Sin identificar'
}
function tarjetaNombre(gasto) {
  return gasto.tarjeta || gasto.tarjetaNombre || (gasto.tarjetaId ? `Tarjeta ${gasto.tarjetaId}` : 'Tarjeta sin identificar')
}
function variacion(actual, anterior) {
  if (!anterior) return null
  return ((actual - anterior) / anterior) * 100
}
function barra(valor, maximo) {
  return `${maximo > 0 ? Math.max(2, (valor / maximo) * 100) : 0}%`
}

function Estadisticas({ gastos = [], ingresos = [], tarjetas = [] }) {
  const [periodo, setPeriodo] = useState('12')
  const [medioPago, setMedioPago] = useState('Todos')
  const [categoria, setCategoria] = useState('Todas')
  const [busqueda, setBusqueda] = useState('')
  const [inflacion, setInflacion] = useState({})
  const [mesInflacion, setMesInflacion] = useState(mesActual)
  const [tasaInflacion, setTasaInflacion] = useState('')

  const periodosDisponibles = useMemo(() => {
    const conjunto = new Set()
    gastos.forEach(g => { if (g.fecha) conjunto.add(g.fecha.slice(0, 7)) })
    return [...conjunto].sort()
  }, [gastos])

  const mediosPago = ['Tarjeta de crédito', 'Débito', 'Efectivo', 'Transferencia', 'Billetera virtual']

  // Las categorías disponibles dependen del medio de pago seleccionado.
  // Si se elige tarjeta de crédito, muestra solo las categorías usadas en compras con crédito.
  const categorias = useMemo(() => {
    const gastosFiltradosPorMedio = medioPago === 'Todos'
      ? gastos
      : gastos.filter(g => g.medioPago === medioPago)
    return [...new Set(gastosFiltradosPorMedio.map(g => g.categoria).filter(Boolean))].sort()
  }, [gastos, medioPago])

  const datos = useMemo(() => {
    const cantidadMeses = Number(periodo)
    const base = new Date()
    const meses = Array.from({ length: cantidadMeses }, (_, i) => {
      const fecha = new Date(base.getFullYear(), base.getMonth() - (cantidadMeses - 1 - i), 1)
      return `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, '0')}`
    })
    const gastosBase = gastos.filter(g =>
      g.fecha && (
        (medioPago === 'Todos' || g.medioPago === medioPago) &&
        (categoria === 'Todas' || g.categoria === categoria)
      )
    )
    const porMes = meses.map(mes => ({
      mes,
      total: gastosBase.filter(g => g.fecha.slice(0, 7) === mes).reduce((s, g) => s + importeARS(g), 0),
      cantidad: gastosBase.filter(g => g.fecha.slice(0, 7) === mes).length,
      ingresos: ingresos.filter(i => !i.recurrente && (i.fecha || '').slice(0, 7) === mes && (i.moneda || 'ARS') === 'ARS').reduce((s, i) => s + Number(i.importe || 0), 0)
    }))
    const actual = porMes.at(-1)?.total || 0
    const anterior = porMes.at(-2)?.total || 0
    const promedio = porMes.length ? porMes.reduce((s, m) => s + m.total, 0) / porMes.length : 0

    const porCategoria = new Map()
    gastosBase.forEach(g => {
      const key = g.categoria || 'Sin categoría'
      porCategoria.set(key, (porCategoria.get(key) || 0) + importeARS(g))
    })

    const porComercio = new Map()
    gastosBase.forEach(g => {
      const key = comercio(g)
      if (!porComercio.has(key)) porComercio.set(key, { nombre: key, total: 0, cantidad: 0, meses: new Map(), tarjeta: new Map() })
      const item = porComercio.get(key)
      const mes = g.fecha.slice(0, 7)
      item.total += importeARS(g)
      item.cantidad += 1
      item.meses.set(mes, (item.meses.get(mes) || 0) + importeARS(g))
      if (g.medioPago === 'Tarjeta de crédito') item.tarjeta.set(mes, (item.tarjeta.get(mes) || 0) + importeARS(g))
    })
    const comercios = [...porComercio.values()].map(item => {
      const lista = [...item.meses.entries()].sort((a, b) => a[0].localeCompare(b[0]))
      const ultimo = lista.at(-1)?.[1] || 0
      const previo = lista.at(-2)?.[1] || 0
      return { ...item, promedio: item.total / Math.max(1, item.meses.size), ultimo, previo, cambio: variacion(ultimo, previo) }
    }).sort((a, b) => b.total - a.total)

    const tarjetasMap = new Map()
    gastosBase.filter(g => g.medioPago === 'Tarjeta de crédito').forEach(g => {
      const key = tarjetaNombre(g)
      if (!tarjetasMap.has(key)) tarjetasMap.set(key, { nombre: key, total: 0, cantidad: 0, meses: new Map() })
      const item = tarjetasMap.get(key)
      const mes = g.fecha.slice(0, 7)
      item.total += importeARS(g)
      item.cantidad += 1
      item.meses.set(mes, (item.meses.get(mes) || 0) + importeARS(g))
    })
    const tarjetasDatos = [...tarjetasMap.values()].map(item => ({
      ...item,
      promedio: item.total / Math.max(1, item.meses.size),
      promedioPorMes: [...item.meses.values()].reduce((s, v) => s + v, 0) / Math.max(1, item.meses.size)
    })).sort((a, b) => b.total - a.total)

    return {
      meses: porMes, actual, anterior, promedio,
      cambio: variacion(actual, anterior),
      categorias: [...porCategoria.entries()].map(([nombre, total]) => ({ nombre, total })).sort((a, b) => b.total - a.total),
      comercios, tarjetas: tarjetasDatos,
      totalTarjeta: gastosBase.filter(g => g.medioPago === 'Tarjeta de crédito').reduce((s, g) => s + importeARS(g), 0)
    }
  }, [gastos, ingresos, medioPago, categoria, periodo])

  const maxMes = Math.max(1, ...datos.meses.map(m => m.total))
  const maxCategoria = Math.max(1, ...datos.categorias.map(c => c.total))
  const comerciosFiltrados = datos.comercios.filter(c => normalizar(c.nombre).includes(normalizar(busqueda)))
  const inflacionCargada = Object.keys(inflacion).length > 0

  function guardarInflacion(e) {
    e.preventDefault()
    const valor = Number(tasaInflacion)
    if (!Number.isFinite(valor) || valor < 0) return
    setInflacion(actual => ({ ...actual, [mesInflacion]: valor }))
    setTasaInflacion('')
  }

  const variacionReal = datos.cambio === null ? null : datos.cambio - (inflacion[mesActual] || 0)

  return (
    <main className="main-content">
      <header className="topbar">
        <div><h1>Estadísticas</h1><p>Entendé cómo evolucionan tus gastos, consumos y capacidad de ahorro.</p></div>
      </header>

      <section className="welcome">
        <div><h2>Tu comportamiento financiero</h2><p>Los análisis se calculan a partir de los movimientos registrados.</p></div>
        <label>Período de análisis <select value={periodo} onChange={e => setPeriodo(e.target.value)}><option value="3">Últimos 3 meses</option><option value="6">Últimos 6 meses</option><option value="12">Últimos 12 meses</option></select></label>
      </section>

      <section className="panel" style={{ display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap', marginBottom: 18 }}>
        <label>Medio de pago
          <select
            value={medioPago}
            onChange={e => {
              setMedioPago(e.target.value)
              setCategoria('Todas')
            }}
          >
            <option value="Todos">Todos los medios</option>
            {mediosPago.map(m => <option key={m} value={m}>{m}</option>)}
          </select>
        </label>

        <label>Categoría
          <select value={categoria} onChange={e => setCategoria(e.target.value)}>
            <option value="Todas">Todas las categorías</option>
            {categorias.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>

        <small style={{ color: '#64748b', flexBasis: '100%' }}>
          {medioPago === 'Tarjeta de crédito'
            ? 'Elegiste tarjeta de crédito: las categorías disponibles corresponden únicamente a compras realizadas con crédito.'
            : medioPago === 'Todos'
              ? 'Elegí un medio de pago para ver las categorías correspondientes, o dejá todos para analizar el conjunto.'
              : `Las categorías disponibles corresponden a gastos pagados con ${medioPago.toLowerCase()}.`}
          {' '}Los importes se agrupan por fecha de compra.
        </small>
      </section>

      <section className="summary-grid">
        <div className="summary-card"><span>Gastos del mes actual</span><h2>{moneda(datos.actual)}</h2><small>Según los filtros seleccionados</small></div>
        <div className="summary-card"><span>Variación frente al mes anterior</span><h2 style={{ color: datos.cambio > 0 ? '#b45309' : '#24634f' }}>{datos.cambio === null ? '—' : porcentaje(datos.cambio)}</h2><small>{datos.anterior ? `Anterior: ${moneda(datos.anterior)}` : 'Faltan datos del mes anterior'}</small></div>
        <div className="summary-card"><span>Promedio mensual</span><h2>{moneda(datos.promedio)}</h2><small>Dentro del período elegido</small></div>
        <div className="summary-card"><span>Consumos con tarjeta</span><h2>{moneda(datos.totalTarjeta)}</h2><small>Compras registradas con crédito</small></div>
      </section>

      <section className="panel" style={{ marginBottom: 18 }}>
        <div className="panel-header"><h3><ChartNoAxesCombined size={19} style={{ verticalAlign: 'middle', marginRight: 8 }} />Evolución mensual de gastos</h3><span style={{ color: '#64748b', fontSize: 13 }}>Importes nominales en pesos</span></div>
        {datos.meses.some(m => m.total > 0) ? (
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${datos.meses.length}, minmax(34px, 1fr))`, gap: 10, alignItems: 'end', minHeight: 220, overflowX: 'auto', padding: '18px 4px 4px' }}>
            {datos.meses.map(item => <div key={item.mes} title={`${nombreMes(item.mes)}: ${moneda(item.total)}`} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'end', gap: 8, minWidth: 34, height: 190 }}>
              <strong style={{ fontSize: 10, color: '#52616b', writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}>{item.total ? moneda(item.total) : '$0'}</strong>
              <div style={{ width: '72%', height: barra(item.total, maxMes), minHeight: item.total ? 5 : 0, background: '#397b68', borderRadius: '6px 6px 0 0' }} />
              <small style={{ color: '#64748b' }}>{nombreMes(item.mes)}</small>
            </div>)}
          </div>
        ) : <div className="empty-state"><ChartNoAxesCombined size={30} /><h3>Todavía no hay datos suficientes</h3><p>Cuando registres gastos de distintos meses, vas a ver su evolución.</p></div>}
      </section>

      <section className="content-grid">
        <div className="panel">
          <div className="panel-header"><h3>Gastos por categoría</h3></div>
          {datos.categorias.length ? <div style={{ display: 'grid', gap: 14 }}>
            {datos.categorias.map(item => <div key={item.nombre}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, marginBottom: 6 }}><strong>{item.nombre}</strong><strong>{moneda(item.total)}</strong></div>
              <div style={{ height: 9, background: '#edf1f3', borderRadius: 99, overflow: 'hidden' }}><div style={{ width: barra(item.total, maxCategoria), height: '100%', background: '#397b68', borderRadius: 99 }} /></div>
            </div>)}
          </div> : <p style={{ color: '#64748b' }}>No hay gastos para mostrar.</p>}
        </div>

        <div className="panel">
          <div className="panel-header"><h3><CreditCard size={18} style={{ verticalAlign: 'middle', marginRight: 7 }} />Estadísticas de tarjetas</h3></div>
          {datos.tarjetas.length ? <div style={{ display: 'grid', gap: 12 }}>
            {datos.tarjetas.map(item => <div key={item.nombre} style={{ padding: 12, borderRadius: 10, background: '#f8fafc' }}>
              <strong>{item.nombre}</strong>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 8, fontSize: 13 }}>
                <span>Total: <b>{moneda(item.total)}</b></span><span>Promedio mensual: <b>{moneda(item.promedioPorMes)}</b></span>
                <span>Compras: <b>{item.cantidad}</b></span><span>Meses con consumos: <b>{item.meses.size}</b></span>
              </div>
            </div>)}
          </div> : <p style={{ color: '#64748b' }}>Todavía no hay compras registradas con tarjeta de crédito.</p>}
        </div>
      </section>

      <section className="panel" style={{ marginTop: 18 }}>
        <div className="panel-header"><h3><Store size={19} style={{ verticalAlign: 'middle', marginRight: 8 }} />Evolución por comercio o concepto</h3></div>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}><Search size={17} /><input value={busqueda} onChange={e => setBusqueda(e.target.value)} placeholder="Buscar Coto, comida de animales..." /></label>
        {comerciosFiltrados.length ? <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 620 }}>
            <thead><tr style={{ textAlign: 'left', color: '#64748b' }}><th style={{ padding: 10 }}>Comercio / concepto</th><th style={{ padding: 10 }}>Total período</th><th style={{ padding: 10 }}>Promedio por mes activo</th><th style={{ padding: 10 }}>Último vs anterior</th></tr></thead>
            <tbody>{comerciosFiltrados.map(item => <tr key={item.nombre} style={{ borderTop: '1px solid #e5e7eb' }}>
              <td style={{ padding: 10, fontWeight: 600 }}>{item.nombre}</td><td style={{ padding: 10 }}>{moneda(item.total)}</td><td style={{ padding: 10 }}>{moneda(item.promedio)}</td>
              <td style={{ padding: 10, color: item.cambio > 0 ? '#b45309' : '#24634f' }}>{item.cambio === null ? '—' : porcentaje(item.cambio)}</td>
            </tr>)}</tbody>
          </table>
        </div> : <p style={{ color: '#64748b' }}>No hay comercios que coincidan con la búsqueda.</p>}
      </section>

      <section className="panel" style={{ marginTop: 18 }}>
        <div className="panel-header"><h3><TrendingUp size={19} style={{ verticalAlign: 'middle', marginRight: 8 }} />Inflación y variación de tus gastos</h3></div>
        <p style={{ color: '#64748b', fontSize: 13 }}>Podés cargar el dato mensual de inflación que quieras usar como referencia. La aplicación no inventa índices oficiales.</p>
        <form onSubmit={guardarInflacion} style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'end' }}>
          <label>Mes<input type="month" value={mesInflacion} onChange={e => setMesInflacion(e.target.value)} required /></label>
          <label>Inflación mensual (%)<input type="number" min="0" step="0.01" value={tasaInflacion} onChange={e => setTasaInflacion(e.target.value)} placeholder="Ej. 2,5" required /></label>
          <button type="submit" className="add-button">Guardar referencia</button>
        </form>
        <div style={{ marginTop: 14, padding: 12, background: '#f8fafc', borderRadius: 10 }}>
          <strong>Comparación de referencia</strong>
          <p style={{ marginBottom: 4 }}>Variación de gastos del último mes frente al anterior: {datos.cambio === null ? 'Sin datos suficientes' : porcentaje(datos.cambio)}.</p>
          <p style={{ marginBottom: 0 }}>Inflación cargada para {mesActual}: {inflacion[mesActual] === undefined ? 'Sin dato' : porcentaje(inflacion[mesActual])}. Diferencia aproximada: {variacionReal === null || inflacion[mesActual] === undefined ? 'No disponible' : `${variacionReal > 0 ? '+' : ''}${variacionReal.toFixed(1).replace('.', ',')} puntos porcentuales`}.</p>
        </div>
        {inflacionCargada && <div style={{ marginTop: 12, display: 'flex', gap: 8, flexWrap: 'wrap' }}>{Object.entries(inflacion).sort(([a], [b]) => a.localeCompare(b)).map(([mes, valor]) => <span key={mes} style={{ background: '#edf4f1', borderRadius: 8, padding: '7px 10px', fontSize: 13 }}>{nombreMes(mes)}: {porcentaje(valor)}</span>)}</div>}
      </section>

      <section className="panel" style={{ marginTop: 18, background: '#f8fafc' }}>
        <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}><Info size={18} color="#397b68" /><div><strong>Cómo leer estos datos</strong><p style={{ margin: '5px 0 0', color: '#64748b', fontSize: 13 }}>Los porcentajes comparan importes nominales registrados, no precios de productos idénticos. Para que Coto o comida de animales se agrupen correctamente, usá el campo «Grupo de compras» al cargar el gasto. Los datos y las referencias de inflación son temporales y se reinician al recargar la aplicación.</p></div></div>
      </section>
    </main>
  )
}

export default Estadisticas
