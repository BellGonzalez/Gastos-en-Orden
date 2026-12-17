import { useMemo, useState } from 'react'
import { saldoARS, saldoUSD, normalizarCuenta } from '../utils/saldosCuentas'
import { Plus, Wallet, Landmark, Smartphone, Banknote, Pencil, Trash2, X, Check, CircleDollarSign, Palette } from 'lucide-react'

const COLORES = [
  { nombre: 'Brubank', color: '#5636a8', fondo: 'linear-gradient(135deg, #45278f, #7656c8)' },
  { nombre: 'Mercado Pago', color: '#009ee3', fondo: 'linear-gradient(135deg, #007eb8, #20b8f2)' },
  { nombre: 'Banco Ciudad', color: '#0876c9', fondo: 'linear-gradient(135deg, #0756a5, #168fe0)' },
  { nombre: 'Galicia', color: '#f07822', fondo: 'linear-gradient(135deg, #d95813, #f59a36)' },
  { nombre: 'BBVA', color: '#17479e', fondo: 'linear-gradient(135deg, #102d70, #2865c7)' },
  { nombre: 'Santander', color: '#e1262f', fondo: 'linear-gradient(135deg, #b41425, #ed4545)' },
  { nombre: 'Banco Nación', color: '#16865b', fondo: 'linear-gradient(135deg, #086443, #26a879)' },
  { nombre: 'Macro', color: '#263c75', fondo: 'linear-gradient(135deg, #17254d, #405b9d)' },
  { nombre: 'Ualá', color: '#7138c8', fondo: 'linear-gradient(135deg, #4b1e9b, #9258e7)' },
  { nombre: 'Naranja X', color: '#f07822', fondo: 'linear-gradient(135deg, #d94b12, #ff9a38)' },
  { nombre: 'Personal Pay', color: '#b52d83', fondo: 'linear-gradient(135deg, #81205e, #d94b9e)' },
  { nombre: 'Cuenta DNI', color: '#2675bd', fondo: 'linear-gradient(135deg, #15518d, #398ed5)' },
  { nombre: 'Efectivo', color: '#27765b', fondo: 'linear-gradient(135deg, #18513f, #399575)' },
  { nombre: 'Personalizado', color: '#1769aa', fondo: 'linear-gradient(135deg, #155b91, #2789c4)' },
]

const nuevoRegistro = {
  nombre: '', tipo: 'Cuenta bancaria', entidad: '', saldoARS: '', saldoUSD: '', tieneUSD: false,
  tieneCripto: false, criptomonedas: [], titular: '', identificador: '', descripcion: '', color: '#1769aa'
}

const formato = (valor, moneda) => new Intl.NumberFormat('es-AR', {
  style: 'currency', currency: moneda, minimumFractionDigits: 2, maximumFractionDigits: 2
}).format(Number(valor || 0))

const iconoTipo = tipo => tipo === 'Cuenta bancaria' ? Landmark : tipo === 'Billetera virtual' ? Smartphone : tipo === 'Efectivo' ? Banknote : CircleDollarSign

function colorSugerido(entidad, nombre, tipo) {
  const texto = `${entidad} ${nombre}`.toLowerCase()
  const coincidencia = COLORES.find(item => item.nombre !== 'Personalizado' && texto.includes(item.nombre.toLowerCase()))
  if (coincidencia) return coincidencia.color
  if (tipo === 'Efectivo') return '#27765b'
  return '#1769aa'
}

function fondoDeColor(color) {
  const preset = COLORES.find(item => item.color.toLowerCase() === (color || '').toLowerCase())
  return preset?.fondo || `linear-gradient(135deg, ${color || '#1769aa'}, ${color || '#1769aa'}dd)`
}

