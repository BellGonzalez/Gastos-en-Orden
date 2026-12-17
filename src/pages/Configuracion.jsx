import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, CheckCircle2, Download, FileJson, ShieldCheck, Shuffle, Upload, UserRound } from 'lucide-react'
import { avatarDicebear, estiloAvatarActual, estilosAvatares, guardarEstiloAvatar, regenerarAvatar } from '../utils/avatarDicebear'

const versionRespaldo = 1
const datosPlanVacios = { objetivos: [], ahorros: [], inversiones: [], dolares: [] }
const clavePlan = uid => `gastosEnOrden_planificacion_v1_${uid || 'local'}`
const claveSimulaciones = uid => `gastosEnOrden_simulaciones_${uid || 'local'}`

function planificacionGuardada(uid) {
  try {
    const contenido = localStorage.getItem(clavePlan(uid))
    return contenido ? { ...datosPlanVacios, ...JSON.parse(contenido) } : datosPlanVacios
  } catch {
    return datosPlanVacios
  }
}

function simulacionesGuardadas(uid) {
  try {
    return JSON.parse(localStorage.getItem(claveSimulaciones(uid)) || '[]')
  } catch {
    return []
  }
}

function Configuracion({
  usuario, ingresos, setIngresos, gastos, setGastos, tarjetas, setTarjetas,
  cuentas, setCuentas, presupuestos, setPresupuestos, estadosCuotas,
  setEstadosCuotas, deudas, setDeudas, acuerdosCompartidos,
  setAcuerdosCompartidos, personas, setPersonas
}) {
  const inputArchivo = useRef(null)
  const [mensaje, setMensaje] = useState(null)
  const [estiloAvatar, setEstiloAvatar] = useState(() => estiloAvatarActual(usuario))
  const [versionAvatar, setVersionAvatar] = useState(0)
  const uid = usuario?.uid || 'local'
  const avatar = avatarDicebear(usuario, estiloAvatar)

  function elegirAvatar(estilo) {
    guardarEstiloAvatar(usuario, estilo)
    setEstiloAvatar(estilo)
  }

  function cambiarPersonaje() {
    regenerarAvatar(usuario)
    setVersionAvatar(version => version + 1)
  }

  function descargarRespaldo() {
    try {
      const respaldo = {
        app: 'Gastos en Orden',
        version: versionRespaldo,
        usuarioId: usuario?.uid || null,
        exportadoEn: new Date().toISOString(),
        datos: {
          ingresos, gastos, tarjetas, cuentas, presupuestos, estadosCuotas,
          deudas, acuerdosCompartidos, personas,
          planificacion: planificacionGuardada(uid),
          simulaciones: simulacionesGuardadas(uid)
        }
      }
      const archivo = new Blob([JSON.stringify(respaldo, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(archivo)
      const enlace = document.createElement('a')
      enlace.href = url
      enlace.download = `gastos-en-orden-respaldo-${new Date().toISOString().slice(0, 10)}.json`
      enlace.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
      setMensaje({ tipo: 'ok', texto: 'Respaldo descargado. Guardalo en un lugar seguro.' })
    } catch {
      setMensaje({ tipo: 'error', texto: 'No pudimos crear el archivo de respaldo.' })
    }
  }

  function descargarMovimientosCsv() {
    const filas = []
    const idsMovimientos = new Set([...ingresos, ...gastos].map(item => String(item.id)))
    ingresos.filter(item => !item.recurrente).forEach(item => filas.push([
      item.fecha || '', item.moneda === 'USD' ? 'Ingreso USD' : 'Ingreso', item.concepto || '', '', item.moneda || 'ARS', item.importe || 0,
      item.cuenta || '', item.titular || '', item.descripcion || ''
    ]))
    gastos.forEach(item => filas.push([
      item.fecha || '', item.medioPago === 'Tarjeta de crédito' ? 'Compra con tarjeta' : 'Gasto', item.concepto || '', item.categoria || '', item.monedaOriginal || 'ARS', item.importe || 0,
      item.cuenta || item.tarjeta || '', item.titular || '', item.descripcion || ''
    ]))
    deudas.forEach(deuda => (deuda.pagos || []).forEach(pago => {
      if (idsMovimientos.has(String(pago.id))) return
      filas.push([pago.fecha || '', deuda.direccion === 'debo' ? 'Pago de deuda' : 'Cobro de préstamo', deuda.concepto || '', '', pago.moneda || deuda.moneda || 'ARS', pago.importe || 0, pago.cuenta || pago.cuentaNombre || '', deuda.personaNombre || '', pago.nota || ''])
    }))
    tarjetas.forEach(tarjeta => (tarjeta.calendario || []).forEach(periodo => (periodo.pagos || []).forEach(pago => filas.push([
      pago.fecha || '', 'Pago de resumen', `${tarjeta.banco || ''} ${tarjeta.marca || ''} ${periodo.periodo || ''}`.trim(), '', 'ARS', pago.importe || 0,
      pago.cuentaNombre || '', tarjeta.titular || '', pago.nota || ''
    ]))))
    cuentas.forEach(cuenta => {
      filas.push(['', 'Saldo actual', cuenta.nombre || '', '', 'ARS', cuenta.saldoARS || (cuenta.moneda === 'ARS' ? cuenta.saldo : 0) || 0, cuenta.nombre || '', cuenta.titular || '', 'Saldo registrado al exportar'])
      const saldoDolares = Number(cuenta.saldoUSD || (cuenta.moneda === 'USD' ? cuenta.saldo : 0) || 0)
      if (saldoDolares) filas.push(['', 'Saldo actual', cuenta.nombre || '', '', 'USD', saldoDolares, cuenta.nombre || '', cuenta.titular || '', 'Saldo registrado al exportar'])
    })
    const escapar = valor => `"${String(valor ?? '').replaceAll('"', '""')}"`
    const contenido = [['Fecha', 'Tipo', 'Concepto', 'Categoría', 'Moneda', 'Importe', 'Cuenta / tarjeta', 'Titular / persona', 'Detalle'], ...filas]
      .map(fila => fila.map(escapar).join(';')).join('\r\n')
    const archivo = new Blob([`\uFEFF${contenido}`], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(archivo)
    const enlace = document.createElement('a')
    enlace.href = url
    enlace.download = `gastos-en-orden-movimientos-${new Date().toISOString().slice(0, 10)}.csv`
    enlace.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  async function cargarRespaldo(evento) {
    const selector = evento.currentTarget
    const archivo = selector.files?.[0]
    if (!archivo) return
    setMensaje(null)
    try {
      const respaldo = JSON.parse(await archivo.text())
      if (respaldo.app !== 'Gastos en Orden' || respaldo.version !== versionRespaldo || !respaldo.datos) {
        throw new Error('El archivo no tiene un formato de respaldo compatible.')
      }
      if (respaldo.usuarioId && usuario?.uid && respaldo.usuarioId !== usuario.uid) {
        throw new Error('Este respaldo pertenece a otra cuenta.')
      }
      const nombresListas = ['ingresos', 'gastos', 'tarjetas', 'cuentas', 'presupuestos', 'deudas', 'acuerdosCompartidos', 'personas']
      if (nombresListas.some(nombre => !Array.isArray(respaldo.datos[nombre]))) {
        throw new Error('El respaldo está incompleto o tiene datos inválidos.')
      }
      if (!respaldo.datos.estadosCuotas || typeof respaldo.datos.estadosCuotas !== 'object' || Array.isArray(respaldo.datos.estadosCuotas)) {
        throw new Error('El respaldo no contiene estados de cuotas válidos.')
      }
      const plan = respaldo.datos.planificacion || datosPlanVacios
      if (['objetivos', 'ahorros', 'inversiones', 'dolares'].some(nombre => !Array.isArray(plan[nombre]))) {
        throw new Error('El respaldo contiene datos de planificación inválidos.')
      }
      const simulaciones = respaldo.datos.simulaciones || []
      if (!Array.isArray(simulaciones)) throw new Error('El respaldo contiene comparaciones de compra inválidas.')
      if (!window.confirm('Restaurar este respaldo reemplazará los datos cargados actualmente en la app. ¿Querés continuar?')) return

      setIngresos(respaldo.datos.ingresos)
      setGastos(respaldo.datos.gastos)
      setTarjetas(respaldo.datos.tarjetas)
      setCuentas(respaldo.datos.cuentas)
      setPresupuestos(respaldo.datos.presupuestos)
      setEstadosCuotas(respaldo.datos.estadosCuotas)
      setDeudas(respaldo.datos.deudas)
      setAcuerdosCompartidos(respaldo.datos.acuerdosCompartidos)
      setPersonas(respaldo.datos.personas)
      localStorage.setItem(clavePlan(uid), JSON.stringify(plan))
      localStorage.setItem(claveSimulaciones(uid), JSON.stringify(simulaciones))
      setMensaje({ tipo: 'ok', texto: 'Respaldo restaurado. Ya podés volver a tus módulos.' })
    } catch (error) {
      setMensaje({ tipo: 'error', texto: error.message || 'No pudimos leer ese respaldo.' })
    } finally {
      selector.value = ''
    }
  }

  return (
    <main className="main-content">
      <header className="topbar">
        <div><h1>Configuración</h1><p>Tu cuenta y el cuidado de tus datos.</p></div>
      </header>

      <section className="panel" style={{ marginTop: 22 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div className="settings-avatar" style={{ width: 50, height: 50, borderRadius: 14, background: '#eef4f0', color: '#285b47', display: 'grid', placeItems: 'center' }}><UserRound size={23} /><img key={versionAvatar} className="avatar-image" src={avatar} alt="Avatar de usuario" onError={e => { e.currentTarget.style.display = 'none' }} /></div>
          <div><h3 style={{ marginBottom: 4 }}>Cuenta activa</h3><p style={{ margin: 0, color: '#718096', fontSize: 13 }}>{usuario?.email || 'Sesión iniciada'}</p></div>
        </div>
        <p style={{ margin: '14px 0 0', color: '#718096', fontSize: 12 }}>La sesión y la contraseña se administran desde el acceso de la aplicación.</p>
      </section>

      <section className="panel">
        <div className="panel-header" style={{ flexWrap: 'wrap' }}>
          <div><h3>Elegí tu avatar</h3><small style={{ color: '#718096' }}>La selección se guarda para esta cuenta en este dispositivo.</small></div>
          <button type="button" onClick={cambiarPersonaje}><Shuffle size={15} />Otro personaje</button>
        </div>
        <div className="avatar-gallery">
          {estilosAvatares.map(estilo => <button
            key={estilo.id}
            type="button"
            className={`avatar-choice${estiloAvatar === estilo.id ? ' selected' : ''}`}
            aria-pressed={estiloAvatar === estilo.id}
            onClick={() => elegirAvatar(estilo.id)}
          >
            <span className="avatar-preview-wrap"><UserRound className="avatar-preview-fallback" size={32} /><img key={`${versionAvatar}-${estilo.id}`} className="avatar-preview" src={avatarDicebear(usuario, estilo.id)} alt="" onError={e => { e.currentTarget.style.display = 'none' }} /></span>
            <span>{estilo.nombre}</span>
            {estiloAvatar === estilo.id && <CheckCircle2 size={16} className="avatar-choice-check" />}
          </button>)}
        </div>
      </section>

      <section className="panel">
        <div style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: 8 }}><ShieldCheck size={19} color="#285b47" /><h3>Respaldo de datos</h3></div>
        <p style={{ color: '#64748b', fontSize: 13, lineHeight: 1.6, marginBottom: 18 }}>
          Los movimientos, cuentas, tarjetas y demás datos principales se guardan en tu cuenta de Firebase. También podés descargar un respaldo completo o exportar los movimientos a CSV para revisarlos en una planilla.
        </p>

        <div className="content-grid" style={{ marginTop: 0 }}>
          <article style={{ padding: 18, border: '1px solid #e5e9ed', borderRadius: 10, background: '#fbfcfd' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}><Download size={18} color="#285b47" /><strong>Descargar respaldo</strong></div>
            <p style={{ color: '#718096', fontSize: 12, lineHeight: 1.5, minHeight: 38 }}>Guarda ingresos, gastos, cuentas, tarjetas, presupuestos, cuotas, deudas, acuerdos, planificación y comparaciones en un archivo JSON.</p>
            <button className="add-button" type="button" onClick={descargarRespaldo}><Download size={16} />Descargar archivo</button>
            <button type="button" onClick={descargarMovimientosCsv} style={{ marginLeft: 8 }}><Download size={16} />Movimientos CSV</button>
          </article>

          <article style={{ padding: 18, border: '1px solid #e5e9ed', borderRadius: 10, background: '#fbfcfd' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}><Upload size={18} color="#285b47" /><strong>Restaurar respaldo</strong></div>
            <p style={{ color: '#718096', fontSize: 12, lineHeight: 1.5, minHeight: 38 }}>Carga un archivo exportado desde Gastos en Orden. Al confirmar, reemplaza los datos actuales de la app.</p>
            <input ref={inputArchivo} type="file" accept=".json,application/json" onChange={cargarRespaldo} style={{ display: 'none' }} />
            <button type="button" onClick={() => inputArchivo.current?.click()}><FileJson size={16} />Elegir respaldo JSON</button>
          </article>
        </div>

        {mensaje && <p role="status" style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '16px 0 0', color: mensaje.tipo === 'ok' ? '#28724f' : '#a33c37', fontSize: 13 }}>
          {mensaje.tipo === 'ok' ? <CheckCircle2 size={17} /> : <AlertTriangle size={17} />}{mensaje.texto}
        </p>}
      </section>

      <section className="panel">
        <h3 style={{ marginBottom: 8 }}>Módulos financieros</h3>
        <p style={{ color: '#718096', fontSize: 13, marginBottom: 14 }}>Los importes de cuentas, ahorros y dólares se muestran en sus monedas originales, sin conversiones automáticas.</p>
        <Link to="/dolares" style={{ color: '#285b47', fontSize: 13, fontWeight: 600 }}>Ver cotizaciones actuales del dólar →</Link>
      </section>

      <p style={{ display: 'flex', alignItems: 'center', gap: 7, margin: '14px 4px', color: '#718096', fontSize: 11 }}><AlertTriangle size={14} />Los archivos de respaldo incluyen información financiera. Guardalos en un lugar privado.</p>
    </main>
  )
}

export default Configuracion
