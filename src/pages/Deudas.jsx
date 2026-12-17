import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { saldoARS, saldoUSD, actualizarSaldoARS, actualizarSaldoUSD } from "../utils/saldosCuentas.js";
import { Plus, Pencil, Trash2, X, Check, HandCoins, ArrowDownLeft, ArrowUpRight, CalendarDays, History, CircleDollarSign } from "lucide-react";

const FORM_VACIO = {
  direccion: "debo", personaId: "", personaNombre: "", concepto: "",
  importe: "", moneda: "ARS", fecha: new Date().toISOString().slice(0, 10),
  vencimiento: "", cuotas: "1", notas: ""
};

const dinero = (valor, moneda = "ARS") => Number(valor || 0).toLocaleString("es-AR", {
  style: "currency", currency: moneda, minimumFractionDigits: 2, maximumFractionDigits: 2
});

function pagado(deuda) {
  return (deuda.pagos || []).reduce((s, pago) => s + Number(pago.importe || 0), 0);
}
function saldo(deuda) {
  return Math.max(0, Number(deuda.importe || 0) - pagado(deuda));
}
function nombrePersona(deuda, personas) {
  return personas.find(p => String(p.id) === String(deuda.personaId))?.nombre
    || deuda.personaNombre || "Persona sin identificar";
}

