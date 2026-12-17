import { useMemo, useState } from 'react'
import {
  Calculator, AlertTriangle, CheckCircle2, Wallet, Plus, Trash2,
  Trophy, CreditCard, Landmark, Smartphone, Handshake
} from 'lucide-react'

const ars = value => Number(value || 0).toLocaleString('es-AR', {
  style: 'currency', currency: 'ARS', minimumFractionDigits: 2, maximumFractionDigits: 2
})
const mesActual = new Date().toISOString().slice(0, 7)
const tipos = [
  { value: 'tarjeta', label: 'Tarjeta / financiación del comercio', icon: CreditCard },
  { value: 'banco', label: 'Préstamo bancario', icon: Landmark },
  { value: 'billetera', label: 'Préstamo de billetera virtual', icon: Smartphone },
  { value: 'particular', label: 'Préstamo de familiar o conocido', icon: Handshake },
  { value: 'otro', label: 'Otra financiación', icon: Wallet }
]
const nuevaAlternativa = () => ({
  id: Date.now() + Math.random(),
  tipo: 'banco',
  entidad: '',
  anticipo: '0',
  cuotas: '12',
  valorCuota: '',
  cargos: '0',
  cft: '',
  observaciones: ''
})

function cuotaDeGasto(gasto, periodo) {
  if (gasto.medioPago !== 'Tarjeta de crédito' || !gasto.esCuotas) return 0
  const cantidad = Math.max(1, Number(gasto.cantidadCuotas) || 1)
  const inicio = gasto.primerPeriodo || gasto.fecha?.slice(0, 7)
  if (!inicio) return 0
  const [yi, mi] = inicio.split('-').map(Number)
  const [ya, ma] = periodo.split('-').map(Number)
  const diferencia = (ya - yi) * 12 + ma - mi
  if (diferencia < 0 || diferencia >= cantidad) return 0
  const importe = gasto.monedaOriginal === 'USD'
    ? Number(gasto.importeFinalARS || gasto.equivalenteARS || 0)
    : Number(gasto.importe || 0)
  const centavos = Math.round(importe * 100)
  const base = Math.floor(centavos / cantidad)
  const resto = centavos - base * cantidad
  return (base + (diferencia < resto ? 1 : 0)) / 100
}
function gastoARS(gasto) {
  return gasto.monedaOriginal === 'USD'
    ? Number(gasto.importeFinalARS || gasto.equivalenteARS || 0)
    : Number(gasto.importe || 0)
}

