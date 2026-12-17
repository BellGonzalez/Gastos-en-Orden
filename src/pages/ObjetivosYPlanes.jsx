import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { actualizarSaldoARS, saldoARS } from '../utils/saldosCuentas'
import {
  ArrowDownToLine, ArrowUpFromLine, BadgeDollarSign, CalendarDays,
  Check, CircleHelp, DollarSign, Pencil, PiggyBank, Plus, RefreshCw, Target,
  Trash2, TrendingUp, X
} from 'lucide-react'

const hoy = () => new Date().toISOString().slice(0, 10)
const idNuevo = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
const valorInicial = { objetivos: [], ahorros: [], inversiones: [], dolares: [] }
const clave = uid => `gastosEnOrden_planificacion_v1_${uid || 'local'}`

function leerDatos(uid) {
  try {
    const guardado = localStorage.getItem(clave(uid))
    return guardado ? { ...valorInicial, ...JSON.parse(guardado) } : valorInicial
  } catch {
    return valorInicial
  }
}

const formato = (valor, moneda = 'ARS') => Number(valor || 0).toLocaleString('es-AR', {
  style: 'currency', currency: moneda, minimumFractionDigits: 2, maximumFractionDigits: 2
})
const monedaDe = moneda => moneda === 'ARS' ? 'ARS' : 'USD'
const fechaBonita = fecha => fecha ? new Date(`${fecha}T12:00:00`).toLocaleDateString('es-AR') : 'Sin fecha objetivo'

function mesesRestantes(fecha) {
  if (!fecha) return 0
  const hoyFecha = new Date()
  const objetivo = new Date(`${fecha}T12:00:00`)
  return Math.max(1, (objetivo.getFullYear() - hoyFecha.getFullYear()) * 12 + objetivo.getMonth() - hoyFecha.getMonth())
}