export default function Deudas({ deudas = [], setDeudas, personas = [], cuentas = [], setCuentas = () => {}, setGastos = () => {}, setIngresos = () => {} }) {
  const [mostrarFormulario, setMostrarFormulario] = useState(false);
  const [editandoId, setEditandoId] = useState(null);
  const [formulario, setFormulario] = useState(FORM_VACIO);
  const [pagoPara, setPagoPara] = useState(null);
  const [formPago, setFormPago] = useState({ importe: "", fecha: new Date().toISOString().slice(0, 10), nota: "", cuentaId: "" });
  const [filtro, setFiltro] = useState("todas");

  const resumen = useMemo(() => {
    const totales = { deboARS: 0, cobrarARS: 0, deboUSD: 0, cobrarUSD: 0, pendientes: 0 };
    deudas.forEach(d => {
      const restante = saldo(d);
      if (restante <= 0) return;
      totales.pendientes++;
      const prefijo = d.direccion === "debo" ? "debo" : "cobrar";
      totales[`${prefijo}${d.moneda || "ARS"}`] += restante;
    });
    return totales;
  }, [deudas]);

  const deudasFiltradas = deudas.filter(d => filtro === "todas" || d.direccion === filtro);

  function abrirNueva() {
    setEditandoId(null);
    setFormulario({ ...FORM_VACIO, personaId: personas[0] ? String(personas[0].id) : "" });
    setMostrarFormulario(true);
  }
  function abrirEdicion(deuda) {
    if ((deuda.pagos || []).length > 0) {
      window.alert("Este registro ya tiene pagos. Para conservar las cuentas y movimientos, no se puede modificar su dirección ni su moneda.")
      return
    }
    setEditandoId(deuda.id);
    setFormulario({
      direccion: deuda.direccion, personaId: String(deuda.personaId ?? ""),
      personaNombre: deuda.personaNombre || "", concepto: deuda.concepto || "",
      importe: String(deuda.importe), moneda: deuda.moneda || "ARS",
      fecha: deuda.fecha || FORM_VACIO.fecha, vencimiento: deuda.vencimiento || "",
      cuotas: String(deuda.cuotas || 1), notas: deuda.notas || ""
    });
    setMostrarFormulario(true);
  }
  function guardar(e) {
    e.preventDefault();
    const importe = Number(formulario.importe);
    if (!formulario.concepto.trim() || !Number.isFinite(importe) || importe <= 0) return;
    const persona = personas.find(p => String(p.id) === String(formulario.personaId));
    const registro = {
      id: editandoId ?? `deuda-${Date.now()}`,
      direccion: formulario.direccion,
      personaId: persona?.id ?? null,
      personaNombre: persona ? `${persona.nombre} ${persona.apellido || ""}`.trim() : formulario.personaNombre.trim(),
      concepto: formulario.concepto.trim(), importe, moneda: formulario.moneda,
      fecha: formulario.fecha, vencimiento: formulario.vencimiento,
      cuotas: Math.max(1, Number(formulario.cuotas) || 1), notas: formulario.notas.trim(),
      pagos: editandoId !== null ? (deudas.find(d => d.id === editandoId)?.pagos || []) : []
    };
    setDeudas(actual => editandoId !== null
      ? actual.map(d => d.id === editandoId ? registro : d)
      : [registro, ...actual]);
    setMostrarFormulario(false);
    setEditandoId(null);
    setFormulario(FORM_VACIO);
  }
  function registrarPago(e) {
    e.preventDefault();
    const deuda = deudas.find(d => d.id === pagoPara);
    const importe = Number(formPago.importe);
    if (!deuda || !Number.isFinite(importe) || importe <= 0) return;
    if (importe > saldo(deuda) + 0.000001) {
      window.alert(`El pago supera el saldo pendiente de ${dinero(saldo(deuda), deuda.moneda)}.`);
      return;
    }
    const cuenta = cuentas.find(c => String(c.id) === String(formPago.cuentaId));
    if (!cuenta) { window.alert("Elegí la cuenta o billetera del movimiento."); return; }
    const monedaPago = deuda.moneda || "ARS";
    const saldoCuenta = monedaPago === "USD" ? saldoUSD(cuenta) : saldoARS(cuenta);
    if (deuda.direccion === "debo" && importe > saldoCuenta + 0.000001) {
      window.alert(`La cuenta no tiene saldo suficiente en ${monedaPago}. Disponible: ${dinero(saldoCuenta, monedaPago)}.`); return;
    }
    const idPago = `pago-deuda-${Date.now()}`;
    const persona = nombrePersona(deuda, personas);
    const nombreCuenta = cuenta.nombre || cuenta.alias || "Cuenta";
    const titular = cuenta.titular || personas[0]?.nombre || "";
    const pago = { id: idPago, importe, fecha: formPago.fecha, nota: formPago.nota.trim(), cuentaId: cuenta.id, cuenta: nombreCuenta, moneda: monedaPago };
    setCuentas(lista => lista.map(c => String(c.id) !== String(cuenta.id) ? c : monedaPago === "USD"
      ? actualizarSaldoUSD(c, deuda.direccion === "debo" ? -importe : importe)
      : actualizarSaldoARS(c, deuda.direccion === "debo" ? -importe : importe)));
    if (deuda.direccion === "debo") {
      setGastos(lista => [...lista, { id: idPago, origen: "pago-deuda", concepto: `Pago de deuda: ${deuda.concepto} · ${persona}`, importe, fecha: formPago.fecha, categoria: "Otros", subcategoria: "", medioPago: "Transferencia", cuenta: nombreCuenta, cuentaId: cuenta.id, titular, descripcion: formPago.nota.trim() || `Pago a ${persona}`, monedaOriginal: monedaPago, equivalenteARS: monedaPago === "ARS" ? importe : 0, importeFinalARS: monedaPago === "ARS" ? importe : 0 }]);
    } else {
      setIngresos(lista => [...lista, { id: idPago, origen: "cobro-deuda", concepto: `Cobro de deuda: ${deuda.concepto} · ${persona}`, importe, moneda: monedaPago, fecha: formPago.fecha, tipo: "Extraordinario", cuenta: nombreCuenta, cuentaId: cuenta.id, titular, descripcion: formPago.nota.trim() || `Cobro a ${persona}`, recurrente: false }]);
    }
    setDeudas(actual => actual.map(d => d.id === deuda.id ? { ...d, pagos: [...(d.pagos || []), pago] } : d));
    setPagoPara(null);
    setFormPago({ importe: "", fecha: new Date().toISOString().slice(0, 10), nota: "", cuentaId: "" });
  }
  function eliminar(deuda) {
    if ((deuda.pagos || []).length > 0) {
      window.alert("Esta deuda tiene pagos vinculados. No se puede eliminar para conservar el historial y los movimientos asociados.")
      return
    }
    if (!window.confirm(`¿Eliminar el registro "${deuda.concepto}"? Esta acción también elimina su historial de pagos.`)) return;
    setDeudas(actual => actual.filter(d => d.id !== deuda.id));
  }

  return (
    <main className="main-content">
      <header className="topbar">
        <div><h1>Deudas y préstamos</h1><p>Controlá lo que debés y lo que tenés para cobrar, incluidos los pagos parciales.</p></div>
        <button className="add-button" type="button" onClick={abrirNueva}><Plus size={17} /> Registrar deuda o préstamo</button>
      </header>

      <section className="summary-grid">
        <article className="summary-card"><span><ArrowUpRight size={16} /> Debo en pesos</span><h2>{dinero(resumen.deboARS)}</h2><small>Saldo pendiente</small></article>
        <article className="summary-card"><span><ArrowDownLeft size={16} /> Me deben en pesos</span><h2>{dinero(resumen.cobrarARS)}</h2><small>Saldo pendiente por cobrar</small></article>
        <article className="summary-card"><span>Debo en dólares</span><h2>{dinero(resumen.deboUSD, "USD")}</h2><small>Se mantiene la moneda original</small></article>
        <article className="summary-card"><span>Me deben en dólares</span><h2>{dinero(resumen.cobrarUSD, "USD")}</h2><small>Se mantiene la moneda original</small></article>
      </section>

      {mostrarFormulario && <section className="panel" style={{ marginBottom: 18 }}>
        <div className="panel-header" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h3>{editandoId !== null ? "Editar deuda o préstamo" : "Nuevo registro"}</h3>
          <button type="button" onClick={() => setMostrarFormulario(false)} aria-label="Cerrar"><X size={18} /></button>
        </div>
        <form className="card-form" onSubmit={guardar}>
          <label>Situación<select value={formulario.direccion} onChange={e => setFormulario(f => ({ ...f, direccion: e.target.value }))}><option value="debo">Yo debo dinero</option><option value="cobrar">Me deben dinero</option></select></label>
          <label>Persona<select value={formulario.personaId} onChange={e => setFormulario(f => ({ ...f, personaId: e.target.value }))}><option value="">Seleccionar persona</option>{personas.map(p => <option key={p.id} value={p.id}>{p.nombre} {p.apellido || ""}</option>)}</select><small>¿No aparece? <Link to="/personas">Agregala en Personas</Link> antes de guardar la deuda.</small></label>
          <label>Concepto<input value={formulario.concepto} onChange={e => setFormulario(f => ({ ...f, concepto: e.target.value }))} placeholder="Ej. Préstamo para arreglar el auto" required /></label>
          <label>Importe original<input type="number" min="0.01" step="0.01" value={formulario.importe} onChange={e => setFormulario(f => ({ ...f, importe: e.target.value }))} placeholder="Ej. 250000" required /></label>
          <label>Moneda<select value={formulario.moneda} onChange={e => setFormulario(f => ({ ...f, moneda: e.target.value }))}><option value="ARS">Pesos (ARS)</option><option value="USD">Dólares (USD)</option></select></label>
          <label>Fecha del registro<input type="date" value={formulario.fecha} onChange={e => setFormulario(f => ({ ...f, fecha: e.target.value }))} /></label>
          <label>Vencimiento (opcional)<input type="date" value={formulario.vencimiento} onChange={e => setFormulario(f => ({ ...f, vencimiento: e.target.value }))} /></label>
          <label>Cuotas acordadas<input type="number" min="1" step="1" value={formulario.cuotas} onChange={e => setFormulario(f => ({ ...f, cuotas: e.target.value }))} /></label>
          <label style={{ gridColumn: "1 / -1" }}>Notas (opcional)<input value={formulario.notas} onChange={e => setFormulario(f => ({ ...f, notas: e.target.value }))} placeholder="Condiciones acordadas, referencia, etc." /></label>
          <div style={{ gridColumn: "1 / -1", display: "flex", gap: 8 }}><button className="add-button" type="submit"><Check size={16} /> {editandoId !== null ? "Guardar cambios" : "Guardar registro"}</button><button type="button" onClick={() => setMostrarFormulario(false)}>Cancelar</button></div>
        </form>
      </section>}

      <section className="panel" style={{ marginBottom: 18, display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <label>Mostrar<select value={filtro} onChange={e => setFiltro(e.target.value)}><option value="todas">Todas</option><option value="debo">Lo que debo</option><option value="cobrar">Lo que me deben</option></select></label>
        <span style={{ color: "#718096", fontSize: 13 }}>{resumen.pendientes} registro(s) con saldo pendiente</span>
      </section>

      <section className="panel">
        <div className="panel-header"><h3>Registro de deudas y préstamos</h3></div>
        {deudasFiltradas.length === 0 ? <div className="empty-state" style={{ textAlign: "center", padding: 28 }}><HandCoins size={30} /><p>No hay deudas registradas. Podés cargar tanto préstamos recibidos como dinero que prestaste.</p></div> :
          <div style={{ display: "grid", gap: 12 }}>
            {deudasFiltradas.map(deuda => {
              const abonado = pagado(deuda);
              const restante = saldo(deuda);
              const completa = restante <= 0;
              const atrasada = !completa && deuda.vencimiento && deuda.vencimiento < new Date().toISOString().slice(0, 10);
              return <article key={deuda.id} style={{ border: "1px solid #e5ebef", borderRadius: 12, padding: 16 }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
                  <div><strong style={{ fontSize: 16 }}>{deuda.concepto}</strong><div style={{ color: "#718096", fontSize: 13, marginTop: 4 }}>{deuda.direccion === "debo" ? "Le debés a" : "Te debe"} {nombrePersona(deuda, personas)} · {deuda.fecha || "Sin fecha"}</div></div>
                  <div style={{ display: "flex", gap: 5, alignItems: "flex-start" }}><button type="button" onClick={() => abrirEdicion(deuda)} aria-label="Editar"><Pencil size={16} /></button><button type="button" onClick={() => eliminar(deuda)} aria-label="Eliminar"><Trash2 size={16} /></button></div>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(135px, 1fr))", gap: 12, marginTop: 14 }}>
                  <div><small>Importe original</small><strong style={{ display: "block" }}>{dinero(deuda.importe, deuda.moneda)}</strong></div>
                  <div><small>Pagado</small><strong style={{ display: "block", color: "#24634f" }}>{dinero(abonado, deuda.moneda)}</strong></div>
                  <div><small>Saldo pendiente</small><strong style={{ display: "block", color: completa ? "#24634f" : atrasada ? "#b42318" : "#263746" }}>{dinero(restante, deuda.moneda)}</strong></div>
                  <div><small>Cuotas acordadas</small><strong style={{ display: "block" }}>{deuda.cuotas || 1}</strong></div>
                </div>
                {deuda.vencimiento && <div style={{ color: atrasada ? "#b42318" : "#718096", fontSize: 13, marginTop: 10, display: "flex", gap: 6, alignItems: "center" }}><CalendarDays size={15} /> Vencimiento: {deuda.vencimiento}{atrasada ? " · Vencida" : ""}</div>}
                {deuda.notas && <p style={{ color: "#64748b", fontSize: 13, marginBottom: 0 }}>{deuda.notas}</p>}
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 14 }}>
                  {!completa && <button className="add-button" type="button" onClick={() => { setPagoPara(deuda.id); setFormPago({ importe: "", fecha: new Date().toISOString().slice(0, 10), nota: "", cuentaId: "" }); }}><Plus size={16} /> Registrar pago</button>}
                  {completa && <strong style={{ color: "#24634f", display: "flex", alignItems: "center", gap: 6 }}><Check size={16} /> Cancelada</strong>}
                  {(deuda.pagos || []).length > 0 && <span style={{ color: "#718096", fontSize: 13, display: "flex", alignItems: "center", gap: 5 }}><History size={15} /> {(deuda.pagos || []).length} pago(s) registrado(s)</span>}
                </div>
                {pagoPara === deuda.id && <form onSubmit={registrarPago} className="card-form" style={{ marginTop: 14, paddingTop: 14, borderTop: "1px solid #edf1f4" }}>
                  <label>Importe del pago<input type="number" min="0.01" max={restante} step="0.01" value={formPago.importe} onChange={e => setFormPago(f => ({ ...f, importe: e.target.value }))} placeholder={`Máximo ${restante}`} required /></label>
                  <label>Fecha<input type="date" value={formPago.fecha} onChange={e => setFormPago(f => ({ ...f, fecha: e.target.value }))} /></label>
                  <label>Cuenta o billetera<select value={formPago.cuentaId} onChange={e => setFormPago(f => ({ ...f, cuentaId: e.target.value }))} required><option value="">Seleccionar cuenta</option>{cuentas.map(c => <option key={c.id} value={c.id}>{c.nombre || c.alias} · {dinero((deuda.moneda || "ARS") === "USD" ? saldoUSD(c) : saldoARS(c), deuda.moneda || "ARS")}</option>)}</select></label>
                  <label style={{ gridColumn: "1 / -1" }}>Nota (opcional)<input value={formPago.nota} onChange={e => setFormPago(f => ({ ...f, nota: e.target.value }))} /></label>
                  <div style={{ gridColumn: "1 / -1", display: "flex", gap: 8 }}><button className="add-button" type="submit"><Check size={16} /> Confirmar pago</button><button type="button" onClick={() => setPagoPara(null)}>Cancelar</button></div>
                </form>}
                {(deuda.pagos || []).length > 0 && <details style={{ marginTop: 12 }}><summary style={{ cursor: "pointer", color: "#24634f", display: "flex", alignItems: "center", gap: 6 }}><History size={15} /> Ver historial de pagos</summary><div style={{ marginTop: 8, display: "grid", gap: 6 }}>{deuda.pagos.map(pago => <div key={pago.id} style={{ display: "flex", justifyContent: "space-between", gap: 10, borderBottom: "1px solid #edf1f4", padding: "7px 0", fontSize: 13 }}><span>{pago.fecha} {pago.nota ? `· ${pago.nota}` : ""}</span><strong>{dinero(pago.importe, deuda.moneda)}</strong></div>)}</div></details>}
              </article>;
            })}
          </div>}
      </section>
      <p style={{ color: "#7b8794", fontSize: 12, marginTop: 18 }}>Al pagar una deuda, se descuenta el importe de la cuenta elegida y queda registrado en Gastos. Al cobrar, se acredita en la cuenta y aparece en Ingresos. Los datos siguen siendo temporales.</p>
    </main>
  );
}

