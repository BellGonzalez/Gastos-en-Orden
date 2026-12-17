import { useMemo, useState } from 'react'
import { Plus, Pencil, Trash2, X, Check, Wallet, TrendingUp, AlertTriangle, CircleCheck, CreditCard } from 'lucide-react'

const CATEGORIAS = [
  'Alimentación', 'Vivienda', 'Transporte', 'Salud', 'Compras',
  'Mascotas', 'Educación', 'Entretenimiento', 'Impuestos y servicios', 'Otros'
]
const nuevo = { tipo: 'categoria', categoria: 'Alimentación', tarjetaId: '', importe: '' }
const ars = valor => Number(valor || 0).toLocaleString('es-AR', { style: 'currency', currency: 'ARS', minimumFractionDigits: 2, maximumFractionDigits: 2 })

function valorEnARS(gasto) {
  if (gasto.monedaOriginal === 'USD') return Number(gasto.importeFinalARS ?? gasto.equivalenteARS ?? 0)
  return Number(gasto.importe || 0)
}

function cuotaDelMes(gasto, mes) {
  const cantidad = Math.max(1, Number(gasto.cantidadCuotas) || 1)
  const primero = gasto.primerPeriodo || gasto.fecha?.slice(0, 7)
  if (!primero) return 0
  const [ai, mi] = primero.split('-').map(Number)
  const [ac, mc] = mes.split('-').map(Number)
  const diferencia = (ac - ai) * 12 + mc - mi
  if (diferencia < 0 || diferencia >= cantidad) return 0
  const centavos = Math.round(valorEnARS(gasto) * 100)
  const base = Math.floor(centavos / cantidad)
  const resto = centavos - base * cantidad
  return (base + (diferencia < resto ? 1 : 0)) / 100
}

function etiquetaTarjeta(tarjeta) {
  return `${tarjeta.banco || tarjeta.entidad || 'Tarjeta'} ${tarjeta.marca || ''} •••• ${tarjeta.ultimos4 || tarjeta.numero || ''}`.trim()
}

