import { useMemo, useState } from 'react'
import { actualizarSaldoARS } from '../utils/saldosCuentas.js'
import { Plus, Wallet, Pencil, Trash2, X, Check, Bell, Repeat } from 'lucide-react'

const inicial = {
  concepto: '', importe: '', fecha: new Date().toISOString().slice(0, 10),
  tipo: 'Fijo', cuenta: '', cuentaId: '', titular: '', descripcion: '',
  recurrente: false, modalidad: 'automatico', diaCobro: '1'
}

const moneda = (valor, divisa = 'ARS') => Number(valor || 0).toLocaleString('es-AR', {
  style: 'currency', currency: divisa, maximumFractionDigits: 2
})

function Ingresos({ ingresos = [], setIngresos = () => {}, cuentas = [], setCuentas = () => {}, personas = [] }) {
  const [formulario, setFormulario] = useState(inicial)
  const [mostrar, setMostrar] = useState(false)
  const [editando, setEditando] = useState(null)
  const [mes, setMes] = useState(new Date().toISOString().slice(0, 7))

  // Las plantillas recurrentes no son cobros: solo contamos movimientos efectivamente registrados.
  const delMes = useMemo(() => ingresos.filter(i => !i.recurrente && (i.fecha || '').slice(0, 7) === mes), [ingresos, mes])
  const totalMesARS = delMes.filter(i => (i.moneda || 'ARS') === 'ARS').reduce((s, i) => s + Number(i.importe || 0), 0)
  const totalMesUSD = delMes.filter(i => i.moneda === 'USD').reduce((s, i) => s + Number(i.importe || 0), 0)
  const registrados = ingresos.filter(i => !i.recurrente)
  const totalGeneralARS = registrados.filter(i => (i.moneda || 'ARS') === 'ARS').reduce((s, i) => s + Number(i.importe || 0), 0)
  const totalGeneralUSD = registrados.filter(i => i.moneda === 'USD').reduce((s, i) => s + Number(i.importe || 0), 0)
  const recordatorios = ingresos.filter(i => i.recurrente && i.modalidad === 'recordatorio' && !i.plantillaId)
  const recurrentes = ingresos.filter(i => i.recurrente && i.modalidad === 'automatico' && !i.plantillaId)

  function cambiar(e) {
    const { name, value, type, checked } = e.target
    setFormulario(f => ({ ...f, [name]: type === 'checkbox' ? checked : value }))
  }

  function nuevo() {
    setEditando(null)
    setFormulario({ ...inicial, titular: personas[0]?.nombre || '' })
    setMostrar(true)
  }

  function editar(item) {
    if (item.origen === 'cobro-deuda') {
      window.alert('Este ingreso se administra desde Deudas y préstamos para mantener alineados el cobro y la cuenta.')
      return
    }
    if (item.origen === 'ahorro-liberado') {
      window.alert('Este ingreso se creó al liberar un fondo. Administralo desde Ahorros para mantener alineados el fondo y la cuenta.')
      return
    }
    setEditando(item.id)
    setFormulario({ ...inicial, ...item, cuentaId: item.cuentaId ? String(item.cuentaId) : '', importe: String(item.importe), diaCobro: String(item.diaCobro || 1) })
    setMostrar(true)
  }

  function ajustarCuenta(cuentaId, variacion) {
    if (!cuentaId || !Number.isFinite(Number(variacion)) || Number(variacion) === 0) return
    setCuentas(lista => lista.map(c => String(c.id) === String(cuentaId)
      ? actualizarSaldoARS(c, variacion)
      : c))
  }

  function impactaSaldo(item) {
    // Las plantillas recurrentes no son cobros. Los aportes compartidos ya
    // acreditan la cuenta desde Gastos Compartidos y no deben duplicarse.
    return Boolean(item && !item.recurrente && item.origen !== 'gasto-compartido')
  }

  function guardar(e) {
    e.preventDefault()
    const importe = Number(formulario.importe)
    const cuenta = cuentas.find(c => String(c.id) === String(formulario.cuentaId))
    if (!cuenta) {
      window.alert('Seleccioná la cuenta o billetera donde recibiste el dinero.')
      return
    }
    if (!Number.isFinite(importe) || importe <= 0) {
      window.alert('Ingresá un importe válido.')
      return
    }

    const datos = {
      ...formulario,
      concepto: formulario.concepto.trim(),
      importe,
      cuenta: cuenta.nombre,
      cuentaId: cuenta.id,
      descripcion: formulario.descripcion.trim(),
      diaCobro: Number(formulario.diaCobro)
    }

    if (editando !== null) {
      const anterior = ingresos.find(i => String(i.id) === String(editando))
      if (impactaSaldo(anterior)) ajustarCuenta(anterior.cuentaId, -Number(anterior.importe || 0))
      if (impactaSaldo(datos)) ajustarCuenta(datos.cuentaId, importe)
      setIngresos(lista => lista.map(i => i.id === editando ? { ...i, ...datos } : i))
    } else {
      const nuevoIngreso = { ...datos, id: Date.now() }
      setIngresos(lista => [...lista, nuevoIngreso])
      if (impactaSaldo(nuevoIngreso)) ajustarCuenta(nuevoIngreso.cuentaId, importe)
    }
    setMostrar(false)
    setEditando(null)
    setFormulario(inicial)
  }

  function eliminar(id) {
    const ingreso = ingresos.find(i => String(i.id) === String(id))
    if (ingreso?.origen === 'cobro-deuda') {
      window.alert('Este ingreso se administra desde Deudas y préstamos para mantener alineados el cobro y la cuenta.')
      return
    }
    if (ingreso?.origen === 'ahorro-liberado') {
      window.alert('Este ingreso se creó al liberar un fondo. Administralo desde Ahorros para mantener alineados el fondo y la cuenta.')
      return
    }
    if (!window.confirm('¿Querés eliminar este ingreso?')) return
    if (impactaSaldo(ingreso)) ajustarCuenta(ingreso.cuentaId, -Number(ingreso.importe || 0))
    setIngresos(lista => lista.filter(i => String(i.id) !== String(id)))
  }

  function generar(plantilla) {
    if (ingresos.some(i => i.plantillaId === plantilla.id && i.fecha.slice(0, 7) === mes)) {
      window.alert('Ese ingreso ya fue generado para este mes.')
      return
    }
    const cuenta = cuentas.find(c => String(c.id) === String(plantilla.cuentaId))
    if (!cuenta) {
      window.alert('La plantilla no tiene una cuenta válida. Editala y seleccioná dónde recibís el ingreso.')
      return
    }
    const ultimoDia = new Date(Number(mes.slice(0, 4)), Number(mes.slice(5, 7)), 0).getDate()
    const dia = Math.min(Number(plantilla.diaCobro) || 1, ultimoDia)
    // Si la plantilla ya tiene una fecha dentro del mes consultado (como el sueldo
    // que la usuaria ya cobró este mes), conservamos esa fecha real de cobro.
    const fechaCobro = (plantilla.fecha || '').slice(0, 7) === mes
      ? plantilla.fecha
      : `${mes}-${String(dia).padStart(2, '0')}`
    const nuevoIngreso = {
      ...plantilla,
      id: Date.now(),
      plantillaId: plantilla.id,
      fecha: fechaCobro,
      recurrente: false,
      origen: 'cobro-recurrente',
      descripcion: `Cobro registrado desde ingreso recurrente: ${plantilla.concepto}`
    }
    setIngresos(lista => [...lista, nuevoIngreso])
    ajustarCuenta(nuevoIngreso.cuentaId, Number(nuevoIngreso.importe || 0))
  }

  return (
    <main className="main-content">
      <header className="topbar"><div><h1>Ingresos</h1><p>Registrá y organizá todo el dinero que recibís.</p></div></header>

      <section className="welcome">
        <div><h2>Mis ingresos</h2><p>Sueldos, ingresos extra y cobros recurrentes.</p></div>
        <button className="add-button" type="button" onClick={nuevo}><Plus size={17} /> Registrar ingreso</button>
      </section>

      <section className="summary-grid">
        <div className="summary-card"><span>Ingresos del mes</span><h2>{moneda(totalMesARS)}</h2><small>{moneda(totalMesUSD, 'USD')} · {delMes.length} movimiento(s) en {mes}</small></div>
        <div className="summary-card"><span>Total registrado</span><h2>{moneda(totalGeneralARS)}</h2><small>{moneda(totalGeneralUSD, 'USD')} en dólares · acumulado</small></div>
      </section>

      <section className="panel" style={{ marginBottom: 18 }}>
        <label>Consultar mes <input type="month" value={mes} onChange={e => setMes(e.target.value)} /></label>
      </section>

      {mostrar && <section className="panel">
        <div className="panel-header"><h3>{editando !== null ? 'Editar ingreso' : 'Nuevo ingreso'}</h3><button type="button" onClick={() => setMostrar(false)}><X size={19} /></button></div>
        <form onSubmit={guardar} className="card-form">
          <label>Concepto<input name="concepto" value={formulario.concepto} onChange={cambiar} placeholder="Ej. Sueldo" required /></label>
          <label>Importe<input type="number" name="importe" min="0.01" step="0.01" value={formulario.importe} onChange={cambiar} required /></label>
          <label>Fecha de cobro<input type="date" name="fecha" value={formulario.fecha} onChange={cambiar} required /></label>
          <label>Tipo<select name="tipo" value={formulario.tipo} onChange={cambiar}><option>Fijo</option><option>Extraordinario</option></select></label>
          <label>Cuenta o billetera de destino
            <select name="cuentaId" value={formulario.cuentaId || ''} onChange={e => {
              const cuenta = cuentas.find(c => String(c.id) === String(e.target.value))
              setFormulario(actual => ({ ...actual, cuentaId: e.target.value, cuenta: cuenta?.nombre || '' }))
            }} required>
              <option value="">Seleccionar cuenta</option>
              {cuentas.map(c => <option key={c.id} value={c.id}>{c.nombre} · Disponible {moneda(c.saldoARS)}</option>)}
            </select>
          </label>
          <label>Titular<select name="titular" value={formulario.titular} onChange={cambiar} required><option value="">Seleccionar persona</option>{personas.map(p => <option key={p.id} value={p.nombre}>{p.nombre} {p.apellido || ''}</option>)}</select></label>
          <label style={{ gridColumn: '1 / -1' }}>Descripción (opcional)<input name="descripcion" value={formulario.descripcion} onChange={cambiar} /></label>
          <label style={{ display: 'flex', alignItems: 'center', gap: 9, gridColumn: '1 / -1' }}>
            <input type="checkbox" name="recurrente" checked={formulario.recurrente} onChange={cambiar} style={{ width: 'auto' }} />
            Se repite todos los meses
          </label>
          {formulario.recurrente && <>
            <label>Modalidad<select name="modalidad" value={formulario.modalidad} onChange={cambiar}><option value="automatico">Generar ingreso automáticamente</option><option value="recordatorio">Recordarme cargarlo al cobrar</option></select></label>
            <label>Día habitual de cobro<input type="number" name="diaCobro" min="1" max="31" value={formulario.diaCobro} onChange={cambiar} required /></label>
            <small style={{ gridColumn: '1 / -1', color: '#64748b' }}>
              {formulario.modalidad === 'automatico'
                ? 'En esta etapa, generás el movimiento del mes desde Ingresos recurrentes. La automatización real se activará al conectar Firebase.'
                : 'El recordatorio se mostrará en esta pantalla. Las notificaciones reales se incorporarán más adelante.'}
            </small>
          </>}
          <div style={{ display: 'flex', gap: 10, gridColumn: '1 / -1' }}>
            <button className="add-button" type="submit"><Check size={17} /> {editando !== null ? 'Guardar cambios' : 'Guardar ingreso'}</button>
            <button type="button" onClick={() => setMostrar(false)}>Cancelar</button>
          </div>
        </form>
      </section>}

      {recordatorios.length > 0 && <section className="panel" style={{ marginBottom: 18 }}>
        <h3><Bell size={18} /> Recordatorios de cobro</h3>
        {recordatorios.map(i => <p key={i.id}>{i.concepto}: acordate de registrar el cobro alrededor del día {i.diaCobro}.</p>)}
      </section>}

      {recurrentes.length > 0 && <section className="panel" style={{ marginBottom: 18 }}>
        <h3><Repeat size={18} /> Ingresos recurrentes</h3>
        <p>Registrá cada cobro cuando efectivamente recibas el dinero. La plantilla por sí sola no modifica tus saldos.</p>
        {recurrentes.map(i => <div key={i.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: 10 }}>
          <span><strong>{i.concepto}</strong> · {moneda(i.importe)} · día {i.diaCobro}</span>
          <button className="add-button" type="button" onClick={() => generar(i)}>Registrar cobro de este mes</button>
        </div>)}
      </section>}

      <section className="panel">
        <h3>Historial de ingresos</h3>
        {delMes.length === 0 ? <div className="empty-state" style={{ padding: 28 }}><Wallet size={32} /><h3>No hay ingresos en este mes</h3><p>Registrá un ingreso o elegí otro período.</p></div> :
          <div style={{ display: 'grid', gap: 10, marginTop: 14 }}>
            {[...delMes].sort((a, b) => b.fecha.localeCompare(a.fecha)).map(i => <div key={i.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', padding: 12, background: '#f8fafc', borderRadius: 10 }}>
              <div><strong>{i.concepto}</strong><div style={{ color: '#64748b', fontSize: 13 }}>{i.fecha.split('-').reverse().join('/')} · {i.tipo} · {i.titular}{i.cuenta ? ` · ${i.cuenta}` : ''}</div>{i.descripcion && <small>{i.descripcion}</small>}</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}><strong>{Number(i.importe || 0).toLocaleString('es-AR', { style: 'currency', currency: i.moneda || 'ARS' })}</strong>{i.origen === 'cobro-deuda' ? <small style={{ color: '#64748b' }}>Gestionar desde Deudas</small> : i.origen === 'ahorro-liberado' ? <small style={{ color: '#64748b' }}>Gestionar desde Ahorros</small> : <><button type="button" onClick={() => editar(i)} aria-label="Editar"><Pencil size={16} /></button><button type="button" onClick={() => eliminar(i.id)} aria-label="Eliminar"><Trash2 size={16} /></button></>}</div>
            </div>)}
          </div>}
      </section>
      <p style={{ fontSize: 12, color: '#7b8794', marginTop: 18 }}>Datos temporales: el guardado permanente y las notificaciones se incorporarán al conectar Firebase.</p>
    </main>
  )
}

export default Ingresos
