import { useEffect, useMemo, useState } from 'react'
import { saldoARS, saldoUSD, actualizarSaldoARS, actualizarSaldoUSD } from '../utils/saldosCuentas.js'
import { Plus, Receipt, Pencil, Trash2, X, Check, Filter, Layers, List, ChevronDown, ChevronUp, Tag, RefreshCw } from 'lucide-react'

const formularioInicial = {
  concepto: '', importe: '', fecha: new Date().toISOString().slice(0, 10),
  categoria: 'Alimentación', subcategoria: '', medioPago: 'Débito', cuenta: '', cuentaId: '', monedaCuenta: 'ARS',
  titular: '', compartido: false, personaCompartidaId: '', modalidadCompartido: 'importe', importeCompartido: '', porcentajeCompartido: '', esCuotas: false,
  cantidadCuotas: '1', tarjeta: '', tarjetaId: '', ultimos4: '', grupo: '', descripcion: '',
  monedaOriginal: 'ARS', cotizacionManual: '', impuestosARS: '', importeFinalARS: '', primerPeriodo: new Date().toISOString().slice(0, 7)
}

const categorias = {
  'Alimentación': ['Supermercado', 'Almacén', 'Carnicería', 'Verdulería', 'Delivery', 'Restaurantes'],
  'Vivienda': ['Alquiler', 'Expensas', 'Electricidad', 'Gas', 'Agua', 'Internet', 'Mantenimiento'],
  'Transporte': ['Combustible', 'Transporte público', 'Taxi / aplicación', 'Estacionamiento'],
  'Salud': ['Medicamentos', 'Consultas', 'Estudios', 'Obra social'],
  'Compras': ['Indumentaria', 'Tecnología', 'Hogar', 'Regalos'],
  'Mascotas': ['Alimento', 'Veterinaria', 'Accesorios'],
  'Educación': ['Cursos', 'Libros', 'Materiales'],
  'Entretenimiento': ['Salidas', 'Streaming', 'Deportes'],
  'Impuestos y servicios': ['Impuestos', 'Servicios'],
  'Otros': ['Varios']
}

const monedaARS = valor => Number(valor || 0).toLocaleString('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 2 })
const monedaUSD = valor => Number(valor || 0).toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 })
const fechaBonita = fecha => fecha ? fecha.split('-').reverse().join('/') : '—'

function normalizar(texto = '') {
  return texto.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w\s]/g, ' ').replace(/\s+/g, ' ').trim()
}
function sugerirGrupo(gasto) {
  const texto = normalizar(`${gasto.concepto} ${gasto.cuenta || ''}`)
  if (/\bcoto\b/.test(texto)) return 'Coto'
  if (/\bcarrefour\b/.test(texto)) return 'Carrefour'
  if (/\bdia\b/.test(texto)) return 'Día'
  if (/\bchango mas\b/.test(texto)) return 'Chango Más'
  if (gasto.categoria === 'Mascotas' || /perro|gato|mascota|alimento animal|comida animal/.test(texto)) return 'Alimentación de mascotas'
  if (gasto.categoria === 'Transporte' && /combustible|nafta|gasoil/.test(texto)) return 'Combustible'
  return gasto.grupo?.trim() || gasto.concepto.trim()
}
function valorARS(gasto) {
  if (gasto.monedaOriginal === 'USD') {
    return Number(gasto.importeFinalARS || gasto.equivalenteARS || 0)
  }
  return Number(gasto.importe || 0)
}

