import { useMemo, useState } from "react";
import { Pencil, X, Check, Receipt, UserRound, Info, Plus } from "lucide-react";

const dinero = valor => Number(valor || 0).toLocaleString("es-AR", {
  style: "currency", currency: "ARS", minimumFractionDigits: 2, maximumFractionDigits: 2
});

function importeGasto(gasto) {
  if (gasto.monedaOriginal === "USD") return Number(gasto.importeFinalARS ?? gasto.equivalenteARS ?? 0);
  return Number(gasto.importe || 0);
}

export default function Personas({ ingresos = [], gastos = [], personas = [], setPersonas = () => {}, acuerdos = [], deudas = [] }) {
  const [editando, setEditando] = useState(null);
  const [formulario, setFormulario] = useState(null);
  const [personaSeleccionada, setPersonaSeleccionada] = useState("");

  const resumen = useMemo(() => personas.map(persona => {
    const nombreCompleto = `${persona.nombre} ${persona.apellido}`.trim().toLowerCase();
    const ingresosPersona = ingresos.filter(item => !item.recurrente &&
      (item.titular || "").trim().toLowerCase() === persona.nombre.trim().toLowerCase()
    );
    const gastosPersona = gastos.filter(item =>
      (item.titular || "").trim().toLowerCase() === persona.nombre.trim().toLowerCase()
    );
    const deudasPersona = deudas.filter(deuda =>
      (deuda.personaId != null && String(deuda.personaId) === String(persona.id)) ||
      (deuda.personaId == null && (deuda.personaNombre || "").trim().toLowerCase() === nombreCompleto)
    );
    const deudaResumen = { deboARS: 0, cobrarARS: 0, pagadoARS: 0, cobradoARS: 0, deboUSD: 0, cobrarUSD: 0, pagadoUSD: 0, cobradoUSD: 0 };
    const movimientosDeuda = [];
    deudasPersona.forEach(deuda => {
      const moneda = deuda.moneda || "ARS";
      const sufijo = moneda === "USD" ? "USD" : "ARS";
      const totalPagado = (deuda.pagos || []).reduce((suma, pago) => suma + Number(pago.importe || 0), 0);
      const pendiente = Math.max(0, Number(deuda.importe || 0) - totalPagado);
      const debo = deuda.direccion === "debo";
      deudaResumen[`${debo ? "debo" : "cobrar"}${sufijo}`] += pendiente;
      deudaResumen[`${debo ? "pagado" : "cobrado"}${sufijo}`] += totalPagado;
      movimientosDeuda.push({ id: `deuda-${deuda.id}`, concepto: deuda.concepto, fecha: deuda.fecha || "", clase: debo ? "Deuda pendiente" : "Préstamo por cobrar", importeMostrar: Number(deuda.importe || 0), moneda });
      (deuda.pagos || []).forEach(pago => movimientosDeuda.push({
        id: pago.id, concepto: `${debo ? "Pago de deuda" : "Cobro de préstamo"} · ${deuda.concepto}`,
        fecha: pago.fecha || "", clase: debo ? "Deuda abonada" : "Préstamo cobrado",
        importeMostrar: Number(pago.importe || 0), moneda
      }));
    });
    const gastosCompartidosPersona = [];
    const aportesRecibidos = [];
    acuerdos.forEach(acuerdo => {
      const parte = (acuerdo.participaciones || []).find(p => String(p.personaId) === String(persona.id));
      if (!parte || String(parte.personaId) === String(acuerdo.pagadorId)) return;
      const gasto = gastos.find(g => String(g.id) === String(acuerdo.gastoId));
      if (!gasto) return;
      gastosCompartidosPersona.push({
        id: `compartido-${acuerdo.gastoId}-${persona.id}`,
        concepto: gasto.concepto || "Gasto compartido",
        fecha: gasto.fecha || "",
        clase: "Gasto compartido asignado",
        importeMostrar: Number(parte.importe || 0)
      });
      (parte.pagos || []).forEach(pago => {
        aportesRecibidos.push({
          id: pago.id,
          concepto: `Aporte recibido · ${gasto.concepto || "Gasto compartido"}`,
          fecha: pago.fecha || "",
          clase: "Aporte realizado",
          importeMostrar: Number(pago.importe || 0)
        });
      });
    });
    const totalAsignado = gastosCompartidosPersona.reduce((s, item) => s + item.importeMostrar, 0);
    const totalAportado = aportesRecibidos.reduce((s, item) => s + item.importeMostrar, 0);
    return {
      ...persona,
      ingresosTotal: ingresosPersona.reduce((s, item) => s + Number(item.importe || 0), 0),
      gastosTotal: gastosPersona.reduce((s, item) => s + importeGasto(item), 0),
      compartidosAsignados: totalAsignado,
      aportesRealizados: totalAportado,
      saldoCompartido: Math.max(0, totalAsignado - totalAportado),
      ...deudaResumen,
      cantidadIngresos: ingresosPersona.length,
      cantidadGastos: gastosPersona.length,
      movimientos: [
        ...ingresosPersona.map(item => ({ ...item, clase: "Ingreso", fecha: item.fecha || "", importeMostrar: Number(item.importe || 0) })),
        ...gastosPersona.map(item => ({ ...item, clase: "Gasto", fecha: item.fecha || "", importeMostrar: importeGasto(item) })),
        ...gastosCompartidosPersona,
        ...aportesRecibidos,
        ...movimientosDeuda
      ].sort((a, b) => (b.fecha || "").localeCompare(a.fecha || ""))
    };
  }), [personas, ingresos, gastos, acuerdos, deudas]);

  function iniciarEdicion(persona) {
    setEditando(persona.id);
    setFormulario({ ...persona });
  }
  function iniciarAlta() {
    setEditando("nueva");
    setFormulario({ nombre: "", apellido: "", vinculo: "Persona vinculada", email: "", telefono: "", notas: "" });
  }
  function guardar(e) {
    e.preventDefault();
    if (!formulario.nombre.trim()) return;
    const persona = {
      ...formulario,
      id: editando === "nueva" ? `persona-${Date.now()}-${Math.random().toString(36).slice(2, 7)}` : formulario.id,
      nombre: formulario.nombre.trim(),
      apellido: formulario.apellido.trim()
    };
    if (editando === "nueva") {
      setPersonas(actual => [...actual, persona]);
      setPersonaSeleccionada(persona.id);
    } else {
      setPersonas(actual => actual.map(p => p.id === editando ? persona : p));
    }
    setEditando(null);
    setFormulario(null);
  }
  const seleccionada = resumen.find(p => p.id === personaSeleccionada) || resumen[0];

  return (
    <main className="main-content">
      <header className="topbar">
        <div>
          <h1>Personas</h1>
          <p>Agregá personas y consultá sus movimientos para vincularlos con tus deudas.</p>
        </div>
        <button className="add-button" type="button" onClick={iniciarAlta}><Plus size={17} /> Agregar persona</button>
      </header>

      <section className="panel" style={{ marginBottom: 18, display: "flex", gap: 10, alignItems: "flex-start" }}>
        <Info size={19} color="#24634f" style={{ flexShrink: 0, marginTop: 2 }} />
        <p style={{ margin: 0, color: "#64748b" }}>
          Este módulo organiza los movimientos según el titular registrado en Ingresos y Gastos.
          No comparte cuentas, tarjetas ni información privada con otras personas.
        </p>
      </section>

      <section className="summary-grid">
        {resumen.map(persona => (
          <article className="summary-card" key={persona.id} style={{ textAlign: "left" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
              <span style={{ display: "flex", alignItems: "center", gap: 8 }}><UserRound size={18} /> {persona.nombre} {persona.apellido}</span>
              <button type="button" onClick={() => iniciarEdicion(persona)} aria-label={`Editar ${persona.nombre}`}><Pencil size={16} /></button>
            </div>
            <small>{persona.vinculo || "Integrante"}</small>
            <div style={{ marginTop: 16 }}>
              <span>Ingresos registrados</span>
              <h2 style={{ fontSize: 22 }}>{dinero(persona.ingresosTotal)}</h2>
            </div>
            <div style={{ marginTop: 12 }}>
              <span>Gastos registrados</span>
              <h2 style={{ fontSize: 22 }}>{dinero(persona.gastosTotal)}</h2>
            </div>
            <small>{persona.cantidadIngresos} ingreso(s) · {persona.cantidadGastos} gasto(s)</small>
            {(persona.deboARS + persona.cobrarARS + persona.pagadoARS + persona.cobradoARS + persona.deboUSD + persona.cobrarUSD + persona.pagadoUSD + persona.cobradoUSD) > 0 && <div style={{ marginTop: 12, padding: 10, borderRadius: 8, background: "#f2f7f5" }}>
              <strong style={{ display: "block", marginBottom: 6 }}>Deudas y préstamos</strong>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}><span>Saldo pendiente que debés</span><strong>{dinero(persona.deboARS)}{persona.deboUSD > 0 ? ` · ${dinero(persona.deboUSD).replace('$', 'US$')}` : ""}</strong></div>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8, marginTop: 5 }}><span>Saldo pendiente por cobrar</span><strong>{dinero(persona.cobrarARS)}{persona.cobrarUSD > 0 ? ` · ${dinero(persona.cobrarUSD).replace('$', 'US$')}` : ""}</strong></div>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8, marginTop: 5 }}><span>Ya abonado</span><strong style={{ color: "#24634f" }}>{dinero(persona.pagadoARS)}{persona.pagadoUSD > 0 ? ` · ${dinero(persona.pagadoUSD).replace('$', 'US$')}` : ""}</strong></div>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8, marginTop: 5 }}><span>Ya cobrado</span><strong style={{ color: "#24634f" }}>{dinero(persona.cobradoARS)}{persona.cobradoUSD > 0 ? ` · ${dinero(persona.cobradoUSD).replace('$', 'US$')}` : ""}</strong></div>
            </div>}
            {persona.compartidosAsignados > 0 && <div style={{ marginTop: 12, padding: 10, borderRadius: 8, background: "#f2f7f5" }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}><span>Gastos compartidos asignados</span><strong>{dinero(persona.compartidosAsignados)}</strong></div>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8, marginTop: 5 }}><span>Aportes realizados</span><strong style={{ color: "#24634f" }}>{dinero(persona.aportesRealizados)}</strong></div>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8, marginTop: 5 }}><span>Saldo por aportar</span><strong>{dinero(persona.saldoCompartido)}</strong></div>
            </div>}
            <div style={{ marginTop: 14 }}>
              <button className="add-button" type="button" onClick={() => setPersonaSeleccionada(persona.id)}>Ver movimientos</button>
            </div>
          </article>
        ))}
      </section>

      {editando && formulario && (
        <section className="panel" style={{ marginBottom: 18 }}>
          <div className="panel-header" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h3>{editando === "nueva" ? "Agregar persona" : "Editar persona"}</h3>
            <button type="button" onClick={() => { setEditando(null); setFormulario(null); }} aria-label="Cerrar"><X size={18} /></button>
          </div>
          <form className="card-form" onSubmit={guardar}>
            <label>Nombre<input value={formulario.nombre} onChange={e => setFormulario(f => ({ ...f, nombre: e.target.value }))} required /></label>
            <label>Apellido<input value={formulario.apellido} onChange={e => setFormulario(f => ({ ...f, apellido: e.target.value }))} /></label>
            <label>Vínculo o descripción<input value={formulario.vinculo} onChange={e => setFormulario(f => ({ ...f, vinculo: e.target.value }))} placeholder="Ej. Titular, pareja, familiar" /></label>
            <label>Email (opcional)<input type="email" value={formulario.email} onChange={e => setFormulario(f => ({ ...f, email: e.target.value }))} /></label>
            <label>Teléfono (opcional)<input value={formulario.telefono} onChange={e => setFormulario(f => ({ ...f, telefono: e.target.value }))} /></label>
            <label>Notas (opcional)<input value={formulario.notas} onChange={e => setFormulario(f => ({ ...f, notas: e.target.value }))} /></label>
            <div style={{ gridColumn: "1 / -1", display: "flex", gap: 8 }}>
              <button className="add-button" type="submit"><Check size={16} /> {editando === "nueva" ? "Agregar persona" : "Guardar cambios"}</button>
              <button type="button" onClick={() => { setEditando(null); setFormulario(null); }}>Cancelar</button>
            </div>
          </form>
        </section>
      )}

      {seleccionada && (
        <section className="panel">
          <div className="panel-header" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
            <div><h3 style={{ marginBottom: 4 }}>Historial de {seleccionada.nombre}</h3><small style={{ color: "#64748b" }}>Movimientos registrados a su nombre</small></div>
            <select value={personaSeleccionada} onChange={e => setPersonaSeleccionada(e.target.value)} style={{ maxWidth: 220 }}>
              {resumen.map(p => <option key={p.id} value={p.id}>{p.nombre} {p.apellido}</option>)}
            </select>
          </div>
          {seleccionada.movimientos.length === 0 ? (
            <div className="empty-state" style={{ textAlign: "center", padding: 24 }}>
              <Receipt size={28} /><p>Todavía no hay movimientos asociados a esta persona.</p>
            </div>
          ) : (
            <div style={{ display: "grid", gap: 10 }}>
              {seleccionada.movimientos.map((movimiento, indice) => (
                <article key={`${movimiento.clase}-${movimiento.id ?? indice}`} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", borderBottom: "1px solid #edf1f4", padding: "10px 2px" }}>
                  <div>
                    <strong>{movimiento.concepto || movimiento.nombre || movimiento.descripcion || movimiento.categoria || movimiento.clase}</strong>
                    <div style={{ color: "#718096", fontSize: 13 }}>{movimiento.fecha || "Sin fecha"} · {movimiento.clase}{movimiento.categoria ? ` · ${movimiento.categoria}` : ""}</div>
                  </div>
                  <strong style={{ color: ["Ingreso", "Aporte realizado", "Deuda abonada", "Préstamo cobrado"].includes(movimiento.clase) ? "#24634f" : "#263746" }}>{["Ingreso", "Aporte realizado", "Préstamo por cobrar", "Préstamo cobrado"].includes(movimiento.clase) ? "+" : "−"} {movimiento.moneda === "USD" ? Number(movimiento.importeMostrar || 0).toLocaleString("es-AR", { style: "currency", currency: "USD", maximumFractionDigits: 2 }) : dinero(movimiento.importeMostrar)}</strong>
                </article>
              ))}
            </div>
          )}
        </section>
      )}
      <p style={{ color: "#7b8794", fontSize: 12, marginTop: 18 }}>Los datos de este prototipo son temporales. Los movimientos se consultan desde sus módulos originales; acá no se duplican ni se modifican.</p>
    </main>
  );
}
