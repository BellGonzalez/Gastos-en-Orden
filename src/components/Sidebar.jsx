import { useEffect, useState } from "react";
import {
  LayoutDashboard, CreditCard, ReceiptText, CalendarDays, Users, DollarSign,
  ChartNoAxesCombined, Settings, Wallet, PiggyBank, HandCoins, TrendingUp,
  Banknote, LogOut, Calculator
} from "lucide-react";
import { NavLink } from "react-router-dom";
import { signOut } from "firebase/auth";
import { auth } from "../services/firebase";
import { avatarDicebear } from "../utils/avatarDicebear";

function Sidebar({ usuario }) {
  const [avatarVersion, setAvatarVersion] = useState(0)
  useEffect(() => {
    function actualizarAvatar(evento) {
      if (evento.detail?.uid === (usuario?.uid || 'local')) setAvatarVersion(version => version + 1)
    }
    window.addEventListener('gastos-en-orden:avatar-cambiado', actualizarAvatar)
    return () => window.removeEventListener('gastos-en-orden:avatar-cambiado', actualizarAvatar)
  }, [usuario?.uid])
  const avatar = avatarDicebear(usuario)
  async function cerrarSesion() {
    try { await signOut(auth); }
    catch (error) { console.error("Error al cerrar sesión:", error); }
  }
  return (
    <aside className="sidebar">
      <div className="logo"><Wallet size={27} /><h2>Gastos en Orden</h2></div>
      <nav>
        <p className="menu-title">PRINCIPAL</p>
        <NavLink to="/" end><LayoutDashboard size={18} />Inicio</NavLink>
        <NavLink to="/ingresos"><Banknote size={18} />Ingresos</NavLink>
        <NavLink to="/tarjetas"><CreditCard size={18} />Tarjetas</NavLink>
        <NavLink to="/gastos"><ReceiptText size={18} />Gastos</NavLink>
        <NavLink to="/cuotas"><CalendarDays size={18} />Cuotas</NavLink>
        <NavLink to="/billeteras"><Wallet size={18} />Cuentas y billeteras</NavLink>
        <p className="menu-title">ADMINISTRACIÓN</p>
        <NavLink to="/presupuestos"><ChartNoAxesCombined size={18} />Presupuestos</NavLink>
        <NavLink to="/simulador-compras"><Calculator size={18} />Simulador de compras</NavLink>
        <NavLink to="/personas"><Users size={18} />Personas</NavLink>
        <NavLink to="/deudas"><HandCoins size={18} />Deudas y préstamos</NavLink>
        <NavLink to="/compartidos"><Users size={18} />Gastos compartidos</NavLink>
        <p className="menu-title">PLANIFICACIÓN</p>
        <NavLink to="/objetivos-y-planes"><CalendarDays size={18} />Objetivos y planes</NavLink>
        <NavLink to="/ahorros"><PiggyBank size={18} />Ahorros</NavLink>
        <NavLink to="/inversiones"><TrendingUp size={18} />Inversiones</NavLink>
        <NavLink to="/dolares"><DollarSign size={18} />Dólares</NavLink>
        <NavLink to="/estadisticas"><ChartNoAxesCombined size={18} />Estadísticas</NavLink>
        <p className="menu-title">SISTEMA</p>
        <NavLink to="/configuracion"><Settings size={18} />Configuración</NavLink>
      </nav>
      <div className="user-profile">
        <div className="avatar">{usuario?.email?.charAt(0).toUpperCase() || "U"}<img key={avatarVersion} className="avatar-image" src={avatar} alt="" onError={e => { e.currentTarget.style.display = "none" }} /></div>
        <div className="user-information"><strong>Mi cuenta</strong><small>{usuario?.email}</small></div>
        <button type="button" className="logout-button" onClick={cerrarSesion} title="Cerrar sesión"><LogOut size={19} /></button>
      </div>
    </aside>
  );
}
export default Sidebar;