function ObjetivosYPlanes({ usuario, ingresos = [], setIngresos = () => {}, gastos = [], cuentas = [], setCuentas = () => {} }) {
  const { pathname } = useLocation()
  const uid = usuario?.uid || 'local'
  const [datos, setDatos] = useState(() => leerDatos(uid))
  const [formObjetivo, setFormObjetivo] = useState({ nombre: '', moneda: 'ARS', monto: '', aporteMensual: '', fecha: '', nota: '' })
  const [objetivoEditando, setObjetivoEditando] = useState(null)
  const [formAhorro, setFormAhorro] = useState({ nombre: '', moneda: 'ARS', saldoInicial: '', objetivoId: '' })
  const [formInversion, setFormInversion] = useState({ nombre: '', tipo: '', moneda: 'ARS', invertido: '', valorActual: '', fecha: hoy(), nota: '' })
  const [inversionEditando, setInversionEditando] = useState(null)
  const [formDolar, setFormDolar] = useState({ tipo: 'compra', moneda: 'USD', origen: 'blue', cantidad: '', cotizacion: '', fecha: hoy(), nota: '' })
  const [movimientoAhorro, setMovimientoAhorro] = useState(null)
  const [liberacionAhorro, setLiberacionAhorro] = useState(null)
  const [cotizaciones, setCotizaciones] = useState([])
  const [cargandoCotizaciones, setCargandoCotizaciones] = useState(false)
  const [errorCotizaciones, setErrorCotizaciones] = useState('')
  const [refrescarCotizaciones, setRefrescarCotizaciones] = useState(0)

  useEffect(() => {
    try { localStorage.setItem(clave(uid), JSON.stringify(datos)) }
    catch (error) { console.error('No se pudo guardar la planificación:', error) }
  }, [datos, uid])

  const seccion = pathname === '/ahorros' ? 'ahorros'
    : pathname === '/inversiones' ? 'inversiones'
      : pathname === '/dolares' ? 'dolares' : 'objetivos'

  useEffect(() => {
    if (seccion !== 'dolares') return undefined
    const controlador = new AbortController()
    setCargandoCotizaciones(true)
    setErrorCotizaciones('')
    fetch('https://monedapi.ar/api/v2/usd', { signal: controlador.signal })
      .then(respuesta => {
        if (!respuesta.ok) throw new Error(`La API respondió ${respuesta.status}`)
        return respuesta.json()
      })
      .then(datos => {
        if (!Array.isArray(datos)) throw new Error('La API devolvió un formato inesperado.')
        setCotizaciones(datos.filter(item => item.valueType === 'money' && Number.isFinite(item.buy) && Number.isFinite(item.sell)))
      })
      .catch(error => {
        if (error.name !== 'AbortError') setErrorCotizaciones('No pudimos actualizar las cotizaciones. Podés volver a intentar o cargar una referencia manual.')
      })
      .finally(() => { if (!controlador.signal.aborted) setCargandoCotizaciones(false) })
    return () => controlador.abort()
  }, [seccion, refrescarCotizaciones])

  function cotizacionSugerida(origen = formDolar.origen, tipo = formDolar.tipo) {
    const referencia = cotizaciones.find(item => item.origin.toLowerCase() === origen)
    if (!referencia) return ''
    return String(tipo === 'compra' ? referencia.sell : referencia.buy)
  }

  const resumen = useMemo(() => {
    const actualPorObjetivo = Object.fromEntries((datos.objetivos || []).map(o => [String(o.id), 0]))
    ;(datos.ahorros || []).forEach(a => {
      if (a.objetivoId && actualPorObjetivo[String(a.objetivoId)] !== undefined) {
        actualPorObjetivo[String(a.objetivoId)] += Number(a.saldo || 0)
      }
    })
    const posiciones = { ARS: 0, USD: 0 }
    ;(datos.dolares || []).forEach(m => {
      posiciones[m.moneda] = (posiciones[m.moneda] || 0) + (m.tipo === 'compra' ? 1 : -1) * Number(m.cantidad || 0)
    })
    const valorInversion = { ARS: 0, USD: 0 }
    ;(datos.inversiones || []).forEach(i => { valorInversion[i.moneda] = (valorInversion[i.moneda] || 0) + Number(i.valorActual || 0) })
    const mes = hoy().slice(0, 7)
    const ingresoMes = ingresos.filter(i => !i.recurrente && (i.fecha || '').slice(0, 7) === mes).reduce((s, i) => s + Number(i.importe || 0), 0)
    const gastoMes = gastos.filter(g => (g.fecha || '').slice(0, 7) === mes).reduce((s, g) => s + Number(g.monedaOriginal === 'USD' ? g.importeFinalARS ?? g.equivalenteARS ?? 0 : g.importe || 0), 0)
    return { actualPorObjetivo, posiciones, valorInversion, ingresoMes, gastoMes }
  }, [datos, ingresos, gastos])

  function guardarObjetivo(e) {
    e.preventDefault()
    const monto = Number(formObjetivo.monto)
    if (!formObjetivo.nombre.trim() || !Number.isFinite(monto) || monto <= 0) return
    const objetivo = {
      ...formObjetivo, nombre: formObjetivo.nombre.trim(), nota: formObjetivo.nota.trim(),
      monto, aporteMensual: Math.max(0, Number(formObjetivo.aporteMensual || 0)),
      id: objetivoEditando || idNuevo()
    }
    setDatos(d => ({ ...d, objetivos: objetivoEditando
      ? d.objetivos.map(o => o.id === objetivoEditando ? objetivo : o)
      : [...d.objetivos, objetivo] }))
    setFormObjetivo({ nombre: '', moneda: 'ARS', monto: '', aporteMensual: '', fecha: '', nota: '' })
    setObjetivoEditando(null)
  }

  function editarObjetivo(objetivo) {
    setObjetivoEditando(objetivo.id)
    setFormObjetivo({ ...objetivo, monto: String(objetivo.monto), aporteMensual: String(objetivo.aporteMensual || '') })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function borrarObjetivo(id) {
    if (!window.confirm('¿Eliminar este objetivo? Los fondos asociados quedarán sin objetivo.')) return
    setDatos(d => ({ ...d, objetivos: d.objetivos.filter(o => o.id !== id), ahorros: d.ahorros.map(a => a.objetivoId === id ? { ...a, objetivoId: '' } : a) }))
  }

  function crearAhorro(e) {
    e.preventDefault()
    const saldo = Number(formAhorro.saldoInicial || 0)
    if (!formAhorro.nombre.trim() || !Number.isFinite(saldo) || saldo < 0) return
    const objetivo = datos.objetivos.find(o => String(o.id) === String(formAhorro.objetivoId))
    if (objetivo && objetivo.moneda !== formAhorro.moneda) return window.alert('El fondo y el objetivo deben usar la misma moneda.')
    setDatos(d => ({ ...d, ahorros: [...d.ahorros, {
      id: idNuevo(), nombre: formAhorro.nombre.trim(), moneda: formAhorro.moneda,
      saldo, objetivoId: formAhorro.objetivoId || '', movimientos: saldo ? [{ id: idNuevo(), tipo: 'aporte inicial', importe: saldo, fecha: hoy(), nota: 'Saldo inicial' }] : []
    }] }))
    setFormAhorro({ nombre: '', moneda: 'ARS', saldoInicial: '', objetivoId: '' })
  }

  function guardarMovimientoAhorro(e) {
    e.preventDefault()
    const { ahorroId, tipo, importe, nota } = movimientoAhorro || {}
    const monto = Number(importe)
    const ahorro = datos.ahorros.find(a => a.id === ahorroId)
    if (!ahorro || !Number.isFinite(monto) || monto <= 0) return
    if (tipo === 'retiro' && monto > Number(ahorro.saldo || 0)) return window.alert('El retiro supera el saldo de este fondo.')
    const delta = tipo === 'retiro' ? -monto : monto
    setDatos(d => ({ ...d, ahorros: d.ahorros.map(a => a.id !== ahorroId ? a : {
      ...a, saldo: Math.max(0, Number(a.saldo || 0) + delta),
      movimientos: [{ id: idNuevo(), tipo, importe: monto, fecha: hoy(), nota: (nota || '').trim() }, ...(a.movimientos || [])]
    }) }))
    setMovimientoAhorro(null)
  }

  function borrarAhorro(id) {
    if (!window.confirm('¿Eliminar este fondo y su historial de seguimiento?')) return
    setDatos(d => ({ ...d, ahorros: d.ahorros.filter(a => a.id !== id) }))
  }

  function liberarAhorroACuenta(e) {
    e.preventDefault()
    const { ahorroId, importe, cuentaId, nota } = liberacionAhorro || {}
    const ahorro = datos.ahorros.find(a => String(a.id) === String(ahorroId))
    const cuenta = cuentas.find(c => String(c.id) === String(cuentaId))
    const monto = Number(importe)
    if (!ahorro || !cuenta || !Number.isFinite(monto) || monto <= 0) return
    if (ahorro.moneda !== 'ARS') return window.alert('Los ingresos del proyecto actualmente se registran en pesos (ARS).')
    if (monto > Number(ahorro.saldo || 0)) return window.alert('El importe supera el saldo disponible del fondo.')

    const ingreso = {
      id: idNuevo(), concepto: `Ahorro liberado · ${ahorro.nombre}`, importe: monto,
      fecha: hoy(), tipo: 'Extraordinario', cuenta: cuenta.nombre, cuentaId: cuenta.id,
      titular: cuenta.titular || '', recurrente: false, origen: 'ahorro-liberado',
      ahorroId: ahorro.id, descripcion: `Liberación desde el fondo “${ahorro.nombre}”${nota?.trim() ? ` · ${nota.trim()}` : ''}`
    }
    setCuentas(lista => lista.map(c => String(c.id) === String(cuenta.id) ? actualizarSaldoARS(c, monto) : c))
    setIngresos(lista => [...lista, ingreso])
    setDatos(d => ({ ...d, ahorros: d.ahorros.map(a => a.id !== ahorro.id ? a : {
      ...a, saldo: Math.max(0, Number(a.saldo || 0) - monto),
      movimientos: [{ id: idNuevo(), tipo: 'liberación a cuenta', importe: monto, fecha: hoy(), nota: `A ${cuenta.nombre}${nota?.trim() ? ` · ${nota.trim()}` : ''}` }, ...(a.movimientos || [])]
    }) }))
    setLiberacionAhorro(null)
  }

  function guardarInversion(e) {
    e.preventDefault()
    const invertido = Number(formInversion.invertido)
    const valorActual = Number(formInversion.valorActual)
    if (!formInversion.nombre.trim() || !Number.isFinite(invertido) || invertido < 0 || !Number.isFinite(valorActual) || valorActual < 0) return
    const inversion = { ...formInversion, nombre: formInversion.nombre.trim(), tipo: formInversion.tipo.trim(), nota: formInversion.nota.trim(), invertido, valorActual, id: inversionEditando || idNuevo() }
    setDatos(d => ({ ...d, inversiones: inversionEditando
      ? d.inversiones.map(i => i.id === inversionEditando ? inversion : i)
      : [...d.inversiones, inversion] }))
    setFormInversion({ nombre: '', tipo: '', moneda: 'ARS', invertido: '', valorActual: '', fecha: hoy(), nota: '' })
    setInversionEditando(null)
  }

  function editarInversion(inversion) {
    setInversionEditando(inversion.id)
    setFormInversion({ ...inversion, invertido: String(inversion.invertido), valorActual: String(inversion.valorActual) })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function borrarInversion(id) {
    if (!window.confirm('¿Eliminar este registro de inversión?')) return
    setDatos(d => ({ ...d, inversiones: d.inversiones.filter(i => i.id !== id) }))
  }

  function guardarDolar(e) {
    e.preventDefault()
    const cantidad = Number(formDolar.cantidad)
    const cotizacion = Number(formDolar.cotizacion || cotizacionSugerida())
    if (!Number.isFinite(cantidad) || cantidad <= 0 || !Number.isFinite(cotizacion) || cotizacion <= 0) return
    const tenencia = resumen.posiciones[formDolar.moneda] || 0
    if (formDolar.tipo === 'venta' && cantidad > tenencia + 0.00000001) return window.alert('La venta supera la tenencia registrada.')
    const referencia = cotizaciones.find(item => item.origin.toLowerCase() === formDolar.origen)
    setDatos(d => ({ ...d, dolares: [{ ...formDolar, origenNombre: referencia?.name || '', id: idNuevo(), cantidad, cotizacion, fechaCotizacion: referencia?.lastScrapedAt || null, nota: formDolar.nota.trim() }, ...d.dolares] }))
    setFormDolar({ tipo: 'compra', moneda: 'USD', origen: 'blue', cantidad: '', cotizacion: '', fecha: hoy(), nota: '' })
  }

  function borrarDolar(movimiento) {
    const movimientosRestantes = datos.dolares.filter(m => m.id !== movimiento.id)
    const tenenciaRestante = movimientosRestantes.filter(m => m.moneda === movimiento.moneda).reduce((s, m) => s + (m.tipo === 'compra' ? 1 : -1) * Number(m.cantidad || 0), 0)
    if (tenenciaRestante < -0.00000001) return window.alert('No se puede borrar: las ventas registradas dependen de esta compra.')
    setDatos(d => ({ ...d, dolares: movimientosRestantes }))
  }

  const titulo = seccion === 'ahorros' ? 'Ahorros' : seccion === 'inversiones' ? 'Inversiones' : seccion === 'dolares' ? 'Dólares' : 'Objetivos y planes'
  const descripcion = seccion === 'ahorros' ? 'Organizá fondos y seguí aportes y retiros.'
    : seccion === 'inversiones' ? 'Llevá el seguimiento de tus inversiones y su valuación actual.'
      : seccion === 'dolares' ? 'Registrá compras y ventas de USD y USDT con su cotización.'
        : 'Definí objetivos, seguí tu avance y proyectá cuánto necesitás apartar.'
  const tabs = [
    { to: '/objetivos-y-planes', label: 'Objetivos y planes', icon: Target },
    { to: '/ahorros', label: 'Ahorros', icon: PiggyBank },
    { to: '/inversiones', label: 'Inversiones', icon: TrendingUp },
    { to: '/dolares', label: 'Dólares', icon: DollarSign }
  ]

  return (
    <main className="main-content">
      <header className="topbar">
        <div><h1>{titulo}</h1><p>{descripcion}</p></div>
      </header>

      <nav aria-label="Secciones de planificación" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', margin: '20px 0' }}>
        {tabs.map(({ to, label, icon: Icon }) => <Link key={to} to={to} style={{ display: 'inline-flex', alignItems: 'center', gap: 7, padding: '10px 14px', borderRadius: 8, background: pathname === to ? '#285b47' : '#fff', color: pathname === to ? '#fff' : '#3b4b58', border: '1px solid #e1e6ea', textDecoration: 'none', fontSize: 13, fontWeight: 600 }}><Icon size={16} />{label}</Link>)}
      </nav>

      <div style={{ display: 'flex', gap: 9, alignItems: 'center', padding: '11px 14px', borderRadius: 8, background: '#eef4f0', color: '#52665b', fontSize: 12, marginBottom: 20 }}>
        <CircleHelp size={17} /><span>{seccion === 'ahorros' ? 'El seguimiento se guarda en este dispositivo. Al liberar un fondo en ARS, se actualiza la cuenta elegida y se registra en Ingresos.' : 'Este seguimiento se guarda en este dispositivo y no modifica los saldos de tus cuentas.'}</span>
      </div>

      {seccion === 'objetivos' && <>
        <section className="summary-grid" style={{ marginBottom: 22 }}>
          <article className="summary-card"><span>Objetivos activos</span><h2>{datos.objetivos.length}</h2><small>Planes de ahorro en curso</small></article>
          <article className="summary-card"><span>Fondos de ahorro</span><h2>{datos.ahorros.length}</h2><small>En ARS y USD por separado</small></article>
          <article className="summary-card"><span>Inversiones registradas</span><h2>{datos.inversiones.length}</h2><small>Registros de seguimiento</small></article>
          <article className="summary-card"><span>Tenencia en USD / USDT</span><h2>{formato(resumen.posiciones.USD, 'USD')}</h2><small>USDT: {Number(resumen.posiciones.USDT || 0).toLocaleString('es-AR', { maximumFractionDigits: 4 })}</small></article>
        </section>
        <section className="panel">
          <div className="panel-header"><h3><Target size={18} style={{ verticalAlign: 'middle', marginRight: 7 }} />Tus objetivos</h3><Link to="/ahorros" style={{ color: '#285b47', fontSize: 13 }}>Ver fondos de ahorro</Link></div>
          {datos.objetivos.length === 0 ? <div className="empty-state"><span>◎</span><h3>Todavía no creaste un objetivo</h3><p>Empezá con algo que quieras alcanzar y definí cuánto necesitás y para cuándo.</p></div> :
            <div style={{ display: 'grid', gap: 12 }}>{datos.objetivos.map(o => {
              const acumulado = resumen.actualPorObjetivo[String(o.id)] || 0
              const porcentaje = Math.min(100, o.monto ? acumulado / o.monto * 100 : 0)
              const faltante = Math.max(0, o.monto - acumulado)
              const mensualSugerido = faltante / mesesRestantes(o.fecha)
              return <article key={o.id} style={{ border: '1px solid #e5e9ed', borderRadius: 10, padding: 16 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                  <div><strong>{o.nombre}</strong><div style={{ color: '#718096', fontSize: 12, marginTop: 4 }}>{o.fecha ? `Objetivo: ${fechaBonita(o.fecha)}` : 'Sin fecha objetivo'}{o.nota ? ` · ${o.nota}` : ''}</div></div>
                  <div style={{ display: 'flex', gap: 7, alignItems: 'start' }}><button type="button" onClick={() => editarObjetivo(o)} aria-label={`Editar ${o.nombre}`}><Pencil size={16} /></button><button type="button" onClick={() => borrarObjetivo(o.id)} aria-label={`Eliminar ${o.nombre}`}><Trash2 size={16} /></button></div>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, margin: '13px 0 7px', fontSize: 13 }}><span>{formato(acumulado, monedaDe(o.moneda))} ahorrados</span><strong>{formato(o.monto, monedaDe(o.moneda))}</strong></div>
                <div style={{ height: 9, background: '#edf1f4', borderRadius: 20, overflow: 'hidden' }}><div style={{ width: `${porcentaje}%`, height: '100%', background: porcentaje >= 100 ? '#2c7655' : '#65a98a', borderRadius: 20 }} /></div>
                <small style={{ display: 'block', color: '#718096', marginTop: 7 }}>{faltante > 0 ? `${porcentaje.toFixed(0)}% · Faltan ${formato(faltante, monedaDe(o.moneda))} · Aporte orientativo ${formato(mensualSugerido, monedaDe(o.moneda))}/mes${o.aporteMensual > 0 ? ` · Tu plan: ${formato(o.aporteMensual, monedaDe(o.moneda))}/mes` : ''}` : 'Objetivo alcanzado'}</small>
              </article>
            })}</div>}
        </section>
        <section className="content-grid" style={{ marginTop: 0 }}>
          <article className="panel"><h3 style={{ marginBottom: 10 }}>Margen registrado este mes</h3><strong style={{ fontSize: 24 }}>{formato(resumen.ingresoMes - resumen.gastoMes)}</strong><p style={{ color: '#718096', fontSize: 12, marginTop: 7 }}>Ingresos registrados menos gastos registrados en {hoy().slice(0, 7)}. Es una referencia y no descuenta compromisos futuros.</p></article>
          <article className="panel"><h3 style={{ marginBottom: 10 }}>Empezá por un objetivo</h3><p style={{ color: '#718096', fontSize: 13, marginBottom: 14 }}>Definí el monto y el plazo. Los fondos de ahorro vinculados actualizan el progreso automáticamente.</p><a href="#form-objetivo" className="add-button" style={{ display: 'inline-flex', color: '#fff', textDecoration: 'none' }}>Crear objetivo</a></article>
        </section>
        <section className="panel" id="form-objetivo">
          <div className="panel-header"><h3>{objetivoEditando ? 'Editar objetivo' : 'Nuevo objetivo'}</h3>{objetivoEditando && <button type="button" onClick={() => { setObjetivoEditando(null); setFormObjetivo({ nombre: '', moneda: 'ARS', monto: '', aporteMensual: '', fecha: '', nota: '' }) }}><X size={15} /> Cancelar</button>}</div>
          <form onSubmit={guardarObjetivo} className="card-form">
            <label>¿Qué querés alcanzar?<input required maxLength={80} value={formObjetivo.nombre} onChange={e => setFormObjetivo(f => ({ ...f, nombre: e.target.value }))} placeholder="Ej. Fondo de emergencia" /></label>
            <label>Monto objetivo<input required type="number" min="0.01" step="0.01" value={formObjetivo.monto} onChange={e => setFormObjetivo(f => ({ ...f, monto: e.target.value }))} /></label>
            <label>Moneda<select value={formObjetivo.moneda} onChange={e => setFormObjetivo(f => ({ ...f, moneda: e.target.value }))}><option value="ARS">Pesos (ARS)</option><option value="USD">Dólares (USD)</option></select></label>
            <label>Fecha deseada<input type="date" min={hoy()} value={formObjetivo.fecha} onChange={e => setFormObjetivo(f => ({ ...f, fecha: e.target.value }))} /></label>
            <label>Aporte mensual que planeás<input type="number" min="0" step="0.01" value={formObjetivo.aporteMensual} onChange={e => setFormObjetivo(f => ({ ...f, aporteMensual: e.target.value }))} /></label>
            <label>Nota (opcional)<input maxLength={160} value={formObjetivo.nota} onChange={e => setFormObjetivo(f => ({ ...f, nota: e.target.value }))} placeholder="Un detalle para recordar" /></label>
            <button className="add-button" type="submit"><Check size={16} />{objetivoEditando ? 'Guardar cambios' : 'Crear objetivo'}</button>
          </form>
        </section>
      </>}

      {seccion === 'ahorros' && <>
        <section className="panel">
          <div className="panel-header"><h3><PiggyBank size={18} style={{ verticalAlign: 'middle', marginRight: 7 }} />Crear fondo de ahorro</h3></div>
          <form onSubmit={crearAhorro} className="card-form">
            <label>Nombre del fondo<input required maxLength={70} value={formAhorro.nombre} onChange={e => setFormAhorro(f => ({ ...f, nombre: e.target.value }))} placeholder="Ej. Emergencias" /></label>
            <label>Moneda<select value={formAhorro.moneda} onChange={e => setFormAhorro(f => ({ ...f, moneda: e.target.value, objetivoId: '' }))}><option value="ARS">Pesos (ARS)</option><option value="USD">Dólares (USD)</option></select></label>
            <label>Saldo inicial (opcional)<input type="number" min="0" step="0.01" value={formAhorro.saldoInicial} onChange={e => setFormAhorro(f => ({ ...f, saldoInicial: e.target.value }))} /></label>
            <label>Vincular a un objetivo<select value={formAhorro.objetivoId} onChange={e => setFormAhorro(f => ({ ...f, objetivoId: e.target.value }))}><option value="">Sin objetivo</option>{datos.objetivos.filter(o => o.moneda === formAhorro.moneda).map(o => <option key={o.id} value={o.id}>{o.nombre}</option>)}</select></label>
            <button className="add-button" type="submit"><Plus size={16} />Crear fondo</button>
          </form>
        </section>
        <section className="summary-grid" style={{ marginBottom: 18 }}>
          {['ARS', 'USD'].map(moneda => <article className="summary-card" key={moneda}><span>Total en fondos · {moneda}</span><h2>{formato(datos.ahorros.filter(a => a.moneda === moneda).reduce((s, a) => s + Number(a.saldo || 0), 0), moneda)}</h2><small>No se convierte entre monedas</small></article>)}
        </section>
        <section className="panel"><div className="panel-header"><h3>Mis fondos</h3></div>
          {datos.ahorros.length === 0 ? <div className="empty-state"><span>◎</span><h3>Aún no hay fondos</h3><p>Creá un fondo y registrá sus aportes o retiros.</p></div> : <div style={{ display: 'grid', gap: 12 }}>{datos.ahorros.map(a => {
            const objetivo = datos.objetivos.find(o => String(o.id) === String(a.objetivoId))
            return <article key={a.id} style={{ border: '1px solid #e5e9ed', borderRadius: 10, padding: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}><div><strong>{a.nombre}</strong><div style={{ color: '#718096', fontSize: 12, marginTop: 4 }}>{objetivo ? `Objetivo: ${objetivo.nombre}` : 'Fondo independiente'} · {a.moneda}</div>{a.moneda !== 'ARS' && <small style={{ display: 'block', color: '#718096', marginTop: 4 }}>La liberación a Ingresos está disponible para fondos en pesos (ARS).</small>}</div><strong style={{ fontSize: 20 }}>{formato(a.saldo, a.moneda)}</strong></div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 13 }}><button type="button" className="add-button" onClick={() => setMovimientoAhorro({ ahorroId: a.id, tipo: 'aporte', importe: '', nota: '' })}><ArrowDownToLine size={16} />Registrar aporte</button><button type="button" onClick={() => setMovimientoAhorro({ ahorroId: a.id, tipo: 'retiro', importe: '', nota: '' })}><ArrowUpFromLine size={16} />Registrar retiro</button>{a.moneda === 'ARS' && <button type="button" onClick={() => setLiberacionAhorro({ ahorroId: a.id, importe: '', cuentaId: '', nota: '' })}><ArrowUpFromLine size={16} />Liberar a cuenta</button>}<button type="button" onClick={() => borrarAhorro(a.id)} aria-label={`Eliminar fondo ${a.nombre}`}><Trash2 size={16} /></button></div>
              {liberacionAhorro?.ahorroId === a.id && <form onSubmit={liberarAhorroACuenta} className="card-form" style={{ marginTop: 13, paddingTop: 13, borderTop: '1px solid #e5e9ed' }}>
                <label>Importe a liberar<input required type="number" min="0.01" step="0.01" max={a.saldo} value={liberacionAhorro.importe} onChange={e => setLiberacionAhorro(f => ({ ...f, importe: e.target.value }))} /></label>
                <label>Cuenta de destino<select required value={liberacionAhorro.cuentaId} onChange={e => setLiberacionAhorro(f => ({ ...f, cuentaId: e.target.value }))}><option value="">Elegir cuenta</option>{cuentas.map(c => <option key={c.id} value={c.id}>{c.nombre} · {formato(saldoARS(c), 'ARS')} disponible</option>)}</select></label>
                <label>Nota (opcional)<input maxLength={100} value={liberacionAhorro.nota} onChange={e => setLiberacionAhorro(f => ({ ...f, nota: e.target.value }))} placeholder="Ej. Completar el pago de la tarjeta" /></label>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}><button className="add-button" type="submit" disabled={cuentas.length === 0}><Check size={15} />Liberar e ingresar</button><button type="button" onClick={() => setLiberacionAhorro(null)}>Cancelar</button>{cuentas.length === 0 && <small style={{ color: '#a33c37' }}>Primero agregá una cuenta en <Link to="/billeteras">Cuentas y billeteras</Link>.</small>}</div>
                <small style={{ gridColumn: '1 / -1', color: '#64748b' }}>Se descontará del fondo y el importe se sumará a la cuenta y a Ingresos.</small>
              </form>}
              {movimientoAhorro?.ahorroId === a.id && <form onSubmit={guardarMovimientoAhorro} className="card-form" style={{ marginTop: 13, paddingTop: 13, borderTop: '1px solid #e5e9ed' }}><label>Movimiento<select value={movimientoAhorro.tipo} onChange={e => setMovimientoAhorro(m => ({ ...m, tipo: e.target.value }))}><option value="aporte">Aporte</option><option value="retiro">Retiro</option></select></label><label>Importe<input required type="number" min="0.01" step="0.01" max={movimientoAhorro.tipo === 'retiro' ? a.saldo : undefined} value={movimientoAhorro.importe} onChange={e => setMovimientoAhorro(m => ({ ...m, importe: e.target.value }))} /></label><label>Nota<input maxLength={100} value={movimientoAhorro.nota} onChange={e => setMovimientoAhorro(m => ({ ...m, nota: e.target.value }))} /></label><button className="add-button" type="submit"><Check size={15} />Guardar</button><button type="button" onClick={() => setMovimientoAhorro(null)}>Cancelar</button></form>}
              {(a.movimientos || []).length > 0 && <details style={{ marginTop: 12 }}><summary style={{ cursor: 'pointer', color: '#526473', fontSize: 12 }}>Ver movimientos ({a.movimientos.length})</summary><div style={{ display: 'grid', gap: 6, marginTop: 9 }}>{a.movimientos.slice(0, 8).map(m => { const esSalida = m.tipo === 'retiro' || m.tipo === 'liberación a cuenta'; return <div key={m.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, color: '#64748b', fontSize: 12 }}><span>{fechaBonita(m.fecha)} · {m.nota || m.tipo}</span><strong style={{ color: esSalida ? '#a33c37' : '#285b47' }}>{esSalida ? '−' : '+'}{formato(m.importe, a.moneda)}</strong></div> })}</div></details>}
            </article>
          })}</div>}
        </section>
      </>}

      {seccion === 'inversiones' && <>
        <section className="panel"><div className="panel-header"><h3><TrendingUp size={18} style={{ verticalAlign: 'middle', marginRight: 7 }} />{inversionEditando ? 'Editar inversión' : 'Registrar inversión'}</h3>{inversionEditando && <button type="button" onClick={() => { setInversionEditando(null); setFormInversion({ nombre: '', tipo: '', moneda: 'ARS', invertido: '', valorActual: '', fecha: hoy(), nota: '' }) }}><X size={15} />Cancelar</button>}</div>
          <form onSubmit={guardarInversion} className="card-form">
            <label>Nombre<input required maxLength={80} value={formInversion.nombre} onChange={e => setFormInversion(f => ({ ...f, nombre: e.target.value }))} placeholder="Ej. Fondo común de inversión" /></label>
            <label>Tipo / entidad<input maxLength={60} value={formInversion.tipo} onChange={e => setFormInversion(f => ({ ...f, tipo: e.target.value }))} placeholder="Ej. FCI, bono, plazo fijo" /></label>
            <label>Moneda de valuación<select value={formInversion.moneda} onChange={e => setFormInversion(f => ({ ...f, moneda: e.target.value }))}><option value="ARS">Pesos (ARS)</option><option value="USD">Dólares (USD)</option></select></label>
            <label>Importe invertido<input required type="number" min="0" step="0.01" value={formInversion.invertido} onChange={e => setFormInversion(f => ({ ...f, invertido: e.target.value }))} /></label>
            <label>Valuación actual<input required type="number" min="0" step="0.01" value={formInversion.valorActual} onChange={e => setFormInversion(f => ({ ...f, valorActual: e.target.value }))} /></label>
            <label>Fecha de actualización<input type="date" max={hoy()} value={formInversion.fecha} onChange={e => setFormInversion(f => ({ ...f, fecha: e.target.value }))} /></label>
            <label>Nota (opcional)<input maxLength={160} value={formInversion.nota} onChange={e => setFormInversion(f => ({ ...f, nota: e.target.value }))} /></label>
            <button className="add-button" type="submit"><Check size={16} />{inversionEditando ? 'Guardar cambios' : 'Agregar inversión'}</button>
          </form>
        </section>
        <section className="summary-grid" style={{ marginBottom: 18 }}>{['ARS', 'USD'].map(moneda => <article className="summary-card" key={moneda}><span>Valuación actual · {moneda}</span><h2>{formato(resumen.valorInversion[moneda], moneda)}</h2><small>{datos.inversiones.filter(i => i.moneda === moneda).length} registro(s)</small></article>)}</section>
        <section className="panel"><div className="panel-header"><h3>Mis inversiones</h3></div>
          {datos.inversiones.length === 0 ? <div className="empty-state"><span>↗</span><h3>No hay inversiones registradas</h3><p>Agregá una inversión para seguir su evolución.</p></div> : <div style={{ display: 'grid', gap: 10 }}>{datos.inversiones.map(i => {
            const diferencia = Number(i.valorActual || 0) - Number(i.invertido || 0)
            return <article key={i.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 14, flexWrap: 'wrap', border: '1px solid #e5e9ed', borderRadius: 10, padding: 15 }}>
              <div><strong>{i.nombre}</strong><div style={{ color: '#718096', fontSize: 12, marginTop: 4 }}>{[i.tipo, i.fecha ? `Actualizado ${fechaBonita(i.fecha)}` : ''].filter(Boolean).join(' · ')}{i.nota ? ` · ${i.nota}` : ''}</div><small style={{ color: diferencia >= 0 ? '#28724f' : '#a33c37' }}>Variación: {diferencia >= 0 ? '+' : ''}{formato(diferencia, i.moneda)}</small></div>
              <div style={{ textAlign: 'right' }}><small style={{ color: '#718096' }}>Invertido: {formato(i.invertido, i.moneda)}</small><strong style={{ display: 'block', fontSize: 18 }}>{formato(i.valorActual, i.moneda)}</strong><div style={{ display: 'flex', gap: 7, justifyContent: 'end', marginTop: 6 }}><button type="button" onClick={() => editarInversion(i)} aria-label={`Editar ${i.nombre}`}><Pencil size={15} /></button><button type="button" onClick={() => borrarInversion(i.id)} aria-label={`Eliminar ${i.nombre}`}><Trash2 size={15} /></button></div></div>
            </article>
          })}</div>}
        </section>
      </>}

      {seccion === 'dolares' && <>
        <section className="panel">
          <div className="panel-header" style={{ gap: 12, flexWrap: 'wrap' }}>
            <div><h3><BadgeDollarSign size={18} style={{ verticalAlign: 'middle', marginRight: 7 }} />Cotizaciones actuales del dólar</h3><small style={{ color: '#718096' }}>Compra y venta en pesos, según cada mercado.</small></div>
            <button type="button" onClick={() => setRefrescarCotizaciones(v => v + 1)} disabled={cargandoCotizaciones}><RefreshCw size={15} />{cargandoCotizaciones ? 'Actualizando…' : 'Actualizar'}</button>
          </div>
          {errorCotizaciones && <p role="alert" style={{ color: '#a33c37', fontSize: 13, marginBottom: 12 }}>{errorCotizaciones}</p>}
          {cotizaciones.length > 0
            ? <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 10 }}>
                {cotizaciones.map(c => <article key={c.origin} style={{ padding: 14, border: '1px solid #e5e9ed', borderRadius: 9 }}>
                  <strong>{c.name}</strong><small style={{ display: 'block', color: '#718096', marginTop: 3 }}>{c.origin}</small>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 12 }}>
                    <div><small style={{ color: '#718096' }}>Compra</small><strong style={{ display: 'block' }}>{formato(c.buy, 'ARS')}</strong></div>
                    <div><small style={{ color: '#718096' }}>Venta</small><strong style={{ display: 'block' }}>{formato(c.sell, 'ARS')}</strong></div>
                  </div>
                  <small style={{ display: 'block', color: c.change?.percent > 0 ? '#28724f' : c.change?.percent < 0 ? '#a33c37' : '#718096', marginTop: 9 }}>
                    {c.change == null ? 'Variación diaria sin dato' : `Variación diaria: ${c.change.percent > 0 ? '+' : ''}${c.change.percent}%`}
                  </small>
                  <small style={{ display: 'block', color: '#87939e', marginTop: 3 }}>Actualizada: {c.lastScrapedAt ? new Date(c.lastScrapedAt).toLocaleString('es-AR') : '—'}</small>
                </article>)}
              </div>
            : !cargandoCotizaciones && !errorCotizaciones && <p style={{ color: '#718096', fontSize: 13 }}>Todavía no hay cotizaciones para mostrar.</p>}
        </section>
        <section className="panel"><div className="panel-header"><h3><BadgeDollarSign size={18} style={{ verticalAlign: 'middle', marginRight: 7 }} />Registrar operación</h3></div>
          <form onSubmit={guardarDolar} className="card-form">
            <label>Operación<select value={formDolar.tipo} onChange={e => setFormDolar(f => ({ ...f, tipo: e.target.value, cotizacion: cotizacionSugerida(f.origen, e.target.value) || f.cotizacion }))}><option value="compra">Compro dólares</option><option value="venta">Vendo dólares</option></select></label>
            <label>Activo<select value={formDolar.moneda} onChange={e => setFormDolar(f => ({ ...f, moneda: e.target.value }))}><option value="USD">Dólar (USD)</option><option value="USDT">Dólar cripto (USDT)</option></select></label>
            <label>Mercado de referencia<select value={formDolar.origen} onChange={e => setFormDolar(f => ({ ...f, origen: e.target.value, cotizacion: cotizacionSugerida(e.target.value, f.tipo) || f.cotizacion }))}>{cotizaciones.map(c => <option key={c.origin} value={c.origin.toLowerCase()}>{c.name}</option>)}{cotizaciones.length === 0 && <option value="blue">Dólar Blue</option>}</select></label>
            <label>Cantidad<input required type="number" min="0.0001" step="0.0001" max={formDolar.tipo === 'venta' ? resumen.posiciones[formDolar.moneda] : undefined} value={formDolar.cantidad} onChange={e => setFormDolar(f => ({ ...f, cantidad: e.target.value }))} /></label>
            <label>Cotización de referencia (ARS por unidad)<input required type="number" min="0.01" step="0.01" value={formDolar.cotizacion || cotizacionSugerida()} onChange={e => setFormDolar(f => ({ ...f, cotizacion: e.target.value }))} /><small>{formDolar.tipo === 'compra' ? 'Se sugiere el precio de venta del mercado seleccionado.' : 'Se sugiere el precio de compra del mercado seleccionado.'} Podés editarlo.</small></label>
            <label>Fecha<input required type="date" max={hoy()} value={formDolar.fecha} onChange={e => setFormDolar(f => ({ ...f, fecha: e.target.value }))} /></label>
            <label>Nota / fuente (opcional)<input maxLength={120} value={formDolar.nota} onChange={e => setFormDolar(f => ({ ...f, nota: e.target.value }))} placeholder="Ej. banco, cotización consultada" /></label>
            <button type="submit" className="add-button"><Plus size={16} />Guardar operación</button>
          </form>
        </section>
        <section className="summary-grid" style={{ marginBottom: 18 }}>{['USD', 'USDT'].map(moneda => <article className="summary-card" key={moneda}><span>Tenencia · {moneda}</span><h2>{Number(resumen.posiciones[moneda] || 0).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 4 })} {moneda}</h2><small>Compras menos ventas registradas</small></article>)}</section>
        <section className="panel"><div className="panel-header"><h3>Historial de operaciones</h3></div>
          {datos.dolares.length === 0 ? <div className="empty-state"><span>$</span><h3>Sin operaciones todavía</h3><p>Registrá una compra para comenzar a ver tu tenencia.</p></div> : <div style={{ overflowX: 'auto' }}><table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 570 }}><thead><tr style={{ textAlign: 'left', color: '#718096', fontSize: 12, borderBottom: '1px solid #e5e9ed' }}>{['Fecha', 'Operación', 'Cantidad', 'Cotización', 'Equivalente ARS', ''].map(t => <th key={t} style={{ padding: 10 }}>{t}</th>)}</tr></thead><tbody>{datos.dolares.map(m => <tr key={m.id} style={{ borderBottom: '1px solid #edf1f4' }}><td style={{ padding: 10 }}>{fechaBonita(m.fecha)}</td><td style={{ padding: 10 }}><strong>{m.tipo === 'compra' ? 'Compra' : 'Venta'} {m.moneda}</strong>{m.origenNombre && <small style={{ display: 'block', color: '#718096' }}>{m.origenNombre}</small>}{m.nota && <small style={{ display: 'block', color: '#718096' }}>{m.nota}</small>}</td><td style={{ padding: 10 }}>{Number(m.cantidad).toLocaleString('es-AR', { maximumFractionDigits: 4 })}</td><td style={{ padding: 10 }}>{formato(m.cotizacion, 'ARS')}</td><td style={{ padding: 10 }}>{formato(m.cantidad * m.cotizacion, 'ARS')}</td><td style={{ padding: 10 }}><button type="button" onClick={() => borrarDolar(m)} aria-label="Eliminar operación"><Trash2 size={15} /></button></td></tr>)}</tbody></table></div>}
        </section>
      </>}

      <p style={{ display: 'flex', alignItems: 'center', gap: 7, margin: '14px 4px', color: '#718096', fontSize: 11 }}><CalendarDays size={14} />Las cotizaciones son referencias públicas; cada operación guarda el mercado y el valor usado.</p>
    </main>
  )
}

export default ObjetivosYPlanes
