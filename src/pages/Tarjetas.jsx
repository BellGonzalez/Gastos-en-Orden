import { useMemo, useState } from 'react'
import { saldoARS, actualizarSaldoARS } from '../utils/saldosCuentas'
import {
  Plus, CreditCard, Trash2, X, Pencil, Check, CalendarDays, ChevronDown,
  Wallet, ReceiptText
} from 'lucide-react'

const formularioInicial = {
  banco: '', nombre: '', marca: 'Visa', ultimos4: '', titular: '',
  tipo: 'Principal', tarjetaPrincipal: '', limiteCompra: '', limiteCuotas: ''
}
const coloresBancos = [
  { clave: 'ciudad', fondo: 'linear-gradient(135deg, #0756a5, #1686d9)' },
  { clave: 'galicia', fondo: 'linear-gradient(135deg, #e87516, #f5a13b)' },
  { clave: 'bbva', fondo: 'linear-gradient(135deg, #452078, #7950a8)' },
  { clave: 'frances', fondo: 'linear-gradient(135deg, #452078, #7950a8)' },
  { clave: 'santander', fondo: 'linear-gradient(135deg, #b51e2b, #ed4b52)' },
  { clave: 'nacion', fondo: 'linear-gradient(135deg, #123d68, #2878ad)' },
  { clave: 'icbc', fondo: 'linear-gradient(135deg, #a71930, #df4555)' },
  { clave: 'hsbc', fondo: 'linear-gradient(135deg, #b71928, #e34b4b)' }
]
function estiloBanco(banco = '') {
  const encontrado = coloresBancos.find(item => banco.toLowerCase().includes(item.clave))
  return encontrado?.fondo || 'linear-gradient(135deg, #34495e, #657786)'
}
function moneda(valor) {
  return Number(valor || 0).toLocaleString('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 2 })
}
function fechaBonita(fecha) {
  if (!fecha) return 'Sin fecha'
  const [anio, mes, dia] = fecha.split('-')
  return `${dia}/${mes}/${anio}`
}
function periodoBonito(periodo) {
  if (!periodo) return 'este período'
  return new Intl.DateTimeFormat('es-AR', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${periodo}-01T12:00:00`))
}
const hoy = () => new Date().toISOString().slice(0, 10)

function Tarjetas({ tarjetas = [], setTarjetas = () => {}, gastos = [], cuentas = [], setCuentas = () => {}, personas = [] }) {
  const [mostrarFormulario, setMostrarFormulario] = useState(false)
  const [editandoId, setEditandoId] = useState(null)
  const [formulario, setFormulario] = useState(formularioInicial)
  const [calendarioAbierto, setCalendarioAbierto] = useState(null)
  const [formCalendario, setFormCalendario] = useState({ periodo: '', cierre: '', vencimiento: '' })
  const [editandoPeriodo, setEditandoPeriodo] = useState(null)
  const [pagandoPeriodo, setPagandoPeriodo] = useState(null)
  const [periodoPagoSeleccionado, setPeriodoPagoSeleccionado] = useState({})
  const [pagoForm, setPagoForm] = useState({ importe: '', cuentaId: '', fecha: hoy(), nota: '' })

  const principales = useMemo(() => tarjetas.filter(t => t.tipo === 'Principal'), [tarjetas])
  const limiteTotalCompra = principales.reduce((total, t) => total + Number(t.limiteCompra || 0), 0)
  const limiteTotalCuotas = principales.reduce((total, t) => total + Number(t.limiteCuotas || 0), 0)

  function actualizarCampo(e) {
    const { name, value } = e.target
    setFormulario(actual => ({ ...actual, [name]: value, ...(name === 'tipo' && value === 'Principal' ? { tarjetaPrincipal: '' } : {}) }))
  }
  function abrirNuevaTarjeta() {
    setEditandoId(null); setFormulario({ ...formularioInicial, titular: personas[0]?.nombre || '' }); setMostrarFormulario(true)
  }
  function abrirEdicion(t) {
    setEditandoId(t.id)
    setFormulario({
      banco: t.banco, nombre: t.nombre, marca: t.marca || 'Visa', ultimos4: t.ultimos4 || '',
      titular: t.titular, tipo: t.tipo, tarjetaPrincipal: t.tarjetaPrincipal ? String(t.tarjetaPrincipal) : '',
      limiteCompra: t.limiteCompra ?? '', limiteCuotas: t.limiteCuotas ?? ''
    })
    setMostrarFormulario(true)
  }
  function guardarTarjeta(e) {
    e.preventDefault()
    const esAdicional = formulario.tipo === 'Adicional'
    const asociada = esAdicional ? tarjetas.find(t => String(t.id) === formulario.tarjetaPrincipal) : null
    if (esAdicional && !asociada) return window.alert('Seleccioná la tarjeta principal a la que pertenece esta adicional.')
    if (!/^\d{4}$/.test(formulario.ultimos4)) return window.alert('Ingresá exactamente los últimos cuatro dígitos de la tarjeta.')
    const datos = {
      banco: formulario.banco.trim(), nombre: formulario.nombre.trim(), marca: formulario.marca,
      ultimos4: formulario.ultimos4, titular: formulario.titular.trim(), tipo: formulario.tipo,
      tarjetaPrincipal: esAdicional ? asociada.id : null,
      limiteCompra: esAdicional ? null : Number(formulario.limiteCompra),
      limiteCuotas: esAdicional ? null : Number(formulario.limiteCuotas)
    }
    if (editandoId !== null) setTarjetas(actual => actual.map(t => t.id === editandoId ? { ...t, ...datos } : t))
    else setTarjetas(actual => [...actual, { ...datos, id: Date.now(), calendario: [] }])
    setFormulario(formularioInicial); setEditandoId(null); setMostrarFormulario(false)
  }
  function eliminarTarjeta(id) {
    const adicionales = tarjetas.some(t => t.tipo === 'Adicional' && String(t.tarjetaPrincipal) === String(id))
    if (adicionales && !window.confirm('Esta tarjeta tiene adicionales asociadas. Si la eliminás, también se eliminarán. ¿Querés continuar?')) return
    if (!adicionales && !window.confirm('¿Querés eliminar esta tarjeta?')) return
    setTarjetas(actual => actual.filter(t => String(t.id) !== String(id) && String(t.tarjetaPrincipal) !== String(id)))
  }
  function guardarPeriodo(e, tarjetaId) {
    e.preventDefault()
    if (!formCalendario.periodo || !formCalendario.cierre || !formCalendario.vencimiento) return
    const nuevo = { ...formCalendario, id: editandoPeriodo || Date.now(), totalResumen: '', pagos: [] }
    setTarjetas(actual => actual.map(t => {
      if (String(t.id) !== String(tarjetaId)) return t
      const calendario = t.calendario || []
      const existe = calendario.some(p => p.id === nuevo.id)
      return { ...t, calendario: (existe ? calendario.map(p => p.id === nuevo.id ? { ...p, ...nuevo, totalResumen: p.totalResumen ?? '', pagos: p.pagos || [] } : p) : [...calendario, nuevo]).sort((a,b) => a.periodo.localeCompare(b.periodo)) }
    }))
    setFormCalendario({ periodo: '', cierre: '', vencimiento: '' }); setEditandoPeriodo(null)
  }
  function editarPeriodo(p) {
    setFormCalendario({ periodo: p.periodo, cierre: p.cierre, vencimiento: p.vencimiento })
    setEditandoPeriodo(p.id)
  }
  function eliminarPeriodo(tarjetaId, periodoId) {
    if (!window.confirm('¿Eliminar las fechas de este período?')) return
    setTarjetas(actual => actual.map(t => String(t.id) === String(tarjetaId) ? { ...t, calendario: (t.calendario || []).filter(p => p.id !== periodoId) } : t))
    if (editandoPeriodo === periodoId) { setEditandoPeriodo(null); setFormCalendario({ periodo: '', cierre: '', vencimiento: '' }) }
  }
  function principalDe(t) { return principales.find(p => String(p.id) === String(t.tarjetaPrincipal)) }

  function importeEnPesos(gasto) {
    return gasto.monedaOriginal === 'USD'
      ? Number(gasto.importeFinalARS ?? gasto.equivalenteARS ?? 0)
      : Number(gasto.importe || 0)
  }
  function importeCuota(gasto, periodo) {
    if (!gasto.esCuotas) return importeEnPesos(gasto)
    const cantidad = Math.max(1, Number(gasto.cantidadCuotas) || 1)
    const primerPeriodo = gasto.primerPeriodo || gasto.fecha?.slice(0, 7)
    if (!primerPeriodo) return 0
    const [ai, mi] = primerPeriodo.split('-').map(Number)
    const [ap, mp] = periodo.split('-').map(Number)
    const diferencia = (ap - ai) * 12 + mp - mi
    if (diferencia < 0 || diferencia >= cantidad) return 0
    const centavos = Math.round(importeEnPesos(gasto) * 100)
    const base = Math.floor(centavos / cantidad)
    const resto = centavos - base * cantidad
    return (base + (diferencia < resto ? 1 : 0)) / 100
  }
  function estimadoAlCierre(tarjeta, item) {
    const periodos = [...(tarjeta.calendario || [])].sort((a, b) => a.cierre.localeCompare(b.cierre))
    const indice = periodos.findIndex(p => String(p.id) === String(item.id))
    const cierreAnterior = indice > 0 ? periodos[indice - 1].cierre : null
    const fechaDesde = cierreAnterior || `${item.periodo}-01`
    const idsTarjetas = new Set([String(tarjeta.id), ...tarjetas.filter(t => t.tipo === 'Adicional' && String(t.tarjetaPrincipal) === String(tarjeta.id)).map(t => String(t.id))])
    return gastos.reduce((total, gasto) => {
      if (gasto.medioPago !== 'Tarjeta de crédito' || !idsTarjetas.has(String(gasto.tarjetaId))) return total
      if (!gasto.fecha || gasto.fecha > item.cierre || (cierreAnterior ? gasto.fecha <= fechaDesde : gasto.fecha < fechaDesde)) return total
      return total + importeCuota(gasto, item.periodo)
    }, 0)
  }
  function totalResumen(tarjeta, periodo) {
    return periodo.totalResumen !== '' && periodo.totalResumen != null
      ? Number(periodo.totalResumen)
      : estimadoAlCierre(tarjeta, periodo)
  }

  function guardarTotalResumen(e, tarjetaId, periodoId) {
    e.preventDefault()
    const total = Number(e.currentTarget.elements.totalResumen.value)
    if (!Number.isFinite(total) || total < 0) return window.alert('Ingresá un importe válido para el resumen.')
    setTarjetas(actual => actual.map(t => String(t.id) !== String(tarjetaId) ? t : {
      ...t, calendario: (t.calendario || []).map(p => p.id !== periodoId ? p : { ...p, totalResumen: total })
    }))
  }
  function abrirPago(tarjetaId, periodo) {
    const tarjeta = tarjetas.find(item => String(item.id) === String(tarjetaId))
    const total = tarjeta ? totalResumen(tarjeta, periodo) : Number(periodo.totalResumen || 0)
    const pagado = (periodo.pagos || []).reduce((s, p) => s + Number(p.importe || 0), 0)
    const pendiente = Math.max(0, total - pagado)
    setPagandoPeriodo({ tarjetaId, periodoId: periodo.id, pendiente })
    setPagoForm({ importe: pendiente ? String(pendiente) : '', cuentaId: '', fecha: hoy(), nota: '' })
  }
  function registrarPago(e) {
    e.preventDefault()
    if (!pagandoPeriodo) return
    const importe = Number(pagoForm.importe)
    const cuenta = cuentas.find(c => String(c.id) === String(pagoForm.cuentaId))
    if (!cuenta) return window.alert('Seleccioná la cuenta desde la que realizaste el pago.')
        if (!Number.isFinite(importe) || importe <= 0) return window.alert('Ingresá un importe válido.')
    if (importe > saldoARS(cuenta)) return window.alert('El saldo en pesos de la cuenta seleccionada no alcanza para este pago.')
    if (importe > pagandoPeriodo.pendiente + 0.001) return window.alert('El importe supera el saldo pendiente del resumen.')
    const pago = {
      id: Date.now(), importe, fecha: pagoForm.fecha,
      cuentaId: cuenta.id, cuentaNombre: cuenta.nombre,
      nota: pagoForm.nota.trim()
    }
    setTarjetas(actual => actual.map(t => String(t.id) !== String(pagandoPeriodo.tarjetaId) ? t : {
      ...t,
      calendario: (t.calendario || []).map(p => p.id !== pagandoPeriodo.periodoId ? p : { ...p, pagos: [...(p.pagos || []), pago] })
    }))
    setCuentas(actual => actual.map(c => String(c.id) === String(cuenta.id) ? actualizarSaldoARS(c, -importe) : c))
    setPagandoPeriodo(null)
    setPagoForm({ importe: '', cuentaId: '', fecha: hoy(), nota: '' })
  }

  return (
    <main className="main-content">
      <header className="topbar"><div><h1>Tarjetas de crédito</h1><p>Administración de tarjetas, resúmenes y pagos</p></div></header>
      <section className="welcome">
        <div><h2>Mis tarjetas</h2><p>Registrá tus tarjetas principales y adicionales.</p></div>
        <button className="add-button" type="button" onClick={abrirNuevaTarjeta}><Plus size={17} /> Agregar tarjeta</button>
      </section>
      <section className="summary-grid">
        <div className="summary-card"><span>Tarjetas registradas</span><h2>{tarjetas.length}</h2><small>Principales y adicionales</small></div>
        <div className="summary-card"><span>Límite total de compra</span><h2>{moneda(limiteTotalCompra)}</h2><small>Solo tarjetas principales</small></div>
        <div className="summary-card"><span>Límite total de financiación</span><h2>{moneda(limiteTotalCuotas)}</h2><small>Solo tarjetas principales</small></div>
      </section>

      {mostrarFormulario && <section className="panel">
        <div className="panel-header"><h3>{editandoId !== null ? 'Editar tarjeta' : 'Nueva tarjeta'}</h3><button type="button" onClick={() => setMostrarFormulario(false)}><X size={19} /></button></div>
        <form onSubmit={guardarTarjeta} className="card-form">
          <label>Banco emisor<input name="banco" value={formulario.banco} onChange={actualizarCampo} placeholder="Ej. Banco Ciudad" required /></label>
          <label>Categoría de tarjeta<input name="nombre" value={formulario.nombre} onChange={actualizarCampo} placeholder="Ej. Gold, Platinum, Internacional" required /></label>
          <label>Marca<select name="marca" value={formulario.marca} onChange={actualizarCampo}><option>Visa</option><option>Mastercard</option><option>American Express</option><option>Otra</option></select></label>
          <label>Últimos cuatro dígitos<input name="ultimos4" value={formulario.ultimos4} onChange={e => setFormulario(a => ({ ...a, ultimos4: e.target.value.replace(/\D/g, '').slice(0, 4) }))} inputMode="numeric" pattern="[0-9]{4}" maxLength="4" placeholder="Ej. 4521" required /></label>
          <label>Titular<select name="titular" value={formulario.titular} onChange={actualizarCampo} required><option value="">Seleccionar persona</option>{personas.map(p => <option key={p.id} value={p.nombre}>{p.nombre} {p.apellido || ''}</option>)}</select></label>
          <label>Tipo de tarjeta<select name="tipo" value={formulario.tipo} onChange={actualizarCampo}><option value="Principal">Principal</option><option value="Adicional" disabled={principales.length === 0}>Adicional</option></select></label>
          {formulario.tipo === 'Adicional' ? <label>Tarjeta principal asociada<select name="tarjetaPrincipal" value={formulario.tarjetaPrincipal} onChange={actualizarCampo} required><option value="">Seleccionar tarjeta</option>{principales.filter(t => t.id !== editandoId).map(t => <option key={t.id} value={t.id}>{t.banco} - {t.marca} •••• {t.ultimos4}</option>)}</select><small>Comparte los límites y el calendario de la principal.</small></label> : <>
            <label>Límite de compra (un pago)<input type="number" name="limiteCompra" value={formulario.limiteCompra} onChange={actualizarCampo} min="0" step="0.01" required /></label>
            <label>Límite de financiación (cuotas)<input type="number" name="limiteCuotas" value={formulario.limiteCuotas} onChange={actualizarCampo} min="0" step="0.01" required /></label>
          </>}
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}><button type="submit" className="add-button"><Check size={17} /> {editandoId !== null ? 'Guardar cambios' : 'Guardar tarjeta'}</button><button type="button" onClick={() => setMostrarFormulario(false)}>Cancelar</button></div>
        </form>
      </section>}

      <section className="content-grid">
        {tarjetas.map(tarjeta => {
          const principal = tarjeta.tipo === 'Adicional' ? principalDe(tarjeta) : tarjeta
          const calendario = tarjeta.tipo === 'Principal' ? (tarjeta.calendario || []) : (principal?.calendario || [])
          const proximo = [...calendario].filter(p => p.vencimiento >= hoy()).sort((a,b) => a.vencimiento.localeCompare(b.vencimiento))[0]
          const periodoPago = calendario.find(p => String(p.id) === String(periodoPagoSeleccionado[tarjeta.id])) || proximo || [...calendario].sort((a, b) => b.periodo.localeCompare(a.periodo))[0]
          const ultimoResumenPagado = tarjeta.tipo === 'Principal' ? [...calendario].filter(p => {
            const total = totalResumen(tarjeta, p)
            const abonado = (p.pagos || []).reduce((s, pago) => s + Number(pago.importe || 0), 0)
            return total > 0 && abonado + 0.001 >= total
          }).sort((a, b) => b.periodo.localeCompare(a.periodo))[0] : null
          return <article className="panel" key={tarjeta.id} style={{ gridColumn: '1 / -1' }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 18, flexWrap: 'wrap' }}>
            <div style={{ flex: '1 1 260px', minWidth: 0 }}>
            <div style={{ background: estiloBanco(tarjeta.banco), color: '#fff', borderRadius: 14, padding: 20, minHeight: 178, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', boxShadow: '0 8px 20px rgba(20,35,50,.16)', marginBottom: 18 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}><div><div style={{ fontSize: 13, opacity: .9 }}>{tarjeta.banco}</div><div style={{ fontSize: 18, fontWeight: 700, marginTop: 4 }}>{tarjeta.nombre}</div></div><CreditCard size={30} /></div>
              <div><div style={{ letterSpacing: 3, fontSize: 18, marginBottom: 10 }}>•••• •••• •••• {tarjeta.ultimos4}</div><div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'end', gap: 8 }}><div><div style={{ fontSize: 9, opacity: .8 }}>TITULAR</div><div style={{ fontSize: 12, textTransform: 'uppercase' }}>{tarjeta.titular}</div></div><div style={{ fontSize: 16, fontWeight: 700, fontStyle: 'italic' }}>{tarjeta.marca}</div></div></div>
            </div>
            <div className="panel-header"><h3>{tarjeta.tipo}</h3><div style={{ display: 'flex', gap: 8 }}><button type="button" aria-label="Editar tarjeta" onClick={() => abrirEdicion(tarjeta)}><Pencil size={17} /></button><button type="button" aria-label="Eliminar tarjeta" onClick={() => eliminarTarjeta(tarjeta.id)}><Trash2 size={17} /></button></div></div>
            {tarjeta.tipo === 'Principal' ? <div className="card-information"><span>Límite de compra: {moneda(tarjeta.limiteCompra)}</span><span>Límite de financiación: {moneda(tarjeta.limiteCuotas)}</span></div> : <div className="card-information"><span>Adicional de: {principal ? `${principal.titular} — ${principal.banco} ${principal.marca}` : 'Principal no disponible'}</span><span>Comparte límites y calendario de la principal.</span></div>}
            </div>

            {tarjeta.tipo === 'Principal' && <div style={{ flex: '1.2 1 320px', minWidth: 0, borderTop: '1px solid #e5e7eb', paddingTop: 14 }}>
              <button type="button" onClick={() => { setCalendarioAbierto(calendarioAbierto === tarjeta.id ? null : tarjeta.id); setEditandoPeriodo(null); setFormCalendario({ periodo: '', cierre: '', vencimiento: '' }) }} style={{ display: 'flex', alignItems: 'center', gap: 8, background: 'transparent', border: 0, cursor: 'pointer', color: '#285f50', fontWeight: 600 }}><CalendarDays size={17} /> Cierres y resúmenes <ChevronDown size={16} /></button>
              {proximo && <p style={{ fontSize: 13, color: '#64748b', marginTop: 10 }}>Próximo cierre: {fechaBonita(proximo.cierre)} · Vencimiento: {fechaBonita(proximo.vencimiento)}</p>}
              {ultimoResumenPagado && <p style={{ display: 'inline-flex', alignItems: 'center', gap: 7, margin: '8px 0 0', padding: '8px 11px', borderRadius: 9, background: '#eaf6ef', color: '#24634f', fontSize: 13, fontWeight: 700 }}>¡Resumen de {periodoBonito(ultimoResumenPagado.periodo)} pagado! 🎉</p>}
              {calendarioAbierto === tarjeta.id && <div style={{ marginTop: 14 }}>
                {(tarjeta.calendario || []).length > 0 && <section style={{ marginBottom: 16, border: '1px solid #dce8e3', borderRadius: 12, padding: 14, background: '#f7faf8' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 12 }}>
                    <div><h4 style={{ margin: 0, color: '#244c40' }}>Abonar resumen</h4><small style={{ color: '#64748b' }}>Elegí el período que querés pagar.</small></div>
                    <label style={{ minWidth: 190, fontSize: 13 }}>Período
                      <select value={periodoPago?.id ?? ''} onChange={e => setPeriodoPagoSeleccionado(actual => ({ ...actual, [tarjeta.id]: e.target.value }))} style={{ display: 'block', width: '100%', marginTop: 5 }}>
                        {[...calendario].sort((a, b) => b.periodo.localeCompare(a.periodo)).map(p => <option key={p.id} value={p.id}>{p.periodo}</option>)}
                      </select>
                    </label>
                  </div>
                  {periodoPago && (() => {
                    const pagosPeriodo = periodoPago.pagos || []
                    const totalPeriodo = totalResumen(tarjeta, periodoPago)
                    const abonadoPeriodo = pagosPeriodo.reduce((s, p) => s + Number(p.importe || 0), 0)
                    const pendientePeriodo = Math.max(0, totalPeriodo - abonadoPeriodo)
                    return <>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                        <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', fontSize: 13 }}><span>Total: <b>{moneda(totalPeriodo)}</b></span><span>Abonado: <b>{moneda(abonadoPeriodo)}</b></span><span>Resta: <b>{moneda(pendientePeriodo)}</b></span></div>
                        {totalPeriodo > 0 && pendientePeriodo <= 0 ? <strong style={{ color: '#24634f' }}>¡Resumen de {periodoBonito(periodoPago.periodo)} pagado! 🎉</strong> : <button type="button" className="add-button" disabled={pendientePeriodo <= 0} onClick={() => abrirPago(tarjeta.id, periodoPago)}><Wallet size={15} /> Abonar {moneda(pendientePeriodo)}</button>}
                      </div>
                      {pagosPeriodo.length > 0 && <div style={{ marginTop: 12 }}><strong style={{ fontSize: 13 }}>Pagos de {periodoPago.periodo}</strong>{pagosPeriodo.map(p => <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, padding: '7px 0', borderTop: '1px solid #e5e7eb', fontSize: 13 }}><span>{fechaBonita(p.fecha)} · {p.cuentaNombre}</span><b>{moneda(p.importe)}</b></div>)}</div>}
                    </>
                  })()}
                </section>}
                <form onSubmit={e => guardarPeriodo(e, tarjeta.id)} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10, alignItems: 'end', marginBottom: 14 }}>
                  <label style={{ fontSize: 13 }}>Período<input type="month" value={formCalendario.periodo} onChange={e => setFormCalendario(a => ({ ...a, periodo: e.target.value }))} required style={{ display: 'block', width: '100%', marginTop: 5 }} /></label>
                  <label style={{ fontSize: 13 }}>Fecha de cierre<input type="date" value={formCalendario.cierre} onChange={e => setFormCalendario(a => ({ ...a, cierre: e.target.value }))} required style={{ display: 'block', width: '100%', marginTop: 5 }} /></label>
                  <label style={{ fontSize: 13 }}>Fecha de vencimiento<input type="date" value={formCalendario.vencimiento} onChange={e => setFormCalendario(a => ({ ...a, vencimiento: e.target.value }))} required style={{ display: 'block', width: '100%', marginTop: 5 }} /></label>
                  <button className="add-button" type="submit">{editandoPeriodo ? 'Actualizar período' : 'Agregar período'}</button>
                  {editandoPeriodo && <button type="button" onClick={() => { setEditandoPeriodo(null); setFormCalendario({ periodo: '', cierre: '', vencimiento: '' }) }}>Cancelar edición</button>}
                </form>
                {(tarjeta.calendario || []).length === 0 ? <p style={{ fontSize: 13, color: '#64748b' }}>Todavía no cargaste fechas. Agregá el período cuando el banco informe el cierre y vencimiento.</p> :
                  <div style={{ display: 'grid', gap: 12 }}>
                    {[...(tarjeta.calendario || [])].sort((a,b) => a.periodo.localeCompare(b.periodo)).map(item => {
                      const pagos = item.pagos || []
                      const abonado = pagos.reduce((s,p) => s + Number(p.importe || 0), 0)
                      const estimado = estimadoAlCierre(tarjeta, item)
                      const total = totalResumen(tarjeta, item)
                      const pendiente = Math.max(0, total - abonado)
                      return <div key={item.id} style={{ border: '1px solid #e5e7eb', borderRadius: 10, padding: 12 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                          <div><strong>{item.periodo}</strong><div style={{ color: '#64748b', fontSize: 13 }}>Cierre: {fechaBonita(item.cierre)} · Vence: {fechaBonita(item.vencimiento)}</div></div>
                          <div style={{ display: 'flex', gap: 7 }}><button type="button" aria-label="Editar período" onClick={() => editarPeriodo(item)}><Pencil size={15} /></button><button type="button" aria-label="Eliminar período" onClick={() => eliminarPeriodo(tarjeta.id, item.id)}><Trash2 size={15} /></button></div>
                        </div>
                        <form onSubmit={e => guardarTotalResumen(e, tarjeta.id, item.id)} style={{ display: 'flex', alignItems: 'end', gap: 9, flexWrap: 'wrap', marginTop: 12 }}>
                          <label style={{ fontSize: 13 }}>Total a saldar<input name="totalResumen" type="number" min="0" step="0.01" defaultValue={item.totalResumen ?? ''} placeholder={estimado.toFixed(2)} required style={{ display: 'block', marginTop: 5 }} /></label>
                          <button type="submit">Guardar total del banco</button>
                        </form>
                        <small style={{ display: 'block', color: '#64748b', marginTop: 5 }}>Estimado por consumos de esta tarjeta hasta el cierre: {moneda(estimado)}. Podés ingresar el total exacto del resumen del banco si incluye impuestos, ajustes u otros conceptos.</small>
                        {total > 0 && <div style={{ marginTop: 10, background: '#f8fafc', borderRadius: 8, padding: 10 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', fontSize: 13 }}><span>Total: <b>{moneda(total)}</b></span><span>Pagado: <b>{moneda(abonado)}</b></span><span>Saldo pendiente: <b>{moneda(pendiente)}</b></span></div>
                          {pendiente <= 0 ? <p style={{ margin: '10px 0 0', padding: '9px 11px', borderRadius: 8, background: '#eaf6ef', color: '#24634f', fontWeight: 700 }}>¡Resumen de {periodoBonito(item.periodo)} pagado! 🎉</p> : <div style={{ height: 7, background: '#e2e8f0', borderRadius: 20, overflow: 'hidden', marginTop: 9 }}><div style={{ height: '100%', width: `${Math.min(100, total ? abonado / total * 100 : 0)}%`, background: '#397b68' }} /></div>}
                        </div>}
                      </div>
                    })}
                  </div>}
              </div>}
            </div>}
            </div>
          </article>
        })}
      </section>
      {tarjetas.length === 0 && <section className="panel empty-state"><CreditCard size={35} /><h3>No hay tarjetas registradas</h3><p>Agregá tu primera tarjeta para comenzar.</p></section>}

      {pagandoPeriodo && <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,.55)', zIndex: 1000, display: 'grid', placeItems: 'center', padding: 18 }}>
        <section className="panel" style={{ width: 'min(520px, 100%)', maxHeight: '90vh', overflowY: 'auto' }}>
          <div className="panel-header"><h3><ReceiptText size={19} style={{ verticalAlign: 'middle', marginRight: 7 }} />Registrar pago del resumen</h3><button type="button" onClick={() => setPagandoPeriodo(null)}><X size={18} /></button></div>
          <p style={{ color: '#64748b', fontSize: 13 }}>Este pago descuenta dinero de la cuenta elegida y actualiza el saldo del resumen. No crea un gasto nuevo ni modifica las compras registradas.</p>
          <form onSubmit={registrarPago} className="card-form">
            <label>Importe abonado<input type="number" min="0.01" max={pagandoPeriodo.pendiente} step="0.01" value={pagoForm.importe} onChange={e => setPagoForm(a => ({ ...a, importe: e.target.value }))} required /></label>
            <label>Cuenta desde la que pagaste<select value={pagoForm.cuentaId} onChange={e => setPagoForm(a => ({ ...a, cuentaId: e.target.value }))} required><option value="">Seleccionar cuenta en pesos</option>{cuentas.filter(c => saldoARS(c) >= 0).map(c => <option key={c.id} value={c.id}>{c.nombre} — {c.entidad || c.tipo} · Disponible {moneda(saldoARS(c))}</option>)}</select></label>
            <label>Fecha del pago<input type="date" value={pagoForm.fecha} onChange={e => setPagoForm(a => ({ ...a, fecha: e.target.value }))} required /></label>
            <label>Nota (opcional)<input value={pagoForm.nota} onChange={e => setPagoForm(a => ({ ...a, nota: e.target.value }))} placeholder="Ej. Pago desde home banking" /></label>
            <div style={{ display: 'flex', gap: 9, flexWrap: 'wrap' }}><button className="add-button" type="submit"><Check size={16} /> Confirmar pago</button><button type="button" onClick={() => setPagandoPeriodo(null)}>Cancelar</button></div>
          </form>
        </section>
      </div>}
      <p style={{ fontSize: 12, color: '#7b8794', marginTop: 18 }}>El pago del resumen se registra como cancelación de deuda: descuenta el saldo de la cuenta y no vuelve a contabilizar las compras como gastos.</p>
    </main>
  )
}
export default Tarjetas
