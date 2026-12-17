import { useMemo } from 'react'
import { saldoARS, saldoUSD } from '../utils/saldosCuentas.js'
import { Link } from 'react-router-dom'
import {
  Wallet, ArrowUpRight, ArrowDownRight, Users, CreditCard,
  Clock, ReceiptText, CalendarDays
} from 'lucide-react'

import Header from '../components/Header'
import SummaryCard from '../components/SummaryCard'

const hoy = new Date()
const mesActual = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}`
const hoyISO = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`

const dinero = valor => Number(valor || 0).toLocaleString('es-AR', {
  style: 'currency', currency: 'ARS', minimumFractionDigits: 2, maximumFractionDigits: 2
})

function fechaBonita(fecha) {
  if (!fecha) return 'Sin fecha'
  const [anio, mes, dia] = fecha.split('-')
  return `${dia}/${mes}/${anio}`
}

function importeGasto(gasto) {
  return gasto.monedaOriginal === 'USD'
    ? Number(gasto.importeFinalARS ?? gasto.equivalenteARS ?? 0)
    : Number(gasto.importe || 0)
}

function cuotaDeGasto(gasto, periodo) {
  if (!gasto.esCuotas) return importeGasto(gasto)
  const cantidad = Math.max(1, Number(gasto.cantidadCuotas) || 1)
  const inicio = gasto.primerPeriodo || gasto.fecha?.slice(0, 7)
  if (!inicio) return 0
  const [ai, mi] = inicio.split('-').map(Number)
  const [ap, mp] = periodo.split('-').map(Number)
  const diferencia = (ap - ai) * 12 + mp - mi
  if (diferencia < 0 || diferencia >= cantidad) return 0
  const centavos = Math.round(importeGasto(gasto) * 100)
  const base = Math.floor(centavos / cantidad)
  const resto = centavos - base * cantidad
  return (base + (diferencia < resto ? 1 : 0)) / 100
}

function estimadoResumen(tarjeta, periodo, tarjetas, gastos) {
  const periodos = [...(tarjeta.calendario || [])].sort((a, b) => (a.cierre || '').localeCompare(b.cierre || ''))
  const indice = periodos.findIndex(item => String(item.id) === String(periodo.id))
  const cierreAnterior = indice > 0 ? periodos[indice - 1].cierre : null
  const desde = cierreAnterior || `${periodo.periodo}-01`
  const ids = new Set([String(tarjeta.id), ...tarjetas.filter(t => t.tipo === 'Adicional' && String(t.tarjetaPrincipal) === String(tarjeta.id)).map(t => String(t.id))])
  return gastos.reduce((total, gasto) => {
    if (gasto.medioPago !== 'Tarjeta de crédito' || !ids.has(String(gasto.tarjetaId))) return total
    if (!gasto.fecha || gasto.fecha > periodo.cierre || (cierreAnterior ? gasto.fecha <= desde : gasto.fecha < desde)) return total
    return total + cuotaDeGasto(gasto, periodo.periodo)
  }, 0)
}