function Presupuestos({ gastos = [], tarjetas = [], presupuestos = [], setPresupuestos }) {
  const [mes, setMes] = useState(new Date().toISOString().slice(0, 7))
  const [formulario, setFormulario] = useState({ ...nuevo })
  const [mostrarFormulario, setMostrarFormulario] = useState(false)
  const [editandoId, setEditandoId] = useState(null)

  const presupuestosMes = useMemo(() => presupuestos.filter(p => p.mes === mes), [presupuestos, mes])

  const gastosPorCategoria = useMemo(() => {
    const totales = {}
    CATEGORIAS.forEach(c => { totales[c] = 0 })
    gastos.forEach(gasto => {
      if (!CATEGORIAS.includes(gasto.categoria)) return
      if (gasto.medioPago === 'Tarjeta de crédito' && gasto.esCuotas) {
        totales[gasto.categoria] += cuotaDelMes(gasto, mes)
      } else if (gasto.fecha?.slice(0, 7) === mes) {
        totales[gasto.categoria] += valorEnARS(gasto)
      }
    })
    return totales
  }, [gastos, mes])

  const gastosPorTarjeta = useMemo(() => {
    const totales = {}
    tarjetas.forEach(t => { totales[String(t.id)] = 0 })
    gastos.forEach(gasto => {
      if (gasto.medioPago !== 'Tarjeta de crédito') return
      const id = gasto.tarjetaId
      if (id === undefined || id === null) return
      const tarjetaUsada = tarjetas.find(t => String(t.id) === String(id))
      const idPrincipal = tarjetaUsada?.tipo === 'Adicional' && tarjetaUsada.tarjetaPrincipal
        ? tarjetaUsada.tarjetaPrincipal
        : id
      if (gasto.esCuotas) {
        totales[String(idPrincipal)] = (totales[String(idPrincipal)] || 0) + cuotaDelMes(gasto, mes)
      } else if (gasto.fecha?.slice(0, 7) === mes) {
        totales[String(idPrincipal)] = (totales[String(idPrincipal)] || 0) + valorEnARS(gasto)
      }
    })
    return totales
  }, [gastos, tarjetas, mes])

  const filasCategorias = CATEGORIAS.map(categoria => {
    const presupuesto = presupuestosMes.find(p => (p.tipo || 'categoria') === 'categoria' && p.categoria === categoria)
    const limite = Number(presupuesto?.importe || 0)
    const gastado = gastosPorCategoria[categoria] || 0
    return { key: `cat-${categoria}`, tipo: 'categoria', categoria, presupuesto, limite, gastado,
      porcentaje: limite > 0 ? gastado / limite * 100 : 0, restante: limite - gastado }
  }).filter(f => f.limite > 0)

  const filasTarjetas = tarjetas.filter(tarjeta => tarjeta.tipo !== 'Adicional').map(tarjeta => {
    const presupuesto = presupuestosMes.find(p => p.tipo === 'tarjeta' && String(p.tarjetaId) === String(tarjeta.id))
    const limite = Number(presupuesto?.importe || 0)
    const gastado = gastosPorTarjeta[String(tarjeta.id)] || 0
    return { key: `card-${tarjeta.id}`, tipo: 'tarjeta', tarjeta, presupuesto, limite, gastado,
      porcentaje: limite > 0 ? gastado / limite * 100 : 0, restante: limite - gastado }
  }).filter(f => f.limite > 0 || f.gastado > 0)

  const filas = [...filasCategorias, ...filasTarjetas]
  // El resumen general usa solo la vista por categoría. Los presupuestos por tarjeta
  // son otra dimensión de análisis y no deben duplicar los mismos consumos.
  const totalPresupuestado = presupuestosMes
    .filter(p => (p.tipo || 'categoria') === 'categoria')
    .reduce((s, p) => s + Number(p.importe || 0), 0)
  const totalGastado = filasCategorias.reduce((s, f) => s + f.gastado, 0)
  const totalDisponible = totalPresupuestado - totalGastado

  function abrirNuevo() {
    setEditandoId(null)
    const categoriaDisponible = CATEGORIAS.find(c => !presupuestosMes.some(p => (p.tipo || 'categoria') === 'categoria' && p.categoria === c)) || 'Alimentación'
    setFormulario({ ...nuevo, categoria: categoriaDisponible, tarjetaId: tarjetas[0] ? String(tarjetas[0].id) : '' })
    setMostrarFormulario(true)
  }

  function definirLimite(fila) {
    setEditandoId(null)
    setFormulario({
      tipo: fila.tipo,
      categoria: fila.categoria || 'Alimentación',
      tarjetaId: fila.tarjeta ? String(fila.tarjeta.id) : '',
      importe: ''
    })
    setMostrarFormulario(true)
  }

  function editar(p) {
    setEditandoId(p.id)
    setFormulario({ tipo: p.tipo || 'categoria', categoria: p.categoria || 'Alimentación',
      tarjetaId: p.tarjetaId === undefined ? '' : String(p.tarjetaId), importe: String(p.importe) })
    setMostrarFormulario(true)
  }

  function guardar(e) {
    e.preventDefault()
    const importe = Number(formulario.importe)
    if (!Number.isFinite(importe) || importe <= 0) return
    if (formulario.tipo === 'tarjeta' && !formulario.tarjetaId) {
      window.alert('Seleccioná una tarjeta para crear este presupuesto.')
      return
    }
    const repetido = presupuestos.some(p => p.mes === mes && p.id !== editandoId &&
      (formulario.tipo === 'tarjeta'
        ? p.tipo === 'tarjeta' && String(p.tarjetaId) === String(formulario.tarjetaId)
        : (p.tipo || 'categoria') === 'categoria' && p.categoria === formulario.categoria))
    if (repetido) {
      window.alert('Ya existe un presupuesto de ese tipo para este mes. Editá el que ya está cargado.')
      return
    }
    const tarjeta = tarjetas.find(t => String(t.id) === String(formulario.tarjetaId))
    const registro = {
      id: editandoId ?? Date.now(), mes, tipo: formulario.tipo,
      ...(formulario.tipo === 'tarjeta'
        ? { tarjetaId: tarjeta.id, nombre: etiquetaTarjeta(tarjeta) }
        : { categoria: formulario.categoria }),
      importe
    }
    setPresupuestos(actual => editandoId !== null
      ? actual.map(p => p.id === editandoId ? registro : p)
      : [...actual, registro])
    setMostrarFormulario(false)
    setEditandoId(null)
    setFormulario({ ...nuevo })
  }

  function eliminar(p) {
    const nombre = p.tipo === 'tarjeta' ? (p.nombre || 'la tarjeta') : p.categoria
    if (window.confirm(`¿Eliminar el presupuesto de ${nombre} para ${mes}?`)) {
      setPresupuestos(actual => actual.filter(item => item.id !== p.id))
    }
  }

  function renderFila(f) {
    const excedido = f.limite > 0 && f.gastado > f.limite
    const sinLimite = f.limite === 0
    const nombre = f.tipo === 'tarjeta' ? etiquetaTarjeta(f.tarjeta) : f.categoria
    const Icono = f.tipo === 'tarjeta' ? CreditCard : Wallet
    return <article key={f.key} style={{ border: '1px solid #e5ebef', borderRadius: 12, padding: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}><Icono size={19} color="#24634f" /><div><strong style={{ fontSize: 16 }}>{nombre}</strong><div style={{ color: '#718096', fontSize: 13, marginTop: 4 }}>{f.tipo === 'tarjeta' ? 'Presupuesto mensual por tarjeta' : sinLimite ? 'Sin presupuesto definido' : `Límite: ${ars(f.limite)}`}</div></div></div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {f.presupuesto ? <>
            <button type="button" onClick={() => editar(f.presupuesto)} aria-label={`Editar presupuesto de ${nombre}`} title="Editar límite"><Pencil size={16} /></button>
            <button type="button" onClick={() => eliminar(f.presupuesto)} aria-label={`Eliminar presupuesto de ${nombre}`} title="Eliminar límite"><Trash2 size={16} /></button>
          </> : <button type="button" onClick={() => definirLimite(f)} className="add-button">Definir un límite</button>}
        </div>
      </div>
      {f.tipo === 'tarjeta' && <div style={{ color: '#718096', fontSize: 13, marginTop: 8 }}>Límite que te proponés gastar con esta tarjeta: {ars(f.limite)}</div>}
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginTop: 12 }}><span style={{ color: '#718096', fontSize: 13 }}>Gastado: <strong style={{ color: '#263746' }}>{ars(f.gastado)}</strong></span><strong style={{ color: sinLimite ? '#718096' : excedido ? '#b42318' : '#24634f' }}>{sinLimite ? 'Sin límite definido' : excedido ? `Excedido por ${ars(f.gastado - f.limite)}` : `Disponible: ${ars(f.restante)}`}</strong></div>
      {!sinLimite && <><div style={{ height: 10, borderRadius: 99, background: '#edf1f4', overflow: 'hidden', marginTop: 10 }}><div style={{ width: `${Math.min(100, f.porcentaje)}%`, height: '100%', borderRadius: 99, background: excedido ? '#c2413b' : '#26765b', transition: 'width .2s' }} /></div><small style={{ color: '#718096' }}>{f.porcentaje.toLocaleString('es-AR', { maximumFractionDigits: 1 })}% del límite utilizado</small></>}
      {excedido ? <div style={{ color: '#b42318', fontSize: 13, marginTop: 8, display: 'flex', alignItems: 'center', gap: 6 }}><AlertTriangle size={15} /> Superaste el importe que habías definido.</div> : f.limite > 0 && f.gastado > 0 && <div style={{ color: '#24634f', fontSize: 13, marginTop: 8, display: 'flex', alignItems: 'center', gap: 6 }}><CircleCheck size={15} /> Dentro del presupuesto.</div>}
    </article>
  }

  return (
    <main className="main-content">
      <header className="topbar"><div><h1>Presupuestos</h1><p>Definí cuánto querés destinar a cada categoría y cuánto querés consumir con cada tarjeta.</p></div></header>
      <section className="welcome">
        <div><h2>Control mensual</h2><p>Los límites los elegís vos. Las tarjetas adicionales se agrupan con su principal porque comparten el límite.</p></div>
        <button className="add-button" type="button" onClick={abrirNuevo}><Plus size={17} /> Crear presupuesto</button>
      </section>
      <section className="panel" style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 18 }}>
        <label>Mes de consulta <input type="month" value={mes} onChange={e => setMes(e.target.value)} /></label>
        <small style={{ color: '#718096' }}>Las compras en cuotas cuentan solo por la cuota del mes. Los consumos en USD se estiman en pesos con la cotización guardada.</small>
      </section>
      <section className="summary-grid">
        <div className="summary-card"><span>Total presupuestado</span><h2>{ars(totalPresupuestado)}</h2><small>{presupuestosMes.filter(p => (p.tipo || 'categoria') === 'categoria').length} categoría(s) con límite</small></div>
        <div className="summary-card"><span>Gasto estimado del mes</span><h2>{ars(totalGastado)}</h2><small>Vista general por categoría; tarjetas se controlan aparte.</small></div>
        <div className="summary-card"><span>{totalDisponible >= 0 ? 'Disponible del presupuesto' : 'Exceso sobre el presupuesto'}</span><h2 style={{ color: totalDisponible >= 0 ? '#24634f' : '#b42318' }}>{ars(Math.abs(totalDisponible))}</h2><small>{totalPresupuestado ? `${(totalGastado / totalPresupuestado * 100).toLocaleString('es-AR', { maximumFractionDigits: 1 })}% utilizado` : 'Todavía no definiste límites'}</small></div>
      </section>
      {mostrarFormulario && <section className="panel" style={{ marginBottom: 18 }}>
        <div className="panel-header"><h3>{editandoId !== null ? 'Editar presupuesto' : 'Nuevo presupuesto'}</h3><button type="button" onClick={() => setMostrarFormulario(false)} aria-label="Cerrar"><X size={19} /></button></div>
        <form onSubmit={guardar} className="card-form">
          <label>Tipo de presupuesto<select value={formulario.tipo} onChange={e => setFormulario(actual => ({ ...actual, tipo: e.target.value }))}><option value="categoria">Por categoría</option><option value="tarjeta" disabled={tarjetas.length === 0}>Por tarjeta de crédito</option></select></label>
          {formulario.tipo === 'categoria'
            ? <label>Categoría<select value={formulario.categoria} onChange={e => setFormulario(actual => ({ ...actual, categoria: e.target.value }))}>{CATEGORIAS.map(c => <option key={c} value={c}>{c}</option>)}</select></label>
            : <label>Tarjeta<select value={formulario.tarjetaId} onChange={e => setFormulario(actual => ({ ...actual, tarjetaId: e.target.value }))}><option value="">Seleccionar tarjeta</option>{tarjetas.map(t => <option key={t.id} value={t.id}>{etiquetaTarjeta(t)}</option>)}</select></label>}
          <label>Límite mensual en pesos<input type="number" min="0.01" step="0.01" value={formulario.importe} onChange={e => setFormulario(actual => ({ ...actual, importe: e.target.value }))} placeholder="Ej. 1000000" required /></label>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', gridColumn: '1 / -1' }}><button className="add-button" type="submit"><Check size={17} /> {editandoId !== null ? 'Guardar cambios' : 'Guardar presupuesto'}</button><button type="button" onClick={() => setMostrarFormulario(false)}>Cancelar</button></div>
        </form>
      </section>}
      <section className="panel">
        <div className="panel-header"><h3>Presupuestos por categoría</h3><span style={{ color: '#718096', fontSize: 13 }}>{mes}</span></div>
        {filasCategorias.length === 0 ? <div className="empty-state" style={{ padding: 24, textAlign: 'center' }}><Wallet size={30} /><p>No hay presupuestos por categoría para este mes.</p></div> : <div style={{ display: 'grid', gap: 14 }}>{filasCategorias.map(renderFila)}</div>}
      </section>
      <section className="panel" style={{ marginTop: 18 }}>
        <div className="panel-header"><h3>Presupuestos por tarjeta de crédito</h3><span style={{ color: '#718096', fontSize: 13 }}>{mes}</span></div>
        {filasTarjetas.length === 0 ? <div className="empty-state" style={{ padding: 24, textAlign: 'center' }}><CreditCard size={30} /><p>No hay presupuestos por tarjeta para este mes. Podés crear uno, por ejemplo para Banco Ciudad Visa 6553.</p></div> : <div style={{ display: 'grid', gap: 14 }}>{filasTarjetas.map(renderFila)}</div>}
      </section>
      <p style={{ fontSize: 12, color: '#7b8794', marginTop: 18 }}>Los consumos de tarjetas adicionales se acumulan en su tarjeta principal. La vista por categoría y la vista por tarjeta son análisis separados y no se suman dos veces al gasto real. Los datos siguen siendo temporales.</p>
    </main>
  )
}

export default Presupuestos
