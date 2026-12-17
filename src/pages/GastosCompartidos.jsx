import { actualizarSaldoARS } from '../utils/saldosCuentas'
import { useMemo, useState } from "react";
import { Users, Plus, Pencil, Trash2, Check, X, HandCoins, Receipt, Info } from "lucide-react";

const ars = value => Number(value || 0).toLocaleString("es-AR", { style: "currency", currency: "ARS", minimumFractionDigits: 2, maximumFractionDigits: 2 });
const importeARS = gasto => gasto.monedaOriginal === "USD"
  ? Number(gasto.importeFinalARS || gasto.equivalenteARS || 0)
  : Number(gasto.importe || 0);

const nuevaParticipacion = (personaId = "", importe = "") => ({
  id: `parte-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  personaId, importe, pagos: []
});

export default function GastosCompartidos({ gastos = [], personas = [], acuerdos = [], setAcuerdos, ingresos = [], setIngresos = () => {}, cuentas = [], setCuentas = () => {} }) {
  const [gastoActivo, setGastoActivo] = useState(null);
  const [pagando, setPagando] = useState(null);
  const [pago, setPago] = useState({ importe: "", fecha: new Date().toISOString().slice(0, 10), nota: "" });
  const [borrador, setBorrador] = useState(null);
  const [mesConsulta, setMesConsulta] = useState(new Date().toISOString().slice(0, 7));
  const [cuentaDestino, setCuentaDestino] = useState({});

  const gastosCompartidos = useMemo(
    () => gastos.filter(g => g.compartido && (g.fecha || "").slice(0, 7) === mesConsulta),
    [gastos, mesConsulta]
  );
  const totalPendiente = acuerdos.reduce((total, acuerdo) => {
    return total + (acuerdo.participaciones || []).reduce((s, p) => {
      const abonado = (p.pagos || []).reduce((a, x) => a + Number(x.importe || 0), 0);
      return s + Math.max(0, Number(p.importe || 0) - abonado);
    }, 0);
  }, 0);

  function abrirConfiguracion(gasto) {
    const existente = acuerdos.find(a => String(a.gastoId) === String(gasto.id));
    setGastoActivo(gasto);
    setBorrador(existente ? {
      pagadorId: String(existente.pagadorId),
      participaciones: existente.participaciones.map(p => ({ ...p, personaId: String(p.personaId), pagos: [...(p.pagos || [])] }))
    } : {
      pagadorId: String(personas.find(p => p.nombre === gasto.titular)?.id || personas[0]?.id || ""),
      participaciones: []
    });
  }

  function agregarParticipante() {
    const disponibles = personas.filter(persona =>
      !borrador.participaciones.some(p => String(p.personaId) === String(persona.id))
    );
    if (!disponibles.length) {
      window.alert("Todas las personas registradas ya están incluidas.");
      return;
    }
    setBorrador(actual => ({
      ...actual,
      participaciones: [...actual.participaciones, nuevaParticipacion(String(disponibles[0].id), "")]
    }));
  }

  function actualizarParticipacion(id, cambios) {
    setBorrador(actual => ({
      ...actual,
      participaciones: actual.participaciones.map(p => p.id === id ? { ...p, ...cambios } : p)
    }));
  }

  function guardarAcuerdo() {
    if (!borrador.pagadorId) {
      window.alert("Seleccioná quién pagó el gasto.");
      return;
    }
    if (borrador.participaciones.length === 0) {
      window.alert("Agregá al menos una persona y su parte del gasto.");
      return;
    }
    const ids = borrador.participaciones.map(p => String(p.personaId));
    if (new Set(ids).size !== ids.length) {
      window.alert("No repitas a la misma persona en las participaciones.");
      return;
    }
    const total = importeARS(gastoActivo);
    const suma = borrador.participaciones.reduce((s, p) => s + Number(p.importe || 0), 0);
    if (Math.abs(suma - total) > 0.01) {
      window.alert(`Las participaciones deben sumar el total del gasto (${ars(total)}). Actualmente suman ${ars(suma)}.`);
      return;
    }
    const anterior = acuerdos.find(a => String(a.gastoId) === String(gastoActivo.id));
    const registro = {
      gastoId: gastoActivo.id,
      pagadorId: borrador.pagadorId,
      participaciones: borrador.participaciones.map(p => ({ ...p, importe: Number(p.importe || 0), pagos: p.pagos || [] }))
    };
    setAcuerdos(actual => anterior
      ? actual.map(a => String(a.gastoId) === String(gastoActivo.id) ? registro : a)
      : [...actual, registro]);
    setGastoActivo(null);
    setBorrador(null);
  }

  function registrarIngresoAporte(personaId, importe, fecha, nota) {
    const cuenta = cuentas.find(c => String(c.id) === String(cuentaDestino[personaId]));
    if (!cuenta) {
      window.alert("Elegí primero la cuenta o billetera donde recibiste la transferencia.");
      return null;
    }
    const persona = personas.find(p => String(p.id) === String(personaId));
    const ingresoId = `aporte-${personaId}-${Date.now()}`;
    setIngresos(actual => [...actual, {
      id: ingresoId,
      concepto: `Aporte de ${persona?.nombre || "persona"} · gastos compartidos`,
      importe: Number(importe),
      fecha,
      tipo: "Extraordinario",
      cuenta: cuenta.nombre,
      cuentaId: cuenta.id,
      titular: cuenta.titular || personas[0]?.nombre || "",
      descripcion: nota || "Transferencia recibida por gastos compartidos.",
      recurrente: false,
      origen: "gasto-compartido",
      personaId
    }]);
    setCuentas(actual => actual.map(c => String(c.id) === String(cuenta.id)
      ? actualizarSaldoARS(c, importe)
      : c));
    return { ingresoId, cuentaNombre: cuenta.nombre };
  }

  function registrarPago(acuerdo, participacion) {
    const importe = Number(pago.importe);
    const abonado = (participacion.pagos || []).reduce((s, p) => s + Number(p.importe || 0), 0);
    const pendiente = Math.max(0, Number(participacion.importe || 0) - abonado);
    if (!Number.isFinite(importe) || importe <= 0 || importe > pendiente + 0.000001) {
      window.alert(`Ingresá un pago mayor a cero y no superior a ${ars(pendiente)}.`);
      return;
    }
    const ingreso = registrarIngresoAporte(participacion.personaId, importe, pago.fecha, pago.nota.trim());
    if (!ingreso) return;
    setAcuerdos(actual => actual.map(a => String(a.gastoId) === String(acuerdo.gastoId)
      ? { ...a, participaciones: a.participaciones.map(p => p.id === participacion.id
        ? { ...p, pagos: [...(p.pagos || []), { id: `pago-${Date.now()}`, importe, fecha: pago.fecha, nota: pago.nota.trim() || `Transferencia recibida en ${ingreso.cuentaNombre}`, ingresoId: ingreso.ingresoId }] }
        : p) }
      : a));
    setPagando(null);
    setPago({ importe: "", fecha: new Date().toISOString().slice(0, 10), nota: "" });
  }

  function marcarTransferenciaCompleta(acuerdo, participacion) {
    const abonado = (participacion.pagos || []).reduce((s, x) => s + Number(x.importe || 0), 0);
    const pendiente = Math.max(0, Number(participacion.importe || 0) - abonado);
    if (pendiente <= 0) return;
    const confirmar = window.confirm(`¿Confirmás que recibiste la transferencia de ${ars(pendiente)} de ${nombre(participacion.personaId)}?`);
    if (!confirmar) return;
    const fecha = new Date().toISOString().slice(0, 10);
    const ingreso = registrarIngresoAporte(participacion.personaId, pendiente, fecha, "Transferencia recibida (marcada como completa)");
    if (!ingreso) return;
    setAcuerdos(actual => actual.map(a => String(a.gastoId) === String(acuerdo.gastoId)
      ? { ...a, participaciones: a.participaciones.map(p => p.id === participacion.id
        ? { ...p, pagos: [...(p.pagos || []), { id: `pago-${Date.now()}`, importe: pendiente, fecha, nota: `Transferencia recibida en ${ingreso.cuentaNombre}`, ingresoId: ingreso.ingresoId }] }
        : p) }
      : a));
  }

  function obtenerResumenPersona(personaId) {
    const lineas = [];
    let total = 0;
    let pagadoTotal = 0;
    acuerdos.forEach(acuerdo => {
      const gasto = gastos.find(g => String(g.id) === String(acuerdo.gastoId));
      if (!gasto || (gasto.fecha || "").slice(0, 7) !== mesConsulta) return;
      const parte = (acuerdo.participaciones || []).find(p => String(p.personaId) === String(personaId));
      if (!parte || String(parte.personaId) === String(acuerdo.pagadorId)) return;
      const abonado = (parte.pagos || []).reduce((sum, x) => sum + Number(x.importe || 0), 0);
      const pendiente = Math.max(0, Number(parte.importe || 0) - abonado);
      total += Number(parte.importe || 0);
      pagadoTotal += abonado;
      lineas.push({ fecha: gasto.fecha || "", concepto: gasto.concepto || "Gasto compartido", asignado: Number(parte.importe || 0), abonado, pendiente });
    });
    return { lineas, total, pagado: pagadoTotal, pendiente: Math.max(0, total - pagadoTotal) };
  }

  function obtenerPagosDelMes(personaId) {
    let total = 0;
    const movimientos = [];
    acuerdos.forEach(acuerdo => {
      const gasto = gastos.find(g => String(g.id) === String(acuerdo.gastoId));
      (acuerdo.participaciones || []).forEach(parte => {
        if (String(parte.personaId) !== String(personaId) || String(parte.personaId) === String(acuerdo.pagadorId)) return;
        (parte.pagos || []).forEach(p => {
          if ((p.fecha || "").slice(0, 7) === mesConsulta) {
            total += Number(p.importe || 0);
            movimientos.push({ fecha: p.fecha, importe: Number(p.importe || 0), concepto: gasto?.concepto || "Gasto compartido" });
          }
        });
      });
    });
    return { total, movimientos };
  }

  function contenidoResumenPDF(personaId) {
    const persona = personas.find(p => String(p.id) === String(personaId));
    const resumen = obtenerResumenPersona(personaId);
    if (!persona || resumen.lineas.length === 0) {
      window.alert("Esta persona no tiene gastos compartidos registrados en el mes seleccionado.");
      return null;
    }

    const filas = resumen.lineas
      .filter(x => x.pendiente > 0)
      .map(x => `
        <tr>
          <td>${x.fecha || "—"}</td>
          <td>${escapeHTML(x.concepto)}</td>
          <td class="money">${ars(x.pendiente)}</td>
        </tr>
      `).join("");

    const nombreCompleto = `${persona.nombre} ${persona.apellido || ""}`.trim();
    const fechaEmision = new Date().toLocaleDateString("es-AR");
    const html = `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<title>Resumen de gastos compartidos - ${escapeHTML(mesConsulta)}</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; padding: 38px; color: #203342; font-family: Arial, sans-serif; background: #fff; }
  .sheet { max-width: 760px; margin: 0 auto; }
  .brand { background: #183746; color: white; padding: 28px 32px; border-radius: 14px 14px 0 0; }
  .brand small { letter-spacing: 1.5px; text-transform: uppercase; opacity: .8; font-size: 10px; }
  .brand h1 { margin: 9px 0 4px; font-size: 24px; }
  .brand p { margin: 0; color: #d7e5e8; font-size: 13px; }
  .meta { display: flex; justify-content: space-between; gap: 20px; padding: 24px 4px; border-bottom: 1px solid #e5ebef; }
  .meta span { display: block; color: #718096; font-size: 11px; margin-bottom: 5px; }
  .meta strong { font-size: 15px; }
  table { width: 100%; border-collapse: collapse; margin-top: 24px; }
  th { text-align: left; background: #f0f5f4; color: #385c55; padding: 12px 14px; font-size: 11px; text-transform: uppercase; letter-spacing: .5px; }
  td { padding: 15px 14px; border-bottom: 1px solid #e8edf0; font-size: 13px; }
  .money { text-align: right; white-space: nowrap; font-weight: 600; }
  th:last-child { text-align: right; }
  .total { margin-top: 26px; margin-left: auto; max-width: 330px; padding: 20px 22px; border-radius: 12px; background: #eff7f4; border: 1px solid #d5e9e1; }
  .total span { display: block; color: #58736b; font-size: 12px; margin-bottom: 8px; }
  .total strong { display: block; color: #1c604b; font-size: 25px; }
  .footer { margin-top: 34px; padding-top: 14px; border-top: 1px solid #e8edf0; color: #84919a; font-size: 10px; text-align: center; }
  @media print { body { padding: 0; } .sheet { max-width: none; } }
</style>
</head>
<body>
  <main class="sheet">
    <header class="brand">
      <small>Gastos en Orden</small>
      <h1>Resumen de gastos compartidos</h1>
      <p>Detalle mensual de importes a transferir</p>
    </header>
    <section class="meta">
      <div><span>PERSONA</span><strong>${escapeHTML(nombreCompleto)}</strong></div>
      <div><span>PERÍODO</span><strong>${escapeHTML(mesConsulta)}</strong></div>
      <div><span>EMITIDO</span><strong>${fechaEmision}</strong></div>
    </section>
    <table>
      <thead><tr><th>Fecha</th><th>Detalle</th><th>Saldo a abonar</th></tr></thead>
      <tbody>${filas || '<tr><td colspan="3">No hay importes por abonar en este período.</td></tr>'}</tbody>
    </table>
    <section class="total">
      <span>SALDO TOTAL A ABONAR</span>
      <strong>${ars(resumen.pendiente)}</strong>
    </section>
    <footer class="footer">Resumen informativo generado desde Gastos en Orden.</footer>
  </main>
  <script>window.onload = () => setTimeout(() => window.print(), 300);</script>
</body>
</html>`;
    return { html, persona, resumen };
  }

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[char]));
  }

  function descargarResumenPDF(personaId) {
    const contenido = contenidoResumenPDF(personaId);
    if (!contenido) return;
    const ventana = window.open("", "_blank", "width=900,height=750");
    if (!ventana) {
      window.alert("El navegador bloqueó la ventana del resumen. Permití las ventanas emergentes para este sitio e intentá nuevamente.");
      return;
    }
    ventana.document.open();
    ventana.document.write(contenido.html);
    ventana.document.close();
  }

  function compartirResumen(personaId, canal) {
    const contenido = contenidoResumenPDF(personaId);
    if (!contenido) return;
    const { persona, resumen } = contenido;
    const texto = `Hola ${persona.nombre}, te envío el resumen de gastos compartidos de ${mesConsulta}. El saldo total a abonar es ${ars(resumen.pendiente)}. Adjunto el detalle en PDF.`;
    if (canal === "whatsapp") {
      const telefono = (persona.telefono || "").replace(/\D/g, "");
      const destino = telefono
        ? `https://wa.me/${telefono}?text=${encodeURIComponent(texto)}`
        : `https://wa.me/?text=${encodeURIComponent(texto)}`;
      window.open(destino, "_blank", "noopener,noreferrer");
    } else {
      const destino = `mailto:${encodeURIComponent(persona.email || "")}?subject=${encodeURIComponent(`Resumen de gastos compartidos - ${mesConsulta}`)}&body=${encodeURIComponent(texto)}`;
      window.location.href = destino;
    }
    window.alert("Se preparó el mensaje. Descargá el PDF con «Descargar PDF» y adjuntalo antes de enviar.");
  }

  function marcarMesRecibido(personaId) {
    const cuentaId = cuentaDestino[personaId];
    const cuenta = cuentas.find(c => String(c.id) === String(cuentaId));
    if (!cuenta) {
      window.alert("Elegí primero en qué cuenta o billetera recibiste la transferencia.");
      return;
    }
    const pendientes = [];
    acuerdos.forEach(acuerdo => {
      const gasto = gastos.find(g => String(g.id) === String(acuerdo.gastoId));
      if (!gasto || (gasto.fecha || "").slice(0, 7) !== mesConsulta) return;
      const parte = (acuerdo.participaciones || []).find(p => String(p.personaId) === String(personaId));
      if (!parte || String(parte.personaId) === String(acuerdo.pagadorId)) return;
      const abonado = (parte.pagos || []).reduce((sum, x) => sum + Number(x.importe || 0), 0);
      const restante = Math.max(0, Number(parte.importe || 0) - abonado);
      if (restante > 0) pendientes.push({ gastoId: acuerdo.gastoId, parteId: parte.id, restante });
    });
    if (!pendientes.length) {
      window.alert("No hay importes por cobrar de esta persona en el mes seleccionado.");
      return;
    }
    const total = pendientes.reduce((sum, x) => sum + x.restante, 0);
    const persona = personas.find(p => String(p.id) === String(personaId));
    if (!window.confirm(`¿Confirmás que recibiste ${ars(total)} de ${nombre(personaId)} en ${cuenta.nombre}? Se registrará como ingreso y se sumará al saldo de esa cuenta.`)) return;

    const fecha = new Date().toISOString().slice(0, 10);
    const ingresoId = `devolucion-compartida-${personaId}-${mesConsulta}-${Date.now()}`;
    const nuevoIngreso = {
      id: ingresoId,
      concepto: `Devolución de gastos compartidos - ${persona?.nombre || "Persona"}`,
      importe: total,
      fecha,
      tipo: "Extraordinario",
      cuenta: cuenta.nombre,
      cuentaId: cuenta.id,
      titular: cuenta.titular || personas[0]?.nombre || "",
      descripcion: `Transferencia recibida correspondiente a gastos compartidos de ${mesConsulta}.`,
      recurrente: false,
      origen: "gasto-compartido",
      personaId,
      periodoCompartido: mesConsulta
    };

    setIngresos(actual => [...actual, nuevoIngreso]);
    setCuentas(actual => actual.map(c => {
      if (String(c.id) !== String(cuenta.id)) return c;
      return actualizarSaldoARS(c, total);
    }));

    setAcuerdos(actual => actual.map(acuerdo => {
      const item = pendientes.find(x => String(x.gastoId) === String(acuerdo.gastoId));
      if (!item) return acuerdo;
      return {
        ...acuerdo,
        participaciones: acuerdo.participaciones.map(parte => parte.id === item.parteId
          ? { ...parte, pagos: [...(parte.pagos || []), {
              id: `pago-${Date.now()}-${parte.id}`,
              importe: item.restante,
              fecha,
              nota: `Transferencia recibida en ${cuenta.nombre}`,
              ingresoId
            }] }
          : parte)
      };
    }));
  }

  function eliminarAcuerdo(gastoId) {
    if (!window.confirm("¿Quitar el reparto de este gasto? El gasto original no se elimina.")) return;
    setAcuerdos(actual => actual.filter(a => String(a.gastoId) !== String(gastoId)));
  }

  function nombre(id) {
    const p = personas.find(x => String(x.id) === String(id));
    return p ? `${p.nombre} ${p.apellido || ""}`.trim() : "Persona no disponible";
  }

  return (
    <main className="main-content">
      <header className="topbar">
        <div><h1>Gastos compartidos</h1><p>Definí cuánto corresponde a cada persona y seguí lo que falta recuperar.</p></div>
      </header>

      <section className="panel" style={{ display: "flex", gap: 10, alignItems: "flex-start", marginBottom: 18 }}>
        <Info size={18} color="#24634f" style={{ flexShrink: 0, marginTop: 2 }} />
        <p style={{ margin: 0, color: "#64748b" }}>Acá se reparten gastos que ya registraste en Gastos. No se crea un segundo gasto. Las participaciones deben sumar el total registrado y los pagos parciales solo actualizan el saldo pendiente.</p>
      </section>

      <section className="panel" style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", marginBottom: 18 }}>
        <label>Historial por mes <input type="month" value={mesConsulta} onChange={e => setMesConsulta(e.target.value)} /></label>
        <small style={{ color: "#718096" }}>Se muestran los gastos compartidos de ese mes y el estado actual de cada transferencia.</small>
      </section>

      <section className="summary-grid">
        <article className="summary-card"><span>Gastos compartidos del mes</span><h2>{gastosCompartidos.length}</h2><small>{mesConsulta}</small></article>
        <article className="summary-card"><span>Total pendiente del mes</span><h2>{ars(acuerdos.reduce((total, acuerdo) => {
          const gasto = gastos.find(g => String(g.id) === String(acuerdo.gastoId));
          if (!gasto || (gasto.fecha || "").slice(0, 7) !== mesConsulta) return total;
          return total + (acuerdo.participaciones || []).reduce((s, p) => {
            if (String(p.personaId) === String(acuerdo.pagadorId)) return s;
            const abonado = (p.pagos || []).reduce((a, x) => a + Number(x.importe || 0), 0);
            return s + Math.max(0, Number(p.importe || 0) - abonado);
          }, 0);
        }, 0))}</h2><small>Según los repartos del mes</small></article>
      </section>

      <section className="panel" style={{ marginTop: 18, marginBottom: 18 }}>
        <div className="panel-header">
          <h3>Proyección de lo que te tienen que transferir · {mesConsulta}</h3>
          <small style={{ color: "#718096" }}>Resumen mensual por persona, con pagos ya recibidos descontados.</small>
        </div>
        {personas.filter(persona => acuerdos.some(acuerdo => {
          const gasto = gastos.find(g => String(g.id) === String(acuerdo.gastoId));
          return gasto && (gasto.fecha || "").slice(0, 7) === mesConsulta &&
            acuerdo.participaciones?.some(parte => String(parte.personaId) === String(persona.id) && String(parte.personaId) !== String(acuerdo.pagadorId));
        })).map(persona => {
          const resumenPersona = obtenerResumenPersona(persona.id);
          return <article key={persona.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 14, flexWrap: "wrap", padding: "12px 0", borderBottom: "1px solid #edf1f4" }}>
            <div>
              <strong>{persona.nombre} {persona.apellido || ""}</strong>
              <div style={{ color: "#718096", fontSize: 13 }}>{resumenPersona.lineas.length} gasto(s) compartido(s) en el período</div>
              <strong style={{ display: "block", marginTop: 4, color: resumenPersona.pendiente > 0 ? "#245b49" : "#718096" }}>
                {resumenPersona.pendiente > 0 ? `Te tiene que transferir ${ars(resumenPersona.pendiente)}` : "Todo lo correspondiente a este período está saldado"}
              </strong>
              {(() => {
                const pagosMes = obtenerPagosDelMes(persona.id);
                return pagosMes.total > 0
                  ? <div style={{ color: "#24634f", fontSize: 13, marginTop: 4 }}>✓ Recibiste {ars(pagosMes.total)} durante {mesConsulta}</div>
                  : null;
              })()}
            </div>
            <div style={{ display: "flex", gap: 7, flexWrap: "wrap", alignItems: "center" }}>
              {resumenPersona.pendiente > 0 && <>
                <select aria-label="Cuenta donde recibiste la transferencia" value={cuentaDestino[persona.id] || ""} onChange={e => setCuentaDestino(actual => ({ ...actual, [persona.id]: e.target.value }))}>
                  <option value="">Ingresó en cuenta...</option>
                  {cuentas.filter(c => (c.saldoUSD === undefined || Number(c.saldoUSD) === 0) && c.moneda !== "USD").map(c => <option key={c.id} value={c.id}>{c.nombre} · {c.entidad || c.tipo}</option>)}
                </select>
                <button type="button" onClick={() => marcarMesRecibido(persona.id)}><Check size={15} /> Registrar transferencia recibida</button>
              </>}
              <button type="button" onClick={() => descargarResumenPDF(persona.id)}>Descargar PDF</button>
              <button type="button" onClick={() => compartirResumen(persona.id, "whatsapp")}>WhatsApp</button>
              <button type="button" onClick={() => compartirResumen(persona.id, "email")}>Email</button>
            </div>
          </article>;
        })}
        {!acuerdos.some(acuerdo => {
          const gasto = gastos.find(g => String(g.id) === String(acuerdo.gastoId));
          return gasto && (gasto.fecha || "").slice(0, 7) === mesConsulta &&
            (acuerdo.participaciones || []).some(parte => String(parte.personaId) !== String(acuerdo.pagadorId));
        }) && <p style={{ color: "#718096", marginBottom: 0 }}>Todavía no hay importes para cobrar en este mes.</p>}
      </section>

      <section className="panel" style={{ marginTop: 18, marginBottom: 18 }}>
        <div className="panel-header">
          <h3>Movimientos del mes · {mesConsulta}</h3>
          <small style={{ color: "#718096" }}>Detalle de los gastos que se le asignaron y las transferencias que recibiste.</small>
        </div>
        {(() => {
          const movimientos = [];
          acuerdos.forEach(acuerdo => {
            const gasto = gastos.find(g => String(g.id) === String(acuerdo.gastoId));
            if (!gasto) return;
            (acuerdo.participaciones || []).forEach(parte => {
              if (String(parte.personaId) === String(acuerdo.pagadorId)) return;
              if ((gasto.fecha || "").slice(0, 7) === mesConsulta) {
                movimientos.push({
                  fecha: gasto.fecha || "",
                  tipo: "Gasto compartido",
                  concepto: gasto.concepto || "Gasto",
                  persona: nombre(parte.personaId),
                  importe: Number(parte.importe || 0),
                  orden: 0
                });
              }
              (parte.pagos || []).forEach(p => {
                if ((p.fecha || "").slice(0, 7) !== mesConsulta) return;
                movimientos.push({
                  fecha: p.fecha || "",
                  tipo: "Transferencia recibida",
                  concepto: p.nota || `Devolución de ${gasto.concepto || "gasto compartido"}`,
                  persona: nombre(parte.personaId),
                  importe: Number(p.importe || 0),
                  orden: 1
                });
              });
            });
          });
          movimientos.sort((a, b) => a.fecha.localeCompare(b.fecha) || a.orden - b.orden);
          return movimientos.length ? <>
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 560 }}>
                <thead>
                  <tr style={{ textAlign: "left", color: "#718096", borderBottom: "1px solid #e8edf0" }}>
                    <th style={{ padding: 12 }}>Fecha</th>
                    <th style={{ padding: 12 }}>Movimiento</th>
                    <th style={{ padding: 12 }}>Persona</th>
                    <th style={{ padding: 12, textAlign: "right" }}>Importe</th>
                  </tr>
                </thead>
                <tbody>
                  {movimientos.map((m, i) => <tr key={`${m.fecha}-${m.tipo}-${i}`} style={{ borderBottom: "1px solid #edf1f4" }}>
                    <td style={{ padding: 12, whiteSpace: "nowrap" }}>{m.fecha}</td>
                    <td style={{ padding: 12 }}>
                      <strong>{m.tipo}</strong>
                      <div style={{ color: "#718096", fontSize: 13 }}>{m.concepto}</div>
                    </td>
                    <td style={{ padding: 12 }}>{m.persona}</td>
                    <td style={{ padding: 12, textAlign: "right", whiteSpace: "nowrap", fontWeight: 600, color: m.orden === 1 ? "#24634f" : "#263746" }}>
                      {m.orden === 1 ? "+" : ""}{ars(m.importe)}
                    </td>
                  </tr>)}
                </tbody>
              </table>
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 24, flexWrap: "wrap", paddingTop: 14 }}>
              <span>Gastos asignados: <strong>{ars(movimientos.filter(m => m.orden === 0).reduce((sum, m) => sum + m.importe, 0))}</strong></span>
              <span>Transferencias recibidas: <strong style={{ color: "#24634f" }}> {ars(movimientos.filter(m => m.orden === 1).reduce((sum, m) => sum + m.importe, 0))}</strong></span>
            </div>
          </> : <p style={{ color: "#718096", marginBottom: 0 }}>Todavía no hay gastos asignados ni transferencias recibidas en este mes.</p>;
        })()}
      </section>

      {gastoActivo && borrador && <section className="panel" style={{ marginBottom: 18 }}>
        <div className="panel-header" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
          <div><h3>{acuerdos.some(a => String(a.gastoId) === String(gastoActivo.id)) ? "Editar reparto" : "Repartir gasto"} · {gastoActivo.concepto}</h3><small>Total del gasto: {ars(importeARS(gastoActivo))}</small></div>
          <button type="button" onClick={() => { setGastoActivo(null); setBorrador(null); }} aria-label="Cerrar"><X size={18} /></button>
        </div>
        <div className="card-form">
          <label>¿Quién pagó el gasto?<select value={borrador.pagadorId} onChange={e => setBorrador(a => ({ ...a, pagadorId: e.target.value }))}><option value="">Seleccionar persona</option>{personas.map(p => <option key={p.id} value={p.id}>{p.nombre} {p.apellido || ""}</option>)}</select></label>
          <div style={{ gridColumn: "1 / -1" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}><strong>Participación de cada persona</strong><button type="button" onClick={agregarParticipante}><Plus size={15} /> Agregar persona</button></div>
            {borrador.participaciones.length === 0 && <p style={{ color: "#718096" }}>Agregá a cada persona e indicá cuánto le corresponde del total.</p>}
            <div style={{ display: "grid", gap: 10, marginTop: 10 }}>
              {borrador.participaciones.map(parte => <div key={parte.id} style={{ display: "grid", gridTemplateColumns: "minmax(150px, 1fr) minmax(130px, .7fr) auto", gap: 8, alignItems: "end" }}>
                <label>Persona<select value={parte.personaId} onChange={e => actualizarParticipacion(parte.id, { personaId: e.target.value })}>{personas.map(p => <option key={p.id} value={p.id}>{p.nombre} {p.apellido || ""}</option>)}</select></label>
                <label>Parte del gasto<input type="number" min="0" step="0.01" value={parte.importe} onChange={e => actualizarParticipacion(parte.id, { importe: e.target.value })} placeholder="Importe" /></label>
                <button type="button" onClick={() => setBorrador(a => ({ ...a, participaciones: a.participaciones.filter(p => p.id !== parte.id) }))} aria-label="Quitar persona"><Trash2 size={16} /></button>
              </div>)}
            </div>
            <p style={{ marginTop: 10, color: "#64748b" }}>Suma asignada: <strong>{ars(borrador.participaciones.reduce((s, p) => s + Number(p.importe || 0), 0))}</strong> de {ars(importeARS(gastoActivo))}</p>
          </div>
          <div style={{ gridColumn: "1 / -1", display: "flex", gap: 8 }}><button className="add-button" type="button" onClick={guardarAcuerdo}><Check size={16} /> Guardar reparto</button><button type="button" onClick={() => { setGastoActivo(null); setBorrador(null); }}>Cancelar</button></div>
        </div>
      </section>}

      <section className="panel">
        <div className="panel-header"><h3>Gastos para repartir</h3></div>
        {gastosCompartidos.length === 0 ? <div className="empty-state" style={{ textAlign: "center", padding: 28 }}><Receipt size={30} /><p>No hay gastos compartidos en {mesConsulta}.</p><small>Registrá un gasto en Gastos y activá «Compartir este gasto» para que aparezca acá.</small></div> :
          <div style={{ display: "grid", gap: 12 }}>
            {gastosCompartidos.map(gasto => {
              const acuerdo = acuerdos.find(a => String(a.gastoId) === String(gasto.id));
              const pagadorId = acuerdo?.pagadorId;
              return <article key={gasto.id} style={{ border: "1px solid #e5ebef", borderRadius: 12, padding: 16 }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
                  <div><strong>{gasto.concepto}</strong><div style={{ color: "#718096", fontSize: 13 }}>{gasto.fecha} · {gasto.titular || "Titular sin definir"} · {gasto.categoria}</div><strong style={{ display: "block", marginTop: 6 }}>{ars(importeARS(gasto))}</strong></div>
                  <div style={{ display: "flex", gap: 7, alignItems: "flex-start", flexWrap: "wrap" }}><button className="add-button" type="button" onClick={() => abrirConfiguracion(gasto)}><Pencil size={15} /> {acuerdo ? "Editar reparto" : "Definir reparto"}</button>{acuerdo && <button type="button" onClick={() => eliminarAcuerdo(gasto.id)} aria-label="Quitar reparto"><Trash2 size={16} /></button>}</div>
                </div>
                {acuerdo && <div style={{ marginTop: 12, paddingTop: 12, borderTop: "1px solid #edf1f4", display: "grid", gap: 7 }}>
                  {acuerdo.participaciones
                    .filter(parte => String(parte.personaId) !== String(pagadorId))
                    .map(parte => (
                      <div key={parte.id} style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "center", background: "#f8fafc", borderRadius: 8, padding: "10px 12px" }}>
                        <strong>{nombre(parte.personaId)}</strong>
                        <span style={{ color: "#64748b", fontSize: 13 }}>Importe asignado: {ars(parte.importe)}</span>
                      </div>
                    ))}
                </div>}
              </article>;
            })}
          </div>}
      </section>
      <p style={{ color: "#7b8794", fontSize: 12, marginTop: 18 }}>Al confirmar una transferencia, se crea un ingreso extraordinario y se acredita el saldo de la cuenta elegida. Los datos siguen siendo temporales.</p>
    </main>
  );
}