function CuentasYBilleteras({ cuentas = [], setCuentas, personas = [] }) {
  const [formulario, setFormulario] = useState(nuevoRegistro)
  const [mostrarFormulario, setMostrarFormulario] = useState(false)
  const [editando, setEditando] = useState(null)
  const [filtroTitular, setFiltroTitular] = useState('Todas')
  const [filtroTipo, setFiltroTipo] = useState('Todos')

  const visibles = useMemo(() => cuentas.filter(c =>
    (filtroTitular === 'Todas' || c.titular === filtroTitular) &&
    (filtroTipo === 'Todos' || c.tipo === filtroTipo)
  ), [cuentas, filtroTitular, filtroTipo])

  // Lectura centralizada de saldos.
  const saldosDe = cuenta => ({
    ars: saldoARS(cuenta),
    usd: saldoUSD(cuenta),
  })
  const totalARS = cuentas.reduce((s, c) => s + saldosDe(c).ars, 0)
  const totalUSD = cuentas.reduce((s, c) => s + saldosDe(c).usd, 0)

  function cambiar(e) {
    const { name, value, type, checked } = e.target
    setFormulario(actual => ({ ...actual, [name]: type === 'checkbox' ? checked : value }))
  }

  function cambiarEntidad(e) {
    const value = e.target.value
    setFormulario(actual => ({ ...actual, entidad: value, color: colorSugerido(value, actual.nombre, actual.tipo) }))
  }

  function agregarCriptomoneda() {
    setFormulario(actual => ({ ...actual, criptomonedas: [...actual.criptomonedas, { nombre: '', simbolo: '', cantidad: '' }] }))
  }

  function cambiarCriptomoneda(indice, campo, valor) {
    setFormulario(actual => ({
      ...actual,
      criptomonedas: actual.criptomonedas.map((moneda, i) => i === indice ? { ...moneda, [campo]: valor } : moneda)
    }))
  }

  function quitarCriptomoneda(indice) {
    setFormulario(actual => ({ ...actual, criptomonedas: actual.criptomonedas.filter((_, i) => i !== indice) }))
  }

  function abrirNuevo() {
    setEditando(null)
    setFormulario({ ...nuevoRegistro, titular: personas[0]?.nombre || '' })
    setMostrarFormulario(true)
  }

  function abrirEdicion(cuenta) {
    const saldos = saldosDe(cuenta)
    setEditando(cuenta.id)
    setFormulario({
      ...nuevoRegistro,
      ...cuenta,
      saldoARS: String(saldos.ars || ''),
      saldoUSD: String(saldos.usd || ''),
      tieneUSD: Boolean(saldos.usd || cuenta.tieneUSD),
      tieneCripto: Boolean(cuenta.tieneCripto || cuenta.criptomonedas?.length),
      criptomonedas: Array.isArray(cuenta.criptomonedas) ? cuenta.criptomonedas : [],
    })
    setMostrarFormulario(true)
  }

  function guardar(e) {
    e.preventDefault()
    const datos = {
      ...formulario,
      nombre: formulario.nombre.trim(),
      entidad: formulario.entidad.trim(),
      identificador: formulario.identificador.trim(),
      descripcion: formulario.descripcion.trim(),
      saldoARS: Number(formulario.saldoARS || 0),
      saldoUSD: formulario.tieneUSD ? Number(formulario.saldoUSD || 0) : 0,
      tieneUSD: Boolean(formulario.tieneUSD),
      tieneCripto: Boolean(formulario.tieneCripto),
      criptomonedas: formulario.tieneCripto ? formulario.criptomonedas.filter(moneda => moneda.nombre.trim() || moneda.cantidad !== '').map(moneda => ({ ...moneda, nombre: moneda.nombre.trim(), simbolo: moneda.simbolo.trim().toUpperCase(), cantidad: Number(moneda.cantidad || 0) })) : [],
    }
    // Guardamos las cuentas con el modelo unificado de saldos.
    delete datos.moneda
    delete datos.saldo

    if (editando !== null) {
      setCuentas(actual => actual.map(c =>
        c.id === editando ? normalizarCuenta({ ...c, ...datos }) : c
      ))
    } else {
      setCuentas(actual => [
        ...actual,
        normalizarCuenta({ ...datos, id: Date.now() })
      ])
    }
    setMostrarFormulario(false)
    setEditando(null)
    setFormulario({ ...nuevoRegistro })
  }

  function eliminar(cuenta) {
    if (window.confirm(`¿Querés eliminar “${cuenta.nombre}”?`)) setCuentas(actual => actual.filter(c => c.id !== cuenta.id))
  }

  return (
    <main className="main-content">
      <header className="topbar">
        <div><h1>Cuentas y billeteras</h1><p>Organizá dónde está tu dinero y consultá tus saldos.</p></div>
      </header>

      <section className="welcome">
        <div><h2>Mis cuentas</h2><p>Registrá cuentas bancarias, billeteras virtuales y efectivo.</p></div>
        <button className="add-button" type="button" onClick={abrirNuevo}><Plus size={17} /> Agregar cuenta</button>
      </section>

      <section className="summary-grid">
        <div className="summary-card"><span>Saldo total en pesos</span><h2>{formato(totalARS, 'ARS')}</h2><small>{cuentas.filter(c => saldosDe(c).ars !== 0 || (!c.saldoARS && c.moneda === 'ARS')).length} cuenta(s) con saldo en ARS</small></div>
        <div className="summary-card"><span>Saldo total en dólares</span><h2>{formato(totalUSD, 'USD')}</h2><small>{cuentas.filter(c => saldosDe(c).usd !== 0 || c.tieneUSD).length} cuenta(s) con saldo en USD</small></div>
        <div className="summary-card"><span>Cuentas registradas</span><h2>{cuentas.length}</h2><small>Entre cuentas, billeteras y efectivo</small></div>
      </section>

      {mostrarFormulario && <section className="panel" style={{ marginBottom: 18 }}>
        <div className="panel-header"><h3>{editando !== null ? 'Editar cuenta' : 'Nueva cuenta o billetera'}</h3><button type="button" onClick={() => setMostrarFormulario(false)} aria-label="Cerrar"><X size={19} /></button></div>
        <form onSubmit={guardar} className="card-form">
          <label>Nombre<input name="nombre" value={formulario.nombre} onChange={cambiar} placeholder="Ej. Cuenta sueldo" required /></label>
          <label>Tipo<select name="tipo" value={formulario.tipo} onChange={cambiar}><option>Cuenta bancaria</option><option>Billetera virtual</option><option>Efectivo</option><option>Cuenta en dólares</option></select></label>
          <label>Banco o entidad<input name="entidad" value={formulario.entidad} onChange={cambiarEntidad} placeholder="Ej. Banco Ciudad, Brubank, Mercado Pago" /></label>
          <label>Titular<select name="titular" value={formulario.titular} onChange={cambiar} required><option value="">Seleccionar persona</option>{personas.map(p => <option key={p.id} value={p.nombre}>{p.nombre} {p.apellido || ''}</option>)}<option value="Compartida">Compartida</option></select></label>

          <div style={{ gridColumn: '1 / -1', padding: 16, borderRadius: 12, background: '#f6f8fa', border: '1px solid #e5ebef' }}>
            <h4 style={{ margin: '0 0 12px', color: '#263746' }}>Saldos de esta cuenta</h4>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 14 }}>
              <label>Saldo en pesos (ARS)<input type="number" name="saldoARS" min="0" step="0.01" value={formulario.saldoARS} onChange={cambiar} placeholder="$ 0,00" /></label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 9, alignSelf: 'end', paddingBottom: 10 }}><input type="checkbox" name="tieneUSD" checked={formulario.tieneUSD} onChange={cambiar} /> Esta cuenta también tiene dólares</label>
              {formulario.tieneUSD && <label>Saldo en dólares (USD)<input type="number" name="saldoUSD" min="0" step="0.01" value={formulario.saldoUSD} onChange={cambiar} placeholder="US$ 0,00" /></label>}
            </div>
            <small style={{ display: 'block', color: '#718096', marginTop: 8 }}>Podés cargar pesos y dólares dentro de la misma cuenta. Los totales se muestran por separado, sin convertir una moneda en otra.</small>
          </div>

          <div style={{ gridColumn: '1 / -1', padding: 16, borderRadius: 12, background: '#f7f5fc', border: '1px solid #e6def5' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 9, fontWeight: 650 }}>
              <input type="checkbox" name="tieneCripto" checked={formulario.tieneCripto} onChange={cambiar} />
              Esta cuenta también tiene criptomonedas
            </label>
            {formulario.tieneCripto && <div style={{ marginTop: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <div><strong>Mis criptomonedas</strong><p style={{ margin: '4px 0 10px', color: '#718096', fontSize: 12 }}>Podés agregar todas las monedas que tengas, sin límite fijo.</p></div>
                <button type="button" onClick={agregarCriptomoneda} className="add-button"><Plus size={15} /> Agregar cripto</button>
              </div>
              {formulario.criptomonedas.length === 0 && <p style={{ color: '#718096', fontSize: 13 }}>Todavía no agregaste criptomonedas.</p>}
              <div style={{ display: 'grid', gap: 10 }}>
                {formulario.criptomonedas.map((moneda, indice) => <div key={indice} style={{ display: 'grid', gridTemplateColumns: 'minmax(120px, 1.4fr) minmax(90px, .7fr) minmax(120px, 1fr) auto', gap: 9, alignItems: 'end', padding: 10, borderRadius: 9, background: '#fff', border: '1px solid #e7e2ef' }}>
                  <label>Criptomoneda<input value={moneda.nombre} onChange={e => cambiarCriptomoneda(indice, 'nombre', e.target.value)} placeholder="Bitcoin" /></label>
                  <label>Sigla<input value={moneda.simbolo} onChange={e => cambiarCriptomoneda(indice, 'simbolo', e.target.value)} placeholder="BTC" /></label>
                  <label>Cantidad<input type="number" min="0" step="any" value={moneda.cantidad} onChange={e => cambiarCriptomoneda(indice, 'cantidad', e.target.value)} placeholder="0,00" /></label>
                  <button type="button" onClick={() => quitarCriptomoneda(indice)} aria-label={`Quitar criptomoneda ${indice + 1}`} title="Quitar" style={{ height: 40 }}><Trash2 size={16} /></button>
                </div>)}
              </div>
              <small style={{ display: 'block', color: '#718096', marginTop: 9 }}>Registramos nombre, sigla y cantidad. No estimamos su valor en pesos o dólares para no mostrar cotizaciones inventadas.</small>
            </div>}
          </div>

          <label>Alias o referencia (opcional)<input name="identificador" value={formulario.identificador} onChange={cambiar} placeholder="Solo una referencia para identificarla" /></label>
          <label>Descripción (opcional)<input name="descripcion" value={formulario.descripcion} onChange={cambiar} placeholder="Notas" /></label>

          <div style={{ gridColumn: '1 / -1' }}>
            <label style={{ display: 'block', marginBottom: 9 }}><Palette size={15} style={{ verticalAlign: 'middle', marginRight: 6 }} />Color de la entidad</label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 9, alignItems: 'center' }}>
              {COLORES.map(item => <button key={item.nombre} type="button" title={item.nombre} onClick={() => setFormulario(actual => ({ ...actual, color: item.color }))} aria-label={`Color ${item.nombre}`} style={{ width: 30, height: 30, borderRadius: '50%', border: formulario.color === item.color ? '3px solid #263746' : '2px solid white', outline: formulario.color === item.color ? '2px solid #7b8794' : '1px solid #d5dce2', background: item.color, cursor: 'pointer' }} />)}
              <label style={{ display: 'flex', alignItems: 'center', gap: 7, marginLeft: 5 }}>Otro <input type="color" name="color" value={formulario.color} onChange={cambiar} aria-label="Elegir otro color" style={{ width: 38, height: 32, padding: 2 }} /></label>
            </div>
            <small style={{ color: '#718096' }}>Sugerimos un color según el banco o billetera; podés cambiarlo.</small>
          </div>

          <div style={{ display: 'flex', gap: 10, gridColumn: '1 / -1', flexWrap: 'wrap' }}>
            <button className="add-button" type="submit"><Check size={17} /> {editando !== null ? 'Guardar cambios' : 'Guardar cuenta'}</button>
            <button type="button" onClick={() => setMostrarFormulario(false)}>Cancelar</button>
          </div>
        </form>
      </section>}

      <section className="panel" style={{ marginBottom: 18 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
          <label>Filtrar titular <select value={filtroTitular} onChange={e => setFiltroTitular(e.target.value)}><option>Todas</option>{personas.map(p => <option key={p.id}>{p.nombre}</option>)}<option>Compartida</option></select></label>
          <label>Tipo <select value={filtroTipo} onChange={e => setFiltroTipo(e.target.value)}><option>Todos</option><option>Cuenta bancaria</option><option>Billetera virtual</option><option>Efectivo</option><option>Cuenta en dólares</option></select></label>
        </div>
      </section>

      {visibles.length === 0 ? <section className="panel empty-state" style={{ padding: 36, textAlign: 'center' }}>
        <Wallet size={36} /><h3>{cuentas.length === 0 ? 'Todavía no agregaste cuentas' : 'No hay cuentas para estos filtros'}</h3>
        <p>{cuentas.length === 0 ? 'Agregá tu cuenta bancaria, billetera virtual o efectivo para empezar a organizar tus saldos.' : 'Probá cambiar los filtros seleccionados.'}</p>
        {cuentas.length === 0 && <button className="add-button" type="button" onClick={abrirNuevo}><Plus size={17} /> Agregar primera cuenta</button>}
      </section> : <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 16 }}>
        {visibles.map(cuenta => {
          const Icono = iconoTipo(cuenta.tipo)
          const saldos = saldosDe(cuenta)
          return <article key={cuenta.id} className="panel" style={{ padding: 0, overflow: 'hidden', borderTop: `4px solid ${cuenta.color || '#1769aa'}` }}>
            <div style={{ background: fondoDeColor(cuenta.color), color: 'white', padding: '17px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div style={{ width: 42, height: 42, borderRadius: 12, display: 'grid', placeItems: 'center', background: 'rgba(255,255,255,.18)' }}><Icono size={22} /></div>
                <div><strong style={{ fontSize: 17 }}>{cuenta.nombre}</strong><div style={{ opacity: .88, fontSize: 13 }}>{cuenta.entidad || cuenta.tipo}</div></div>
              </div>
              <div style={{ display: 'flex', gap: 6 }}><button type="button" onClick={() => abrirEdicion(cuenta)} aria-label="Editar cuenta" style={{ color: 'white', background: 'rgba(255,255,255,.16)', border: 0 }}><Pencil size={16} /></button><button type="button" onClick={() => eliminar(cuenta)} aria-label="Eliminar cuenta" style={{ color: 'white', background: 'rgba(255,255,255,.16)', border: 0 }}><Trash2 size={16} /></button></div>
            </div>
            <div style={{ padding: 20 }}>
              <div style={{ color: '#718096', fontSize: 13, marginBottom: 5 }}>Saldo disponible</div>
              <div style={{ display: 'grid', gridTemplateColumns: saldos.usd !== 0 || cuenta.tieneUSD ? '1fr 1fr' : '1fr', gap: 12 }}>
                <div><small style={{ color: '#718096' }}>Pesos</small><div style={{ color: '#1d3445', fontSize: 25, fontWeight: 750, lineHeight: 1.35 }}>{formato(saldos.ars, 'ARS')}</div></div>
                {(saldos.usd !== 0 || cuenta.tieneUSD) && <div style={{ borderLeft: '1px solid #e6ebef', paddingLeft: 13 }}><small style={{ color: '#718096' }}>Dólares</small><div style={{ color: '#1d3445', fontSize: 25, fontWeight: 750, lineHeight: 1.35 }}>{formato(saldos.usd, 'USD')}</div></div>}
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', borderTop: '1px solid #e8edf0', paddingTop: 13, marginTop: 17, color: '#718096', fontSize: 13 }}><span>{cuenta.tipo}</span><span>{cuenta.titular}</span></div>
              {cuenta.criptomonedas?.length > 0 && <div style={{ marginTop: 14, padding: 12, borderRadius: 10, background: '#f7f5fc', border: '1px solid #e6def5' }}>
                <strong style={{ fontSize: 13, color: '#46336b' }}>Criptomonedas ({cuenta.criptomonedas.length})</strong>
                <div style={{ display: 'grid', gap: 7, marginTop: 8 }}>
                  {cuenta.criptomonedas.map((moneda, indice) => <div key={`${moneda.simbolo}-${indice}`} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, fontSize: 13 }}><span>{moneda.nombre || moneda.simbolo} {moneda.simbolo && `(${moneda.simbolo})`}</span><strong>{Number(moneda.cantidad || 0).toLocaleString('es-AR', { maximumFractionDigits: 8 })}</strong></div>)}
                </div>
              </div>}
              {(cuenta.identificador || cuenta.descripcion) && <div style={{ marginTop: 10, color: '#718096', fontSize: 12 }}>{cuenta.identificador && <div>Referencia: {cuenta.identificador}</div>}{cuenta.descripcion && <div>{cuenta.descripcion}</div>}</div>}
            </div>
          </article>
        })}
      </section>}

      <p style={{ fontSize: 12, color: '#7b8794', marginTop: 18 }}>Datos temporales: los saldos se cargan manualmente en este prototipo. Más adelante conectaremos estas cuentas con los ingresos, gastos y transferencias, y agregaremos el guardado permanente.</p>
    </main>
  )
}

export default CuentasYBilleteras