function Gastos({ gastos, setGastos, tarjetas = [], personas = [], acuerdos = [], setAcuerdos = () => {}, cuentas = [], setCuentas = () => {} }) {
  const [formulario, setFormulario] = useState(formularioInicial)
  const [mostrarFormulario, setMostrarFormulario] = useState(false)
  const [editandoId, setEditandoId] = useState(null)
  const [mes, setMes] = useState(new Date().toISOString().slice(0, 7))
  const [filtroCategoria, setFiltroCategoria] = useState('Todas')
  const [vista, setVista] = useState('movimientos')
  const [gruposAbiertos, setGruposAbiertos] = useState({})
  const [filtroGrupo, setFiltroGrupo] = useState('')
  const [cotizacion, setCotizacion] = useState(null)
  const [cargandoCotizacion, setCargandoCotizacion] = useState(false)
  const [errorCotizacion, setErrorCotizacion] = useState('')

  async function actualizarCotizacion() {
    setCargandoCotizacion(true)
    setErrorCotizacion('')
    try {
      const respuesta = await fetch('https://monedapi.ar/api/v2/usd/tarjeta')
      if (!respuesta.ok) throw new Error(`La API respondió ${respuesta.status}`)
      const dato = await respuesta.json()
      if (typeof dato.sell !== 'number' || dato.sell <= 0) throw new Error('La API todavía no publicó el dólar tarjeta.')
      setCotizacion(dato)
    } catch (error) {
      setErrorCotizacion('No pudimos obtener el dólar tarjeta. Podés ingresar una cotización manual.')
    } finally {
      setCargandoCotizacion(false)
    }
  }

  useEffect(() => { actualizarCotizacion() }, [])

  const gastosConPagosTarjeta = useMemo(() => {
    const idsGuardados = new Set(gastos.filter(g => g.origen === 'pago-resumen-tarjeta').map(g => String(g.pagoTarjetaId ?? g.id)))
    const pagos = tarjetas.flatMap(tarjeta => (tarjeta.calendario || []).flatMap(periodo => (periodo.pagos || [])
      .filter(pago => !idsGuardados.has(String(pago.id)))
      .map(pago => ({
        id: `pago-resumen-${tarjeta.id}-${periodo.id}-${pago.id}`,
        pagoTarjetaId: pago.id,
        origen: 'pago-resumen-tarjeta',
        concepto: `Pago de resumen · ${tarjeta.banco} ${tarjeta.marca} •••• ${tarjeta.ultimos4}`,
        importe: Number(pago.importe || 0), fecha: pago.fecha || '', categoria: 'Pago de tarjeta',
        medioPago: 'Pago desde cuenta', cuenta: pago.cuentaNombre || '', cuentaId: pago.cuentaId || '',
        titular: tarjeta.titular || personas[0]?.nombre || '', monedaOriginal: 'ARS', periodoResumen: periodo.periodo,
        descripcion: pago.nota || `Pago del resumen ${periodo.periodo}`
      }))))
    return [...gastos, ...pagos]
  }, [gastos, tarjetas, personas])

  const gastosFiltrados = useMemo(() => gastosConPagosTarjeta.filter(gasto =>
    gasto.fecha?.slice(0, 7) === mes &&
    (filtroCategoria === 'Todas' || (filtroCategoria === 'Pagos de tarjeta' ? gasto.origen === 'pago-resumen-tarjeta' : gasto.categoria === filtroCategoria))
  ), [gastosConPagosTarjeta, mes, filtroCategoria])

  // En el estimativo mensual, una compra financiada aporta solo la cuota
  // correspondiente al período seleccionado. El historial conserva el total
  // original de la compra y el Dashboard no se modifica.
  function importeCuotaDelPeriodo(gasto, periodo) {
    if (gasto.medioPago !== 'Tarjeta de crédito' || !gasto.esCuotas) return 0
    const cantidad = Math.max(1, Number(gasto.cantidadCuotas) || 1)
    const primerPeriodo = gasto.primerPeriodo || gasto.fecha?.slice(0, 7)
    if (!primerPeriodo) return 0
    const [anioInicio, mesInicio] = primerPeriodo.split('-').map(Number)
    const [anioActual, mesActual] = periodo.split('-').map(Number)
    const diferencia = (anioActual - anioInicio) * 12 + (mesActual - mesInicio)
    if (diferencia < 0 || diferencia >= cantidad) return 0
    const centavos = Math.round(valorARS(gasto) * 100)
    const base = Math.floor(centavos / cantidad)
    const resto = centavos - base * cantidad
    return (base + (diferencia < resto ? 1 : 0)) / 100
  }

  const totalMes = gastos.reduce((total, gasto) => {
    if (filtroCategoria !== 'Todas' && gasto.categoria !== filtroCategoria) return total
    if (gasto.medioPago === 'Tarjeta de crédito' && gasto.esCuotas) {
      return total + importeCuotaDelPeriodo(gasto, mes)
    }
    return gasto.fecha?.slice(0, 7) === mes ? total + valorARS(gasto) : total
  }, 0)
  const totalUSD = gastosFiltrados.reduce((total, gasto) => total + (gasto.monedaOriginal === 'USD' ? Number(gasto.importe || 0) : 0), 0)

  const grupos = useMemo(() => {
    const mapa = new Map()
    gastosFiltrados.filter(gasto => gasto.origen !== 'pago-resumen-tarjeta').forEach(gasto => {
      const nombre = sugerirGrupo(gasto)
      if (!mapa.has(nombre)) mapa.set(nombre, [])
      mapa.get(nombre).push(gasto)
    })
    return [...mapa.entries()].map(([nombre, items]) => ({
      nombre, items: items.sort((a, b) => b.fecha.localeCompare(a.fecha)),
      total: items.reduce((suma, item) => suma + valorARS(item), 0)
    })).filter(grupo => !filtroGrupo || normalizar(grupo.nombre).includes(normalizar(filtroGrupo)))
      .sort((a, b) => b.total - a.total)
  }, [gastosFiltrados, filtroGrupo])

  function cambiarCampo(e) {
    const { name, value, type, checked } = e.target
    setFormulario(actual => ({
      ...actual, [name]: type === 'checkbox' ? checked : value,
      ...(name === 'categoria' ? { subcategoria: '' } : {}),
      ...(name === 'medioPago' && value !== 'Tarjeta de crédito' ? { esCuotas: false, cantidadCuotas: '1', tarjeta: '', tarjetaId: '', ultimos4: '' } : {}),
      ...(name === 'monedaOriginal' && value === 'ARS' ? { cotizacionManual: '', impuestosARS: '', importeFinalARS: '', monedaCuenta: 'ARS' } : {}),
      ...(name === 'monedaOriginal' && value === 'USD' ? { monedaCuenta: 'USD' } : {})
    }))
  }

  function nuevoGasto() {
    setEditandoId(null)
    const otrasPersonas = personas.filter(p => p.id !== personas[0]?.id)
    setFormulario({ ...formularioInicial, titular: personas[0]?.nombre || '', personaCompartidaId: otrasPersonas[0]?.id || '', cotizacionManual: cotizacion?.sell ? String(cotizacion.sell) : '' })
    setMostrarFormulario(true)
  }
  function editarGasto(gasto) {
    if (['pago-deuda', 'pago-resumen-tarjeta'].includes(gasto.origen)) {
      window.alert(gasto.origen === 'pago-deuda' ? 'Este movimiento se administra desde Deudas y préstamos para mantener alineados el pago y la cuenta.' : 'Este movimiento se administra desde Tarjetas para mantener alineados el pago y el resumen.')
      return
    }
    setEditandoId(gasto.id)
    const cuenta = cuentas.find(c => String(c.id) === String(gasto.cuentaId)) || cuentas.find(c => c.nombre === gasto.cuenta)
    setFormulario({ ...formularioInicial, ...gasto, cuentaId: cuenta ? String(cuenta.id) : '', monedaCuenta: gasto.monedaCuenta || gasto.monedaOriginal || 'ARS', tarjetaId: gasto.tarjetaId ? String(gasto.tarjetaId) : '', importe: String(gasto.importe), cantidadCuotas: String(gasto.cantidadCuotas || 1),
      cotizacionManual: String(gasto.cotizacionUsada || '') })
    setMostrarFormulario(true)
  }

  function guardarGasto(e) {
    e.preventDefault()
    const importe = Number(formulario.importe)
    if (!Number.isFinite(importe) || importe <= 0) {
      window.alert('Ingresá un importe válido.')
      return
    }
    const cotizacionUsada = formulario.monedaOriginal === 'USD'
      ? Number(formulario.cotizacionManual || cotizacion?.sell || 0) : null
    if (formulario.monedaOriginal === 'USD' && (!cotizacionUsada || cotizacionUsada <= 0)) {
      window.alert('Ingresá una cotización válida para calcular el equivalente en pesos.')
      return
    }
    const equivalenteARS = formulario.monedaOriginal === 'USD' ? importe * cotizacionUsada : importe
    const datos = {
      ...formulario, concepto: formulario.concepto.trim(), importe,
      cantidadCuotas: formulario.medioPago === 'Tarjeta de crédito' && formulario.esCuotas ? Number(formulario.cantidadCuotas) : 1,
      tarjetaId: formulario.tarjetaId ? Number(formulario.tarjetaId) : null,
      ultimos4: formulario.ultimos4.trim(), grupo: formulario.grupo.trim(),
      cotizacionUsada, equivalenteARS,
      impuestosARS: Number(formulario.impuestosARS || 0),
      importeFinalARS: formulario.importeFinalARS === '' ? null : Number(formulario.importeFinalARS),
      fechaCotizacion: formulario.monedaOriginal === 'USD' ? new Date().toISOString() : null
    }
    const gastoAnterior = editandoId !== null ? gastos.find(g => String(g.id) === String(editandoId)) : null
    const pagoConCuenta = datos.medioPago !== 'Tarjeta de crédito'
    let cuentaNueva = null
    if (pagoConCuenta) {
      cuentaNueva = cuentas.find(c => String(c.id) === String(formulario.cuentaId))
      if (!cuentaNueva) {
        window.alert(cuentas.length ? 'Elegí la cuenta o billetera de la que salió el dinero.' : 'Primero creá una cuenta o billetera para registrar desde dónde salió el dinero.')
        return
      }
      datos.cuentaId = cuentaNueva.id
      datos.cuenta = cuentaNueva.nombre
      datos.monedaCuenta = datos.monedaOriginal === 'USD' ? (formulario.monedaCuenta || 'USD') : 'ARS'
      if (datos.monedaCuenta === 'USD' && datos.monedaOriginal !== 'USD') {
        window.alert('Un gasto en pesos debe descontarse de un saldo en pesos.')
        return
      }
      datos.afectaSaldo = true
      const importeDebitado = datos.monedaCuenta === 'USD' ? importe : (datos.monedaOriginal === 'USD' ? Number(datos.importeFinalARS ?? datos.equivalenteARS) : importe)
      const disponibleActual = datos.monedaCuenta === 'USD' ? saldoUSD(cuentaNueva) : saldoARS(cuentaNueva)
      const cuentaAnterior = gastoAnterior?.afectaSaldo
        ? cuentas.find(c => String(c.id) === String(gastoAnterior.cuentaId)) || cuentas.find(c => c.nombre === gastoAnterior.cuenta)
        : null
      const importeAnterior = cuentaAnterior && String(cuentaAnterior.id) === String(cuentaNueva.id) && (gastoAnterior.monedaCuenta || 'ARS') === datos.monedaCuenta
        ? ((gastoAnterior.monedaCuenta || 'ARS') === 'USD' ? Number(gastoAnterior.importe || 0) : valorARS(gastoAnterior))
        : 0
      if (importeDebitado > disponibleActual + importeAnterior + 0.000001) {
        window.alert(`Saldo insuficiente en ${cuentaNueva.nombre}. Disponible para este gasto: ${(datos.monedaCuenta === 'USD' ? monedaUSD : monedaARS)(disponibleActual + importeAnterior)}.`)
        return
      }
    } else {
      datos.cuentaId = ''
      datos.cuenta = ''
      datos.afectaSaldo = false
    }
    if (datos.medioPago === 'Tarjeta de crédito' && datos.ultimos4 && !/^\d{4}$/.test(datos.ultimos4)) {
      window.alert('Ingresá los últimos cuatro dígitos de la tarjeta.')
      return
    }
    const gastoId = editandoId !== null ? editandoId : Date.now()
    const personaPagadora = personas.find(p => p.nombre === datos.titular)
    const personaCompartida = personas.find(p => String(p.id) === String(datos.personaCompartidaId))
    const totalEnPesos = datos.monedaOriginal === 'USD'
      ? Number(datos.importeFinalARS ?? datos.equivalenteARS ?? 0)
      : Number(datos.importe || 0)
    const porcentajeCompartido = Number(datos.porcentajeCompartido || 0)
    const montoCompartido = datos.modalidadCompartido === 'porcentaje'
      ? Math.round(totalEnPesos * porcentajeCompartido) / 100
      : Number(datos.importeCompartido || 0)
    if (datos.compartido) {
      if (!personaPagadora || !personaCompartida) {
        window.alert('No pudimos identificar a quién paga y a quién corresponde la parte compartida. Revisá Personas.')
        return
      }
      if (String(personaPagadora.id) === String(personaCompartida.id)) {
        window.alert('La persona que paga no puede ser también la persona a la que se le cobra su parte.')
        return
      }
      if (datos.modalidadCompartido === 'porcentaje' && (!Number.isFinite(porcentajeCompartido) || porcentajeCompartido <= 0 || porcentajeCompartido >= 100)) {
        window.alert('Ingresá un porcentaje mayor a 0% y menor a 100%.')
        return
      }
      if (!Number.isFinite(montoCompartido) || montoCompartido <= 0 || montoCompartido >= totalEnPesos) {
        window.alert('La parte compartida debe ser mayor a cero y menor que el total del gasto.')
        return
      }
    }
    if (datos.compartido) datos.importeCompartido = montoCompartido
    if (gastoAnterior?.afectaSaldo) {
      const cuentaAnterior = cuentas.find(c => String(c.id) === String(gastoAnterior.cuentaId)) || cuentas.find(c => c.nombre === gastoAnterior.cuenta)
      const monedaAnterior = gastoAnterior.monedaCuenta || 'ARS'
      const montoAnterior = monedaAnterior === 'USD' ? Number(gastoAnterior.importe || 0) : valorARS(gastoAnterior)
      if (cuentaAnterior) setCuentas(actual => actual.map(c => String(c.id) !== String(cuentaAnterior.id) ? c : monedaAnterior === 'USD' ? actualizarSaldoUSD(c, montoAnterior) : actualizarSaldoARS(c, montoAnterior)))
    }
    if (datos.afectaSaldo && cuentaNueva) {
      const montoNuevo = datos.monedaCuenta === 'USD' ? importe : (datos.monedaOriginal === 'USD' ? Number(datos.importeFinalARS ?? datos.equivalenteARS) : importe)
      setCuentas(actual => actual.map(c => String(c.id) !== String(cuentaNueva.id) ? c : datos.monedaCuenta === 'USD' ? actualizarSaldoUSD(c, -montoNuevo) : actualizarSaldoARS(c, -montoNuevo)))
    }
    if (editandoId !== null) setGastos(actual => actual.map(gasto => gasto.id === editandoId ? { ...gasto, ...datos } : gasto))
    else setGastos(actual => [...actual, { ...datos, id: gastoId }])

    if (datos.compartido) {
      const acuerdoAnterior = acuerdos.find(a => String(a.gastoId) === String(gastoId))
      const participacionAnterior = acuerdoAnterior?.participaciones?.find(p => String(p.personaId) === String(personaCompartida.id))
      const nuevaParteCompartida = {
        id: participacionAnterior?.id || `parte-${gastoId}-${personaCompartida.id}`,
        personaId: personaCompartida.id,
        importe: montoCompartido,
        pagos: participacionAnterior?.pagos || []
      }
      const nuevaPartePagadora = {
        id: acuerdoAnterior?.participaciones?.find(p => String(p.personaId) === String(personaPagadora.id))?.id || `parte-${gastoId}-${personaPagadora.id}`,
        personaId: personaPagadora.id,
        importe: Math.max(0, (datos.monedaOriginal === 'USD' ? Number(datos.importeFinalARS ?? datos.equivalenteARS ?? 0) : Number(datos.importe || 0)) - montoCompartido),
        pagos: acuerdoAnterior?.participaciones?.find(p => String(p.personaId) === String(personaPagadora.id))?.pagos || []
      }
      const nuevoAcuerdo = {
        gastoId,
        pagadorId: String(personaPagadora.id),
        participaciones: [nuevaParteCompartida, nuevaPartePagadora]
      }
      setAcuerdos(actual => acuerdoAnterior
        ? actual.map(a => String(a.gastoId) === String(gastoId) ? nuevoAcuerdo : a)
        : [...actual, nuevoAcuerdo])
    } else if (editandoId !== null) {
      setAcuerdos(actual => actual.filter(a => String(a.gastoId) !== String(gastoId)))
    }
    setFormulario(formularioInicial); setEditandoId(null); setMostrarFormulario(false)
  }

  function eliminarGasto(id) {
    const gasto = gastos.find(item => String(item.id) === String(id))
    if (['pago-deuda', 'pago-resumen-tarjeta'].includes(gasto?.origen)) {
      window.alert(gasto.origen === 'pago-deuda' ? 'Este movimiento se administra desde Deudas y préstamos para mantener alineados el pago y la cuenta.' : 'Este movimiento se administra desde Tarjetas para mantener alineados el pago y el resumen.')
      return
    }
    if (!window.confirm('¿Querés eliminar este gasto?')) return
    if (gasto?.afectaSaldo) {
      const cuenta = cuentas.find(c => String(c.id) === String(gasto.cuentaId)) || cuentas.find(c => c.nombre === gasto.cuenta)
      if (cuenta) {
        const monedaCuenta = gasto.monedaCuenta || 'ARS'
        const importe = monedaCuenta === 'USD' ? Number(gasto.importe || 0) : valorARS(gasto)
        setCuentas(actual => actual.map(c => String(c.id) !== String(cuenta.id) ? c : monedaCuenta === 'USD' ? actualizarSaldoUSD(c, importe) : actualizarSaldoARS(c, importe)))
      }
    }
    setGastos(actual => actual.filter(gasto => gasto.id !== id))
  }

  function renderMovimiento(gasto) {
    return <div key={gasto.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', padding: 12, background: '#f8fafc', borderRadius: 10 }}>
      <div>
        <strong>{gasto.concepto}</strong>
        <div style={{ color: '#64748b', fontSize: 13 }}>{fechaBonita(gasto.fecha)} · {gasto.origen === 'pago-resumen-tarjeta' ? `Pago del resumen ${gasto.periodoResumen}` : `${gasto.categoria}${gasto.subcategoria ? ` / ${gasto.subcategoria}` : ''} · ${gasto.medioPago}`} · {gasto.titular}</div>
        {gasto.origen === 'pago-resumen-tarjeta' && <small style={{ display: 'block', color: '#24634f' }}>Pago aplicado desde {gasto.cuenta || 'la cuenta elegida'}. No se vuelve a sumar como consumo.</small>}
        {gasto.monedaOriginal === 'USD' && <small style={{ display: 'block', color: '#475569' }}>
          {monedaUSD(gasto.importe)} · Cotización guardada: {monedaARS(gasto.cotizacionUsada)} · Estimado: {monedaARS(gasto.equivalenteARS)}
          {gasto.importeFinalARS != null ? ` · Final del resumen: ${monedaARS(gasto.importeFinalARS)}` : ' · A confirmar en resumen'}
        </small>}
        {gasto.medioPago === 'Tarjeta de crédito' && <small>{gasto.tarjeta} {gasto.ultimos4 ? `•••• ${gasto.ultimos4}` : ''}{gasto.esCuotas ? ` · Compra financiada: ${gasto.cantidadCuotas} cuotas de ${monedaARS((Math.round(Number(gasto.importe || 0) * 100) / Math.max(1, Number(gasto.cantidadCuotas) || 1)) / 100)} · desde ${gasto.primerPeriodo || 'período sin definir'}` : ' · Pago en un solo resumen'}</small>}
        {gasto.medioPago !== 'Tarjeta de crédito' && gasto.cuenta && <small style={{ display: 'block' }}>Descontado de {gasto.cuenta}{gasto.monedaCuenta === 'USD' ? ' · saldo USD' : ' · saldo ARS'}</small>}
        {gasto.medioPago === 'Tarjeta de crédito' && <small style={{ display: 'block' }}>Se descuenta de la cuenta al saldar el resumen</small>}
        {gasto.compartido && <small style={{ display: 'block' }}>Parte de {personas.find(p => String(p.id) === String(gasto.personaCompartidaId))?.nombre || 'otra persona'}: {monedaARS(gasto.importeCompartido || (gasto.modalidadCompartido === 'porcentaje' ? valorARS(gasto) * Number(gasto.porcentajeCompartido || 0) / 100 : 0))}</small>}
        {gasto.descripcion && <small style={{ display: 'block' }}>{gasto.descripcion}</small>}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <strong style={{ color: gasto.origen === 'pago-resumen-tarjeta' ? '#64748b' : undefined }}>{gasto.origen === 'pago-resumen-tarjeta' ? '− ' : ''}{gasto.monedaOriginal === 'USD' ? monedaUSD(gasto.importe) : monedaARS(gasto.importe)}</strong>
        {['pago-deuda', 'pago-resumen-tarjeta'].includes(gasto.origen) ? <small>Gestionar desde {gasto.origen === 'pago-deuda' ? 'Deudas' : 'Tarjetas'}</small> : <><button type="button" aria-label="Editar gasto" onClick={() => editarGasto(gasto)}><Pencil size={16} /></button><button type="button" aria-label="Eliminar gasto" onClick={() => eliminarGasto(gasto.id)}><Trash2 size={16} /></button></>}
      </div>
    </div>
  }

  const cotizacionFormulario = Number(formulario.cotizacionManual || cotizacion?.sell || 0)
  const estimacionFormulario = Number(formulario.importe || 0) * cotizacionFormulario

  return (
    <main className="main-content">
      <header className="topbar"><div><h1>Gastos</h1><p>Registrá y organizá tus consumos y pagos.</p></div></header>
      <section className="welcome"><div><h2>Mis gastos</h2><p>Controlá en qué se va tu dinero.</p></div><button className="add-button" type="button" onClick={nuevoGasto}><Plus size={17} /> Registrar gasto</button></section>

      <section className="panel" style={{ marginBottom: 18 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <div><strong>Cotización de referencia · Dólar tarjeta</strong><div style={{ fontSize: 20, fontWeight: 700, marginTop: 4 }}>{cotizacion ? monedaARS(cotizacion.sell) : 'No disponible'}</div>
            <small style={{ color: '#64748b' }}>{cotizacion ? `Actualizada: ${new Date(cotizacion.lastScrapedAt || cotizacion.updatedAt).toLocaleString('es-AR')}` : 'La cotización puede cargarse manualmente al registrar un gasto.'}</small>
          </div>
          <button type="button" onClick={actualizarCotizacion} disabled={cargandoCotizacion}><RefreshCw size={16} /> {cargandoCotizacion ? 'Consultando...' : 'Actualizar'}</button>
        </div>
        {errorCotizacion && <p style={{ color: '#b45309', marginBottom: 0 }}>{errorCotizacion}</p>}
      </section>

      <section className="summary-grid">
        <div className="summary-card"><span>Total estimado del mes en pesos</span><h2>{monedaARS(totalMes)}</h2><small>{gastosFiltrados.length} movimiento(s)</small></div>
        <div className="summary-card"><span>Consumos registrados en USD</span><h2>{monedaUSD(totalUSD)}</h2><small>Se conserva la moneda original</small></div>
        <div className="summary-card"><span>Grupos de gastos</span><h2>{grupos.length}</h2><small>Compras relacionadas</small></div>
      </section>

      <section className="panel" style={{ display: 'flex', gap: 16, flexWrap: 'wrap', alignItems: 'center', marginBottom: 18 }}>
        <label>Mes <input type="month" value={mes} onChange={e => setMes(e.target.value)} /></label>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Filter size={16} /> Categoría
          <select value={filtroCategoria} onChange={e => setFiltroCategoria(e.target.value)}><option>Todas</option><option>Pagos de tarjeta</option>{Object.keys(categorias).map(c => <option key={c}>{c}</option>)}</select>
        </label>
      </section>

      {mostrarFormulario && <section className="panel">
        <div className="panel-header"><h3>{editandoId !== null ? 'Editar gasto' : 'Nuevo gasto'}</h3><button type="button" onClick={() => setMostrarFormulario(false)}><X size={19} /></button></div>
        <form onSubmit={guardarGasto} className="card-form">
          <label>Concepto<input name="concepto" value={formulario.concepto} onChange={cambiarCampo} placeholder="Ej. Netflix, compra Coto" required /></label>
          <label>Moneda del consumo<select name="monedaOriginal" value={formulario.monedaOriginal} onChange={cambiarCampo}><option value="ARS">Pesos argentinos (ARS)</option><option value="USD">Dólares (USD)</option></select><small>Elegí la moneda que figura en la factura o resumen.</small></label>
          <label>{formulario.monedaOriginal === 'USD' ? 'Importe original en dólares' : 'Importe facturado en pesos'}<input type="number" name="importe" value={formulario.importe} onChange={cambiarCampo} min="0.01" step="0.01" required /></label>
          {formulario.monedaOriginal === 'USD' && <>
            <label>Cotización dólar tarjeta (ARS por USD)<input type="number" name="cotizacionManual" value={formulario.cotizacionManual || (cotizacion?.sell ? String(cotizacion.sell) : '')} onChange={cambiarCampo} min="0.01" step="0.01" placeholder="Ingresar cotización" required /><small>Se completa con la API cuando está disponible. Podés corregirla manualmente.</small></label>
            <div className="summary-card" style={{ gridColumn: '1 / -1' }}><span>Equivalente estimado (sin liquidación definitiva)</span><h2>{monedaARS(estimacionFormulario)}</h2><small>La cotización se guarda con este movimiento. El banco puede aplicar importes e impuestos diferentes.</small></div>
            <label>Impuestos / percepciones del resumen (ARS, opcional)<input type="number" name="impuestosARS" value={formulario.impuestosARS} onChange={cambiarCampo} min="0" step="0.01" /></label>
            <label>Importe final liquidado en pesos (cuando llegue el resumen)<input type="number" name="importeFinalARS" value={formulario.importeFinalARS} onChange={cambiarCampo} min="0" step="0.01" placeholder="Dejar vacío hasta conocerlo" /></label>
          </>}
          <label>Fecha de compra / pago<input type="date" name="fecha" value={formulario.fecha} onChange={cambiarCampo} required /></label>
          <label>Categoría<select name="categoria" value={formulario.categoria} onChange={cambiarCampo}>{Object.keys(categorias).map(c => <option key={c}>{c}</option>)}</select></label>
          <label>Subcategoría<select name="subcategoria" value={formulario.subcategoria} onChange={cambiarCampo}><option value="">Seleccionar</option>{(categorias[formulario.categoria] || []).map(s => <option key={s}>{s}</option>)}</select></label>
          <label>Medio de pago<select name="medioPago" value={formulario.medioPago} onChange={cambiarCampo}><option>Efectivo</option><option>Débito</option><option>Transferencia</option><option>Tarjeta de crédito</option><option>Billetera virtual</option></select></label>
          {formulario.medioPago !== 'Tarjeta de crédito' ? <>
            <label>Cuenta / billetera<select name="cuentaId" value={formulario.cuentaId || ''} onChange={e => {
              const cuenta = cuentas.find(c => String(c.id) === String(e.target.value))
              setFormulario(actual => ({ ...actual, cuentaId: e.target.value, cuenta: cuenta?.nombre || '' }))
            }} required><option value="">Seleccionar de dónde sale el dinero</option>{cuentas.map(c => <option key={c.id} value={c.id}>{c.nombre} · {monedaARS(saldoARS(c))}{saldoUSD(c) ? ` · ${monedaUSD(saldoUSD(c))}` : ''}</option>)}</select></label>
            {formulario.monedaOriginal === 'USD' && <label>Descontar de<select name="monedaCuenta" value={formulario.monedaCuenta || 'USD'} onChange={cambiarCampo}><option value="USD">Saldo en dólares (USD)</option><option value="ARS">Saldo en pesos (equivalente del gasto)</option></select></label>}
          </> : <div className="summary-card" style={{ gridColumn: '1 / -1' }}><strong>Compra con tarjeta de crédito</strong><small>El gasto se suma al resumen de la tarjeta. La cuenta se descuenta cuando registres el pago del resumen.</small></div>}
          <label>Titular<select name="titular" value={formulario.titular} onChange={cambiarCampo} required><option value="">Seleccionar persona</option>{personas.map(p => <option key={p.id} value={p.nombre}>{p.nombre} {p.apellido || ''}</option>)}</select></label>
          <label>Grupo de compras (opcional)<input name="grupo" value={formulario.grupo} onChange={cambiarCampo} placeholder="Ej. Coto, Alimento mascotas" /></label>
          {formulario.medioPago === 'Tarjeta de crédito' && <>
            <label>Tarjeta utilizada<select name="tarjetaId" value={formulario.tarjetaId} onChange={e => {
              const seleccionada = tarjetas.find(item => String(item.id) === e.target.value)
              setFormulario(actual => ({ ...actual, tarjetaId: e.target.value, tarjeta: seleccionada ? `${seleccionada.banco} ${seleccionada.marca}` : '', ultimos4: seleccionada?.ultimos4 || '' }))
            }} required><option value="">Seleccionar tarjeta registrada</option>{tarjetas.map(item => <option key={item.id} value={item.id}>{item.banco} · {item.marca} •••• {item.ultimos4} · {item.titular}{item.tipo === 'Adicional' ? ' (adicional)' : ''}</option>)}</select>{tarjetas.length === 0 && <small>Primero registrá una tarjeta en el módulo Tarjetas.</small>}</label>
            <label>Últimos cuatro dígitos<input name="ultimos4" value={formulario.ultimos4} readOnly placeholder="Se completa al elegir la tarjeta" /></label>
            <label style={{ display: 'flex', alignItems: 'center', gap: 9 }}><input type="checkbox" name="esCuotas" checked={formulario.esCuotas} onChange={cambiarCampo} style={{ width: 'auto' }} /> Compra en cuotas</label>
            {formulario.esCuotas && <>
              <label>Cantidad de cuotas<input type="number" name="cantidadCuotas" min="2" max="60" value={formulario.cantidadCuotas} onChange={cambiarCampo} required /></label>
              <label>Primer período de cobro<input type="month" name="primerPeriodo" value={formulario.primerPeriodo} onChange={cambiarCampo} required /><small>Indicá el mes en que aparece la primera cuota en el resumen.</small></label>
            </>}
          </>}
          <label style={{ display: 'flex', alignItems: 'center', gap: 9, gridColumn: '1 / -1' }}><input type="checkbox" name="compartido" checked={formulario.compartido} onChange={cambiarCampo} style={{ width: 'auto' }} /> Este gasto incluye una parte que otra persona me tiene que devolver</label>
          {formulario.compartido && <>
            <label>¿Quién me tiene que pagar?<select name="personaCompartidaId" value={formulario.personaCompartidaId} onChange={cambiarCampo} required><option value="">Seleccionar persona</option>{personas.filter(p => p.nombre !== formulario.titular).map(p => <option key={p.id} value={p.id}>{p.nombre} {p.apellido || ''}</option>)}</select></label>
            <label>¿Cómo querés calcular su parte?<select name="modalidadCompartido" value={formulario.modalidadCompartido || 'importe'} onChange={e => setFormulario(actual => ({ ...actual, modalidadCompartido: e.target.value, importeCompartido: '', porcentajeCompartido: '' }))}><option value="importe">Sé el importe exacto</option><option value="porcentaje">Quiero indicar un porcentaje</option></select></label>
            {formulario.modalidadCompartido === 'porcentaje'
              ? <label>Porcentaje que le corresponde<input type="number" name="porcentajeCompartido" min="0.01" max="99.99" step="0.01" value={formulario.porcentajeCompartido || ''} onChange={cambiarCampo} placeholder="Ej. 50" required /><small>Sobre el total del gasto. Se calcula automáticamente cuánto te debe.</small></label>
              : <label>Importe que me tiene que devolver<input type="number" name="importeCompartido" min="0.01" step="0.01" value={formulario.importeCompartido} onChange={cambiarCampo} placeholder="Ej. 75000" required /><small>Ingresá el monto exacto que te tiene que transferir.</small></label>}
          </>}
          <label style={{ gridColumn: '1 / -1' }}>Descripción / notas<input name="descripcion" value={formulario.descripcion} onChange={cambiarCampo} /></label>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', gridColumn: '1 / -1' }}><button className="add-button" type="submit"><Check size={17} /> {editandoId !== null ? 'Guardar cambios' : 'Guardar gasto'}</button><button type="button" onClick={() => setMostrarFormulario(false)}>Cancelar</button></div>
        </form>
      </section>}

      <section className="panel" style={{ marginBottom: 18 }}><div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button type="button" className={vista === 'movimientos' ? 'add-button' : ''} onClick={() => setVista('movimientos')}><List size={16} /> Movimientos</button>
        <button type="button" className={vista === 'agrupados' ? 'add-button' : ''} onClick={() => setVista('agrupados')}><Layers size={16} /> Agrupados</button>
      </div></section>

      <section className="panel">
        <h3>{vista === 'movimientos' ? 'Historial de gastos' : 'Compras agrupadas'}</h3>
        {gastosFiltrados.length === 0 ? <div className="empty-state" style={{ padding: 28 }}><Receipt size={32} /><h3>No hay gastos en este período</h3><p>Registrá un gasto o cambiá los filtros.</p></div> :
          vista === 'movimientos' ? <div style={{ display: 'grid', gap: 10, marginTop: 14 }}>{[...gastosFiltrados].sort((a, b) => b.fecha.localeCompare(a.fecha)).map(renderMovimiento)}</div> :
          <>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '14px 0' }}><Tag size={16} /> Buscar grupo <input value={filtroGrupo} onChange={e => setFiltroGrupo(e.target.value)} placeholder="Ej. Coto, mascotas..." /></label>
            <div style={{ display: 'grid', gap: 12 }}>{grupos.map(grupo => {
              const abierto = Boolean(gruposAbiertos[grupo.nombre])
              const promedio = grupo.total / grupo.items.length
              return <article key={grupo.nombre} style={{ border: '1px solid #e5e7eb', borderRadius: 12, overflow: 'hidden' }}>
                <button type="button" onClick={() => setGruposAbiertos(actual => ({ ...actual, [grupo.nombre]: !actual[grupo.nombre] }))} style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, padding: 16, border: 0, background: '#f8fafc', cursor: 'pointer', textAlign: 'left' }}>
                  <span><strong style={{ display: 'block', fontSize: 16 }}>{grupo.nombre}</strong><small style={{ color: '#64748b' }}>{grupo.items.length} compra(s) · Promedio {monedaARS(promedio)}</small></span>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 12 }}><strong>{monedaARS(grupo.total)}</strong>{abierto ? <ChevronUp size={18} /> : <ChevronDown size={18} />}</span>
                </button>
                {abierto && <div style={{ display: 'grid', gap: 8, padding: 12 }}>{grupo.items.map(renderMovimiento)}</div>}
              </article>
            })}</div>
          </>}
      </section>
      <p style={{ fontSize: 12, color: '#7b8794', marginTop: 18 }}>Los pagos de resúmenes se muestran en el historial como salidas de dinero, pero no se suman otra vez al total de consumos. Los consumos en dólares conservan su moneda y cotización de referencia.</p>
    </main>
  )
}

export default Gastos