function SimuladorCompras({ ingresos = [], gastos = [], tarjetas = [], personas = [], usuario }) {
  const claveSimulaciones = `gastosEnOrden_simulaciones_${usuario?.uid || 'local'}`
  const [mes, setMes] = useState(mesActual)
  const [producto, setProducto] = useState('')
  const [precioContado, setPrecioContado] = useState('')
  const [incluirVinculados, setIncluirVinculados] = useState(false)
  const [alternativas, setAlternativas] = useState([nuevaAlternativa()])
  const [simulacionActiva, setSimulacionActiva] = useState(null)
  const [simulacionesGuardadas, setSimulacionesGuardadas] = useState(() => {
    try { return JSON.parse(localStorage.getItem(claveSimulaciones) || '[]') }
    catch { return [] }
  })

  function persistir(lista) {
    setSimulacionesGuardadas(lista)
    localStorage.setItem(claveSimulaciones, JSON.stringify(lista))
  }
  function guardarSimulacion() {
    if (!producto.trim() || !precioContado || Number(precioContado) <= 0) {
      window.alert('Ingresá el producto y su precio de contado antes de guardar.')
      return
    }
    const id = simulacionActiva || Date.now()
    const registro = {
      id, nombre: producto.trim(), producto, precioContado, mes, incluirVinculados,
      alternativas: alternativas.map(a => ({ ...a })),
      actualizado: new Date().toISOString()
    }
    const existe = simulacionesGuardadas.some(item => item.id === id)
    persistir(existe
      ? simulacionesGuardadas.map(item => item.id === id ? registro : item)
      : [...simulacionesGuardadas, registro])
    setSimulacionActiva(id)
    window.alert(existe ? 'Cambios actualizados en la comparación guardada.' : 'Comparación guardada. Podés volver a abrirla y editarla cuando quieras.')
  }
  function cargarSimulacion(item) {
    setSimulacionActiva(item.id)
    setProducto(item.producto || '')
    setPrecioContado(item.precioContado || '')
    setMes(item.mes || mesActual)
    setIncluirVinculados(Boolean(item.incluirVinculados ?? item.incluirLaly))
    setAlternativas((item.alternativas || []).map(a => ({ ...a })))
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  function nuevaComparacion() {
    setSimulacionActiva(null)
    setProducto('')
    setPrecioContado('')
    setMes(mesActual)
    setAlternativas([nuevaAlternativa()])
  }
  function eliminarSimulacion(id) {
    if (!window.confirm('¿Eliminar esta comparación guardada?')) return
    persistir(simulacionesGuardadas.filter(item => item.id !== id))
    if (simulacionActiva === id) nuevaComparacion()
  }

  const ingresosMes = useMemo(() => ingresos
    .filter(i => !i.recurrente && i.fecha?.slice(0, 7) === mes && (incluirVinculados || i.titular === personas[0]?.nombre))
    .reduce((s, i) => s + Number(i.importe || 0), 0), [ingresos, mes, incluirVinculados, personas])

  const compromisosActuales = useMemo(() => gastos.reduce((total, gasto) => {
    if (!incluirVinculados && gasto.titular !== personas[0]?.nombre) return total
    if (gasto.medioPago === 'Tarjeta de crédito' && gasto.esCuotas) return total + cuotaDeGasto(gasto, mes)
    if (gasto.fecha?.slice(0, 7) !== mes) return total
    return total + gastoARS(gasto)
  }, 0), [gastos, mes, incluirVinculados, personas])

  const precio = Math.max(0, Number(precioContado) || 0)
  const disponibleAntes = ingresosMes - compromisosActuales

  function actualizar(id, campo, valor) {
    setAlternativas(lista => lista.map(a => a.id === id ? { ...a, [campo]: valor } : a))
  }
  function agregar() {
    setAlternativas(lista => [...lista, nuevaAlternativa()])
  }
  function eliminar(id) {
    setAlternativas(lista => lista.filter(a => a.id !== id))
  }

  const calculadas = alternativas.map(a => {
    const anticipo = Math.max(0, Number(a.anticipo) || 0)
    const cantidad = Math.max(1, Number(a.cuotas) || 1)
    const cuota = Math.max(0, Number(a.valorCuota) || 0)
    const cargos = Math.max(0, Number(a.cargos) || 0)
    const total = anticipo + cuota * cantidad + cargos
    const diferencia = precio > 0 ? total - precio : null
    const disponibleDespues = disponibleAntes - cuota
    const porcentaje = ingresosMes > 0 ? ((compromisosActuales + cuota) / ingresosMes) * 100 : null
    let estado = 'sin-datos'
    if (ingresosMes > 0) {
      if (disponibleDespues < 0) estado = 'excede'
      else if (disponibleDespues < ingresosMes * 0.1 || porcentaje >= 80) estado = 'ajustado'
      else estado = 'viable'
    }
    return { ...a, anticipo, cantidad, cuota, cargos, total, diferencia, disponibleDespues, porcentaje, estado }
  })
  const validas = calculadas.filter(a => a.valorCuota !== '' && a.cantidad > 0)
  const menorCostoId = validas.length ? [...validas].sort((a, b) => a.total - b.total)[0].id : null

  return (
    <main className="main-content">
      <header className="topbar">
        <div><h1>Simulador de compras y financiación</h1><p>Compará bancos, tarjetas, billeteras virtuales y préstamos particulares antes de comprometerte.</p></div>
      </header>

      <section className="panel" style={{ marginBottom: 18 }}>
        <div className="panel-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <div><h3 style={{ marginBottom: 4 }}>Comparaciones guardadas</h3><p style={{ margin: 0, color: '#64748b' }}>Abrí una simulación para consultarla, editarla o sumar otra entidad.</p></div>
          <button type="button" onClick={nuevaComparacion}>Nueva comparación</button>
        </div>
        {simulacionesGuardadas.length === 0
          ? <p style={{ color: '#64748b', marginBottom: 0 }}>Todavía no guardaste comparaciones.</p>
          : <div style={{ display: 'grid', gap: 9 }}>
              {simulacionesGuardadas.map(item => (
                <div key={item.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', padding: 12, border: '1px solid #e2e8f0', borderRadius: 10 }}>
                  <div><strong>{item.nombre || item.producto}</strong><div style={{ color: '#64748b', fontSize: 13 }}>{item.mes} · Contado: {ars(item.precioContado)} · {(item.alternativas || []).length} ofertas</div></div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button className="add-button" type="button" onClick={() => cargarSimulacion(item)}>Abrir y editar</button>
                    <button type="button" onClick={() => eliminarSimulacion(item.id)} aria-label="Eliminar comparación"><Trash2 size={16} /></button>
                  </div>
                </div>
              ))}
            </div>}
      </section>

      <section className="panel" style={{ marginBottom: 18 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <h3><Calculator size={19} style={{ verticalAlign: 'middle', marginRight: 8 }} />¿Qué querés comprar?</h3>
          {simulacionActiva && <span style={{ color: '#08734d', fontSize: 13 }}>Editando una comparación guardada</span>}
        </div>
        <div className="card-form">
          <label>Producto o motivo<input value={producto} onChange={e => setProducto(e.target.value)} placeholder="Ej. Heladera, lavarropas, computadora" /></label>
          <label>Precio de contado<input type="number" min="0" step="0.01" value={precioContado} onChange={e => setPrecioContado(e.target.value)} placeholder="Ej. 2000000" /></label>
          <label>Mes en el que empezaría a pagar<input type="month" value={mes} onChange={e => setMes(e.target.value)} /></label>
        </div>
      </section>

      <section className="panel" style={{ marginBottom: 18 }}>
        <div className="panel-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <div><h3 style={{ marginBottom: 4 }}>Alternativa de financiación</h3><p style={{ margin: 0, color: '#64748b' }}>Cargá una propuesta. Si tenés otra, agregala después.</p></div>
        </div>

        <div style={{ display: 'grid', gap: 16 }}>
          {alternativas.map((a, index) => {
            const tipo = tipos.find(t => t.value === a.tipo) || tipos[4]
            const Icono = tipo.icon
            return (
              <article key={a.id} style={{ border: '1px solid #dce4e8', borderRadius: 12, padding: 16, background: '#fff' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 14 }}>
                  <h4 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}><Icono size={19} /> Alternativa {index + 1}</h4>
                  {alternativas.length > 1 && <button type="button" onClick={() => eliminar(a.id)} title="Eliminar alternativa"><Trash2 size={17} /></button>}
                </div>
                <div className="card-form">
                  <label>Tipo de financiación<select value={a.tipo} onChange={e => actualizar(a.id, 'tipo', e.target.value)}>{tipos.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}</select></label>
                  <label>Banco, billetera o persona<input value={a.entidad} onChange={e => actualizar(a.id, 'entidad', e.target.value)} placeholder={a.tipo === 'particular' ? 'Ej. Préstamo familiar' : 'Ej. Banco Ciudad, Mercado Pago, Ualá'} /></label>
                  <label>Anticipo / entrega<input type="number" min="0" step="0.01" value={a.anticipo} onChange={e => actualizar(a.id, 'anticipo', e.target.value)} /></label>
                  <label>Cantidad de cuotas<input type="number" min="1" max="360" value={a.cuotas} onChange={e => actualizar(a.id, 'cuotas', e.target.value)} /></label>
                  <label>Valor de cada cuota<input type="number" min="0" step="0.01" value={a.valorCuota} onChange={e => actualizar(a.id, 'valorCuota', e.target.value)} placeholder="Importe que te informaron" /></label>
                  <label>Otros cargos totales<input type="number" min="0" step="0.01" value={a.cargos} onChange={e => actualizar(a.id, 'cargos', e.target.value)} /></label>
                  <label>CFT informado (opcional, %)<input type="number" min="0" step="0.01" value={a.cft} onChange={e => actualizar(a.id, 'cft', e.target.value)} placeholder="No inventamos este dato" /></label>
                  <label>Observaciones<input value={a.observaciones} onChange={e => actualizar(a.id, 'observaciones', e.target.value)} placeholder="TNA, TEA, seguro, vencimiento, condiciones..." /></label>
                </div>
                <small style={{ display: 'block', color: '#64748b', marginTop: 10 }}>La cuota y los cargos deben copiarse de la oferta real. El CFT es informativo y no se vuelve a sumar al total para evitar duplicarlo.</small>
              </article>
            )
          })}
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 14, paddingTop: 14, borderTop: '1px solid #e5ebef' }}>
          <button className="add-button" type="button" onClick={agregar}><Plus size={17} /> Agregar otra entidad</button>
          <button className="add-button" type="button" onClick={guardarSimulacion}>Guardar comparación</button>
          {simulacionActiva && <button type="button" onClick={guardarSimulacion}>Actualizar cambios guardados</button>}
        </div>
        <small style={{ display: 'block', marginTop: 8, color: '#64748b' }}>Podés guardar varias compras distintas. Al abrir una, agregar ofertas y guardar, se actualiza esa misma comparación.</small>
      </section>

      <section className="panel" style={{ marginBottom: 18 }}>
        <h3>Comparación de alternativas {producto ? `· ${producto}` : ''}</h3>
        {validas.length === 0 ? <p style={{ color: '#64748b' }}>Ingresá el valor de la cuota de al menos una alternativa para ver la comparación.</p> :
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 680 }}>
              <thead><tr style={{ textAlign: 'left', borderBottom: '1px solid #dce4e8' }}>
                {['Financiación','Anticipo','Cuota','Plazo','Total final','Diferencia vs. contado','Capacidad mensual'].map(t => <th key={t} style={{ padding: 10 }}>{t}</th>)}
              </tr></thead>
              <tbody>{[...validas].sort((a, b) => a.total - b.total).map(a => <tr key={a.id} style={{ borderBottom: '1px solid #edf1f4', background: a.id === menorCostoId ? '#effaf5' : 'transparent' }}>
                <td style={{ padding: 10 }}><strong>{a.entidad || tipos.find(t => t.value === a.tipo)?.label}</strong>{a.id === menorCostoId && <div style={{ color: '#08734d', fontSize: 12, display: 'flex', gap: 4, alignItems: 'center' }}><Trophy size={13} /> Menor costo total</div>}{a.cft !== '' && <small style={{ display: 'block', color: '#64748b' }}>CFT informado: {a.cft}%</small>}</td>
                <td style={{ padding: 10 }}>{ars(a.anticipo)}</td>
                <td style={{ padding: 10 }}>{ars(a.cuota)}</td>
                <td style={{ padding: 10 }}>{a.cantidad} meses</td>
                <td style={{ padding: 10 }}><strong>{ars(a.total)}</strong></td>
                <td style={{ padding: 10, color: a.diferencia > 0 ? '#b45309' : '#08734d' }}>{precio > 0 ? ars(a.diferencia) : '—'}</td>
                <td style={{ padding: 10 }}>{a.estado === 'sin-datos' ? 'Sin ingresos' : a.estado === 'excede' ? <strong style={{ color: '#be123c' }}>Excede ingresos</strong> : a.estado === 'ajustado' ? <strong style={{ color: '#c2410c' }}>Ajustada</strong> : <strong style={{ color: '#08734d' }}>Compatible</strong>}</td>
              </tr>)}</tbody>
            </table>
          </div>}
      </section>

      <section className="panel" style={{ marginBottom: 18 }}>
        <h3><Wallet size={19} style={{ verticalAlign: 'middle', marginRight: 8 }} />Tu capacidad de pago · {mes}</h3>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}><input type="checkbox" checked={incluirVinculados} onChange={e => setIncluirVinculados(e.target.checked)} style={{ width: 'auto' }} /> Incluir también los ingresos y gastos de personas vinculadas</label>
        <div className="summary-grid">
          <div className="summary-card"><span>Ingresos registrados</span><h2>{ars(ingresosMes)}</h2></div>
          <div className="summary-card"><span>Compromisos actuales estimados</span><h2>{ars(compromisosActuales)}</h2></div>
          <div className="summary-card"><span>Disponible antes de nueva compra</span><h2>{ars(disponibleAntes)}</h2></div>
        </div>
        {ingresosMes <= 0 ? <div style={{ padding: 16, background: '#fff7ed', borderRadius: 10, color: '#9a3412' }}><AlertTriangle size={18} style={{ verticalAlign: 'middle', marginRight: 8 }} />No hay ingresos registrados para este mes. Cargalos para evaluar la capacidad de pago.</div> :
          <p style={{ color: '#64748b' }}>Cada alternativa se evalúa sumando su cuota al compromiso mensual actual. La alerta es orientativa y depende de que los ingresos y gastos estén completos.</p>}
      </section>

      {validas.map(a => (
        <section key={`impacto-${a.id}`} className="panel" style={{ marginBottom: 12, borderLeft: `4px solid ${a.estado === 'excede' ? '#be123c' : a.estado === 'ajustado' ? '#c2410c' : a.estado === 'viable' ? '#08734d' : '#94a3b8'}` }}>
          <h3>{a.entidad || tipos.find(t => t.value === a.tipo)?.label}</h3>
          <div className="summary-grid">
            <div className="summary-card"><span>Disponible luego de esta cuota</span><h2>{ars(a.disponibleDespues)}</h2></div>
            <div className="summary-card"><span>Ingresos comprometidos</span><h2>{a.porcentaje === null ? '—' : `${a.porcentaje.toFixed(1)}%`}</h2></div>
            <div className="summary-card"><span>Total de la operación</span><h2>{ars(a.total)}</h2></div>
          </div>
          {a.estado === 'excede' ? <h3 style={{ color: '#be123c' }}><AlertTriangle size={18} style={{ verticalAlign: 'middle' }} /> ALERTA: esta alternativa excede tus ingresos mensuales.</h3> :
            a.estado === 'ajustado' ? <h3 style={{ color: '#c2410c' }}><AlertTriangle size={18} style={{ verticalAlign: 'middle' }} /> PRECAUCIÓN: tu margen mensual quedaría ajustado.</h3> :
            a.estado === 'viable' ? <h3 style={{ color: '#08734d' }}><CheckCircle2 size={18} style={{ verticalAlign: 'middle' }} /> La cuota parece compatible con el margen registrado.</h3> :
            <p>Faltan ingresos del período para evaluar esta alternativa.</p>}
        </section>
      ))}

      <section style={{
        marginTop: 16,
        padding: '14px 18px',
        background: '#ffffff',
        border: '1px solid #e5ebef',
        borderRadius: 10,
        color: '#718096'
      }}>
        <h4 style={{ margin: '0 0 8px', color: '#344054', fontSize: 14, fontWeight: 600 }}>
          Cómo comparar correctamente
        </h4>
        <ul style={{
          margin: 0,
          paddingLeft: 18,
          fontSize: 12,
          lineHeight: 1.55,
          textAlign: 'left'
        }}>
          <li>Compará el total final, no solamente el valor de la cuota.</li>
          <li>Pedí el CFT total. Sumá seguros, impuestos y cargos si no están incluidos.</li>
          <li>Podés cargar préstamos particulares, incluso si son sin interés.</li>
          <li>La aplicación compara las ofertas que ingresás; no consulta ni aprueba préstamos.</li>
          <li>La evaluación depende de que tus ingresos y gastos estén completos.</li>
        </ul>
      </section>
      <p style={{ fontSize: 12, color: '#7b8794', marginTop: 18 }}>Simulación temporal: no registra una compra real ni modifica tarjetas, cuotas, ingresos o gastos.</p>
    </main>
  )
}
export default SimuladorCompras