function Dashboard({ ingresos = [], gastos = [], cuentas = [], acuerdos = [], tarjetas = [], deudas = [], nombreTitular = "" }) {
  const resumen = useMemo(() => {
    const ingresosMes = ingresos.filter(i => !i.recurrente && (i.fecha || '').slice(0, 7) === mesActual)
    const gastosMes = gastos.filter(g => (g.fecha || '').slice(0, 7) === mesActual)
    const totalIngresos = ingresosMes.filter(i => (i.moneda || 'ARS') === 'ARS').reduce((s, i) => s + Number(i.importe || 0), 0)
    const totalGastos = gastosMes.reduce((s, g) => s + importeGasto(g), 0)
    const disponible = cuentas.reduce((s, c) => s + saldoARS(c), 0)
    const disponibleUSD = cuentas.reduce((s, c) => s + saldoUSD(c), 0)

    let pendienteCompartido = 0
    acuerdos.forEach(acuerdo => {
      const gasto = gastos.find(g => String(g.id) === String(acuerdo.gastoId))
      if (!gasto || (gasto.fecha || '').slice(0, 7) !== mesActual) return
      ;(acuerdo.participaciones || []).forEach(parte => {
        if (String(parte.personaId) === String(acuerdo.pagadorId)) return
        const recibido = (parte.pagos || []).reduce((s, p) => s + Number(p.importe || 0), 0)
        pendienteCompartido += Math.max(0, Number(parte.importe || 0) - recibido)
      })
    })

    const movimientos = [
      ...ingresos.filter(i => !i.recurrente).map(i => ({
        id: `ingreso-${i.id}`, fecha: i.fecha || '', concepto: i.concepto || 'Ingreso',
        tipo: i.origen === 'gasto-compartido' ? 'Aporte recibido' : i.origen === 'ahorro-liberado' ? 'Ahorro liberado' : 'Ingreso',
        importe: Number(i.importe || 0), moneda: i.moneda || 'ARS', ingreso: true
      })),
      ...gastos.map(g => ({
        id: `gasto-${g.id}`, fecha: g.fecha || '', concepto: g.concepto || 'Gasto',
        tipo: 'Gasto', importe: importeGasto(g), ingreso: false
      })),
      ...tarjetas.flatMap(tarjeta => (tarjeta.calendario || []).flatMap(periodo => (periodo.pagos || []).map(pago => ({
        id: `pago-tarjeta-${tarjeta.id}-${periodo.id}-${pago.id}`,
        fecha: pago.fecha || '', concepto: `Pago de resumen · ${tarjeta.banco} ${tarjeta.marca} •••• ${tarjeta.ultimos4}`,
        tipo: 'Pago de tarjeta', importe: Number(pago.importe || 0), moneda: 'ARS', ingreso: false
      }))))
    ].sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 6)

    return { totalIngresos, totalGastos, disponible, disponibleUSD, pendienteCompartido, movimientos }
  }, [ingresos, gastos, cuentas, acuerdos, tarjetas])

  const tarjetaMasUsada = useMemo(() => {
    const conteo = new Map()
    gastos.forEach(gasto => {
      if (gasto.medioPago !== 'Tarjeta de crédito' || !gasto.tarjetaId) return
      const id = String(gasto.tarjetaId)
      conteo.set(id, (conteo.get(id) || 0) + 1)
    })
    const principalDe = tarjeta => tarjeta.tipo === 'Adicional'
      ? tarjetas.find(t => String(t.id) === String(tarjeta.tarjetaPrincipal))
      : tarjeta
    const ranking = [...conteo.entries()]
      .map(([id, cantidad]) => ({ tarjeta: tarjetas.find(t => String(t.id) === id), cantidad }))
      .filter(item => item.tarjeta)
      .map(item => ({ ...item, tarjeta: principalDe(item.tarjeta) || item.tarjeta }))
      .sort((a, b) => b.cantidad - a.cantidad)
    return ranking[0] || null
  }, [gastos, tarjetas])

  const proximosVencimientos = useMemo(() => {
    const principales = tarjetas.filter(t => t.tipo === 'Principal')
    const vencimientosTarjeta = principales.flatMap(tarjeta =>
      (tarjeta.calendario || [])
        .filter(periodo => periodo.vencimiento && periodo.vencimiento >= hoyISO)
        .map(periodo => {
          const pagado = (periodo.pagos || []).reduce((s, pago) => s + Number(pago.importe || 0), 0)
          const total = periodo.totalResumen !== '' && periodo.totalResumen != null ? Number(periodo.totalResumen) : estimadoResumen(tarjeta, periodo, tarjetas, gastos)
          return { ...periodo, tarjeta, tipo: 'tarjeta', pendiente: Math.max(0, total - pagado), moneda: 'ARS' }
        })
    ).filter(item => item.pendiente > 0)
    const vencimientosDeuda = deudas.filter(deuda => deuda.vencimiento && deuda.vencimiento >= hoyISO)
      .map(deuda => ({
        id: `deuda-${deuda.id}`, tipo: 'deuda', vencimiento: deuda.vencimiento,
        concepto: deuda.concepto, persona: deuda.personaNombre || '', direccion: deuda.direccion,
        moneda: deuda.moneda || 'ARS', pendiente: Math.max(0, Number(deuda.importe || 0) - (deuda.pagos || []).reduce((s, p) => s + Number(p.importe || 0), 0))
      })).filter(item => item.pendiente > 0)
    return [...vencimientosTarjeta, ...vencimientosDeuda].sort((a, b) => a.vencimiento.localeCompare(b.vencimiento)).slice(0, 5)
  }, [tarjetas, deudas, gastos])

  return (
    <main className="main-content">
      <Header title="Inicio" subtitle="Resumen general de tus finanzas" />

      <section className="welcome">
        <div><h2>Hola, {nombreTitular}</h2><p>Este es el estado actual de tus finanzas.</p></div>
      </section>

      <section className="summary-grid">
        <SummaryCard title="Ingresos mensuales" amount={dinero(resumen.totalIngresos)} description="Incluye aportes recibidos" icon={ArrowUpRight} />
        <SummaryCard title="Gastos del mes" amount={dinero(resumen.totalGastos)} description="Consumos y pagos registrados" icon={ArrowDownRight} />
        <SummaryCard title="Dinero disponible" amount={dinero(resumen.disponible)} description="Saldos actuales en cuentas y billeteras" icon={Wallet} />
        <SummaryCard title="Dinero disponible en USD" amount={resumen.disponibleUSD.toLocaleString('es-AR', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 })} description="Saldos en dólares, sin convertirlos a pesos" icon={Wallet} />
        <SummaryCard title="Aportes pendientes" amount={dinero(resumen.pendienteCompartido)} description="Partes de gastos compartidos aún no reintegradas" icon={Users} highlight />
      </section>

      <section className="content-grid">
        <div className="panel">
          <div className="panel-header">
            <h3>Tarjeta más usada</h3>
            <Link to="/tarjetas">Ver tarjetas</Link>
          </div>
          {tarjetaMasUsada ? (
            <div style={{ background: 'linear-gradient(135deg, #0756a5, #1686d9)', color: '#fff', borderRadius: 14, padding: 20, minHeight: 178, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', boxShadow: '0 8px 20px rgba(20,35,50,.16)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                <div>
                  <div style={{ fontSize: 13, opacity: .9 }}>{tarjetaMasUsada.tarjeta.banco}</div>
                  <div style={{ fontSize: 18, fontWeight: 700, marginTop: 4 }}>{tarjetaMasUsada.tarjeta.nombre}</div>
                </div>
                <CreditCard size={30} />
              </div>
              <div>
                <div style={{ letterSpacing: 3, fontSize: 18, marginBottom: 10 }}>•••• •••• •••• {tarjetaMasUsada.tarjeta.ultimos4}</div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'end', gap: 8 }}>
                  <div><div style={{ fontSize: 9, opacity: .8 }}>TITULAR</div><div style={{ fontSize: 12, textTransform: 'uppercase' }}>{tarjetaMasUsada.tarjeta.titular}</div></div>
                  <div style={{ fontSize: 16, fontWeight: 700, fontStyle: 'italic' }}>{tarjetaMasUsada.tarjeta.marca}</div>
                </div>
              </div>
              <div style={{ marginTop: 14, fontSize: 13, opacity: .95 }}>
                {tarjetaMasUsada.cantidad} consumos registrados · según cantidad de operaciones
              </div>
            </div>
          ) : (
            <div className="empty-state"><CreditCard size={32} /><h3>Todavía no hay consumos con tarjeta</h3><p>Cuando registres compras con tarjeta, acá aparecerá la más utilizada.</p></div>
          )}
        </div>

        <div className="panel">
          <div className="panel-header"><h3>Próximos vencimientos</h3><Link to="/tarjetas">Administrar fechas</Link></div>
          {proximosVencimientos.length ? (
            <div style={{ display: 'grid', gap: 10 }}>
              {proximosVencimientos.map(item => (
                <div key={item.tipo === 'tarjeta' ? `${item.tarjeta.id}-${item.id}` : item.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, padding: 12, background: '#f8fafc', borderRadius: 10 }}>
                  <div>
                    <strong>{item.tipo === 'tarjeta' ? `${item.tarjeta.banco} · ${item.tarjeta.marca} •••• ${item.tarjeta.ultimos4}` : `${item.direccion === 'debo' ? 'Deuda' : 'Préstamo por cobrar'} · ${item.concepto}`}</strong>
                    <div style={{ color: '#64748b', fontSize: 13, marginTop: 4 }}>
                      {item.tipo === 'tarjeta' ? <><span><CalendarDays size={13} style={{ verticalAlign: 'middle' }} /> Cierre: {fechaBonita(item.cierre)}</span><br /><span>Vence: {fechaBonita(item.vencimiento)}</span></> : <span>{item.persona} · Vence: {fechaBonita(item.vencimiento)}</span>}
                    </div>
                  </div>
                  <strong style={{ whiteSpace: 'nowrap', color: '#285f50' }}>{item.moneda === 'USD' ? Number(item.pendiente).toLocaleString('es-AR', { style: 'currency', currency: 'USD' }) : dinero(item.pendiente)}</strong>
                </div>
              ))}
            </div>
          ) : (
            <div className="empty-state"><Clock size={32} /><h3>Sin vencimientos registrados</h3><p>Los próximos pagos de tarjetas y deudas aparecerán acá cuando tengan fecha y saldo pendiente.</p></div>
          )}
        </div>
      </section>

      <section className="panel transactions">
        <div className="panel-header"><h3>Últimos movimientos</h3><Link to="/ingresos">Ver ingresos</Link></div>
        {resumen.movimientos.length ? (
          <div style={{ display: 'grid', gap: 10 }}>
            {resumen.movimientos.map(m => (
              <div key={m.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, padding: 12, background: '#f8fafc', borderRadius: 10 }}>
                <div><strong>{m.concepto}</strong><div style={{ color: '#64748b', fontSize: 13 }}>{m.fecha} · {m.tipo}</div></div>
                <strong style={{ color: m.ingreso ? '#24634f' : '#334155', whiteSpace: 'nowrap' }}>{m.ingreso ? '+' : '-'} {m.moneda === 'USD' ? Number(m.importe || 0).toLocaleString('es-AR', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 }) : dinero(m.importe)}</strong>
              </div>
            ))}
          </div>
        ) : (
          <div className="empty-state"><ReceiptText size={32} /><h3>No hay movimientos registrados</h3><p>Tus ingresos, aportes recibidos, compras y gastos aparecerán acá.</p></div>
        )}
      </section>
    </main>
  )
}

export default Dashboard
