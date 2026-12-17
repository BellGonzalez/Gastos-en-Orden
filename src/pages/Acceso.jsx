import { useState } from "react";

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword
} from "firebase/auth";

import { auth } from "../services/firebase";

function Acceso() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [modoRegistro, setModoRegistro] = useState(false);
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(false);

  async function manejarAcceso(e) {
    e.preventDefault();

    setError("");
    setCargando(true);

    try {
      if (modoRegistro) {
        await createUserWithEmailAndPassword(
          auth,
          email.trim(),
          password
        );
      } else {
        await signInWithEmailAndPassword(
          auth,
          email.trim(),
          password
        );
      }
    } catch (error) {
      switch (error.code) {
        case "auth/email-already-in-use":
          setError("Este correo ya está registrado.");
          break;

        case "auth/invalid-email":
          setError("El correo electrónico no es válido.");
          break;

        case "auth/weak-password":
          setError("La contraseña debe tener al menos 6 caracteres.");
          break;

        case "auth/invalid-credential":
          setError("Correo o contraseña incorrectos.");
          break;

        case "auth/network-request-failed":
          setError("Error de conexión. Revisá tu internet.");
          break;

        default:
          setError("No pudimos completar la operación. Intentá nuevamente.");
          console.error(error);
      }
    } finally {
      setCargando(false);
    }
  }

  return (
    <main className="login-container">
      <section className="login-card">

        <h1>Gastos en Orden</h1>

        <p>
          {modoRegistro
            ? "Creá tu cuenta para comenzar."
            : "Ingresá a tu administración financiera."}
        </p>

        <form onSubmit={manejarAcceso}>

          <label htmlFor="email">
            Correo electrónico
          </label>

          <input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="correo@ejemplo.com"
            autoComplete="email"
            required
          />

          <label htmlFor="password">
            Contraseña
          </label>

          <input
            id="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Mínimo 6 caracteres"
            autoComplete={modoRegistro ? "new-password" : "current-password"}
            minLength={6}
            required
          />

          {error && (
            <p className="login-error">
              {error}
            </p>
          )}

          <button type="submit" disabled={cargando}>
            {cargando
              ? "Procesando..."
              : modoRegistro
                ? "Crear cuenta"
                : "Iniciar sesión"}
          </button>

        </form>

        <button
          type="button"
          className="login-switch"
          onClick={() => {
            setModoRegistro(!modoRegistro);
            setError("");
          }}
        >
          {modoRegistro
            ? "Ya tengo una cuenta"
            : "Crear una cuenta nueva"}
        </button>

      </section>
    </main>
  );
}

export default Acceso;
