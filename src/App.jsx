import { useEffect, useRef, useState } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { onAuthStateChanged } from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";

import { auth, db } from "./services/firebase";
import Acceso from "./pages/Acceso.jsx";
import Perfil from "./pages/Perfil.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import Tarjetas from "./pages/Tarjetas.jsx";
import Ingresos from "./pages/Ingresos.jsx";
import Gastos from "./pages/Gastos.jsx";
import Cuotas from "./pages/Cuotas.jsx";
import Suscripciones from "./pages/Suscripciones.jsx";
import CuentasYBilleteras from "./pages/CuentasYBilleteras.jsx";
import Presupuestos from "./pages/Presupuestos.jsx";
import SimuladorCompras from "./pages/SimuladorCompras.jsx";
import Personas from "./pages/Personas.jsx";
import Deudas from "./pages/Deudas.jsx";
import GastosCompartidos from "./pages/GastosCompartidos.jsx";
import Estadisticas from "./pages/Estadisticas.jsx";
import ObjetivosYPlanes from "./pages/ObjetivosYPlanes.jsx";
import Configuracion from "./pages/Configuracion.jsx";
import Sidebar from "./components/Sidebar.jsx";
import "./App.css";

function App() {
  const [usuario, setUsuario] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [perfilCompleto, setPerfilCompleto] = useState(false);
  const [nombreTitular, setNombreTitular] = useState("");
  const [verificandoPerfil, setVerificandoPerfil] = useState(false);
  const [datosListos, setDatosListos] = useState(false);
  const [estadoSincronizacion, setEstadoSincronizacion] = useState("guardado");
  const [reintentoSincronizacion, setReintentoSincronizacion] = useState(0);
  const colaGuardado = useRef(Promise.resolve());

  // Estado compartido y sincronizado con Firestore por usuario.
  const [ingresos, setIngresos] = useState([]);
  const [gastos, setGastos] = useState([]);
  const [tarjetas, setTarjetas] = useState([]);
  const [cuentas, setCuentas] = useState([]);
  const [presupuestos, setPresupuestos] = useState([]);
  const [estadosCuotas, setEstadosCuotas] = useState({});
  const [deudas, setDeudas] = useState([]);
  const [acuerdosCompartidos, setAcuerdosCompartidos] = useState([]);
  const [personas, setPersonas] = useState([]);

  function cambiarEstadoCuota(gastoId, indiceCuota, pagada) {
    setEstadosCuotas(actual => ({
      ...actual,
      [gastoId]: { ...(actual[gastoId] || {}), [indiceCuota]: pagada }
    }));
  }

  useEffect(() => {
    const cancelarSuscripcion = onAuthStateChanged(auth, async (usuarioActual) => {
      setCargando(true);
      setDatosListos(false);
      setUsuario(usuarioActual);
      if (!usuarioActual) {
        setPerfilCompleto(false);
        setDatosListos(false);
        setCargando(false);
        return;
      }
      setVerificandoPerfil(true);
      try {
        const referenciaPerfil = doc(db, "users", usuarioActual.uid);
        const resultado = await getDoc(referenciaPerfil);
        const datos = resultado.exists() ? resultado.data() : null;
        setPerfilCompleto(Boolean(datos?.nombre?.trim() && datos?.apellido?.trim()));
        setNombreTitular(datos?.nombre?.trim() || "");
        const personaTitular = { id: usuarioActual.uid, nombre: datos?.nombre?.trim() || "Titular", apellido: datos?.apellido?.trim() || "", vinculo: "Titular de la cuenta", email: usuarioActual.email || "", telefono: "", notas: "", protegida: true };
        const guardados = datos?.appData;
        if (guardados && typeof guardados === "object") {
          setIngresos(Array.isArray(guardados.ingresos) ? guardados.ingresos : []);
          setGastos(Array.isArray(guardados.gastos) ? guardados.gastos : []);
          setTarjetas(Array.isArray(guardados.tarjetas) ? guardados.tarjetas : []);
          setCuentas(Array.isArray(guardados.cuentas) ? guardados.cuentas : []);
          setPresupuestos(Array.isArray(guardados.presupuestos) ? guardados.presupuestos : []);
          setEstadosCuotas(guardados.estadosCuotas && typeof guardados.estadosCuotas === "object" ? guardados.estadosCuotas : {});
          setDeudas(Array.isArray(guardados.deudas) ? guardados.deudas : []);
          setAcuerdosCompartidos(Array.isArray(guardados.acuerdosCompartidos) ? guardados.acuerdosCompartidos : []);
          setPersonas(Array.isArray(guardados.personas) && guardados.personas.length ? guardados.personas : [personaTitular]);
        } else {
          setIngresos([]); setGastos([]); setTarjetas([]); setCuentas([]); setPresupuestos([]);
          setEstadosCuotas({}); setDeudas([]); setAcuerdosCompartidos([]); setPersonas([personaTitular]);
        }
        setDatosListos(true);
      } catch (error) {
        console.error("Error al verificar el perfil:", error);
        setPerfilCompleto(false);
        setEstadoSincronizacion("error");
      } finally {
        setVerificandoPerfil(false);
        setCargando(false);
      }
    });
    return () => cancelarSuscripcion();
  }, []);

  useEffect(() => {
    if (!usuario?.uid || !datosListos || !perfilCompleto) return undefined;
    setEstadoSincronizacion("guardando");
    const temporizador = window.setTimeout(async () => {
      try {
        const appData = JSON.parse(JSON.stringify({
          version: 1, ingresos, gastos, tarjetas, cuentas, presupuestos,
          estadosCuotas, deudas, acuerdosCompartidos, personas
        }));
        colaGuardado.current = colaGuardado.current.catch(() => {}).then(() =>
          setDoc(doc(db, "users", usuario.uid), { appData }, { merge: true })
        );
        await colaGuardado.current;
        setEstadoSincronizacion("guardado");
      } catch (error) {
        console.error("Error al guardar los datos financieros:", error);
        setEstadoSincronizacion("error");
      }
    }, 700);
    return () => window.clearTimeout(temporizador);
  }, [usuario, datosListos, perfilCompleto, ingresos, gastos, tarjetas, cuentas, presupuestos, estadosCuotas, deudas, acuerdosCompartidos, personas, reintentoSincronizacion]);

  if (cargando || verificandoPerfil) {
    return <main className="loading-container"><p>Cargando Gastos en Orden...</p></main>;
  }
  if (!usuario) return <Acceso />;
  if (!perfilCompleto) return <Perfil usuario={usuario} onPerfilGuardado={({ nombre, apellido }) => {
    setNombreTitular(nombre);
    setPersonas([{ id: usuario.uid, nombre, apellido, vinculo: "Titular de la cuenta", email: usuario.email || "", telefono: "", notas: "", protegida: true }]);
    setPerfilCompleto(true);
  }} />;

  return (
    <BrowserRouter>
      <div className="app-container">
        <Sidebar usuario={usuario} />
        <div role="status" style={{ position: "fixed", right: 16, bottom: 14, zIndex: 500, display: "flex", alignItems: "center", gap: 8, padding: "8px 12px", borderRadius: 999, background: estadoSincronizacion === "error" ? "#fff1f0" : "#ffffff", border: `1px solid ${estadoSincronizacion === "error" ? "#f0c5c1" : "#dce5e1"}`, color: estadoSincronizacion === "error" ? "#a33c37" : "#315f50", boxShadow: "0 4px 16px rgba(15, 35, 45, .08)", fontSize: 12 }}>
          {estadoSincronizacion === "guardando" ? "Guardando tus datos…" : estadoSincronizacion === "error" ? <>No se pudo guardar <button type="button" onClick={() => setReintentoSincronizacion(v => v + 1)} style={{ padding: "2px 7px" }}>Reintentar</button></> : "Datos guardados"}
        </div>
        <Routes>
          <Route path="/" element={<Dashboard ingresos={ingresos} gastos={gastos} cuentas={cuentas} acuerdos={acuerdosCompartidos} tarjetas={tarjetas} deudas={deudas} nombreTitular={nombreTitular} personas={personas} />} />
          <Route path="/ingresos" element={<Ingresos ingresos={ingresos} setIngresos={setIngresos} cuentas={cuentas} setCuentas={setCuentas} personas={personas} />} />
          <Route path="/tarjetas" element={<Tarjetas tarjetas={tarjetas} setTarjetas={setTarjetas} gastos={gastos} cuentas={cuentas} setCuentas={setCuentas} personas={personas} />} />
          <Route path="/gastos" element={<Gastos gastos={gastos} setGastos={setGastos} tarjetas={tarjetas} personas={personas} acuerdos={acuerdosCompartidos} setAcuerdos={setAcuerdosCompartidos} cuentas={cuentas} setCuentas={setCuentas} />} />
          <Route path="/cuotas" element={<Cuotas gastos={gastos} estadosCuotas={estadosCuotas} onCambiarEstadoCuota={cambiarEstadoCuota} />} />
          <Route path="/billeteras" element={<CuentasYBilleteras cuentas={cuentas} setCuentas={setCuentas} personas={personas} />} />
          <Route path="/presupuestos" element={<Presupuestos gastos={gastos} presupuestos={presupuestos} setPresupuestos={setPresupuestos} />} />
          <Route path="/simulador-compras" element={<SimuladorCompras usuario={usuario} ingresos={ingresos} gastos={gastos} tarjetas={tarjetas} personas={personas} />} />
          <Route path="/personas" element={<Personas ingresos={ingresos} gastos={gastos} personas={personas} setPersonas={setPersonas} acuerdos={acuerdosCompartidos} deudas={deudas} />} />
          <Route path="/deudas" element={<Deudas deudas={deudas} setDeudas={setDeudas} personas={personas} cuentas={cuentas} setCuentas={setCuentas} setGastos={setGastos} setIngresos={setIngresos} />} />
          <Route path="/compartidos" element={<GastosCompartidos gastos={gastos} personas={personas} acuerdos={acuerdosCompartidos} setAcuerdos={setAcuerdosCompartidos} ingresos={ingresos} setIngresos={setIngresos} cuentas={cuentas} setCuentas={setCuentas} />} />
          <Route path="/estadisticas" element={<Estadisticas gastos={gastos} ingresos={ingresos} tarjetas={tarjetas} />} />
          <Route path="/objetivos-y-planes" element={<ObjetivosYPlanes usuario={usuario} ingresos={ingresos} setIngresos={setIngresos} gastos={gastos} cuentas={cuentas} setCuentas={setCuentas} />} />
          <Route path="/ahorros" element={<ObjetivosYPlanes usuario={usuario} ingresos={ingresos} setIngresos={setIngresos} gastos={gastos} cuentas={cuentas} setCuentas={setCuentas} />} />
          <Route path="/inversiones" element={<ObjetivosYPlanes usuario={usuario} ingresos={ingresos} setIngresos={setIngresos} gastos={gastos} cuentas={cuentas} setCuentas={setCuentas} />} />
          <Route path="/dolares" element={<ObjetivosYPlanes usuario={usuario} ingresos={ingresos} setIngresos={setIngresos} gastos={gastos} cuentas={cuentas} setCuentas={setCuentas} />} />
          <Route path="/configuracion" element={<Configuracion
            usuario={usuario}
            ingresos={ingresos} setIngresos={setIngresos}
            gastos={gastos} setGastos={setGastos}
            tarjetas={tarjetas} setTarjetas={setTarjetas}
            cuentas={cuentas} setCuentas={setCuentas}
            presupuestos={presupuestos} setPresupuestos={setPresupuestos}
            estadosCuotas={estadosCuotas} setEstadosCuotas={setEstadosCuotas}
            deudas={deudas} setDeudas={setDeudas}
            acuerdosCompartidos={acuerdosCompartidos} setAcuerdosCompartidos={setAcuerdosCompartidos}
            personas={personas} setPersonas={setPersonas}
          />} />
          <Route path="/suscripciones" element={<Suscripciones personas={personas} />} />
          <Route path="*" element={<main className="main-content"><h1>Módulo en desarrollo</h1><p>Estamos preparando esta sección.</p></main>} />
        </Routes>
      </div>
    </BrowserRouter>
  );
}
export default App;

