
import { useState } from "react";
import { doc, setDoc, serverTimestamp } from "firebase/firestore";

import { auth, db } from "../services/firebase";

function Perfil({ usuario: usuarioProp, onPerfilGuardado = () => {} }) {
  const usuario = usuarioProp || auth.currentUser;

  const [nombre, setNombre] = useState("");
  const [apellido, setApellido] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");

  async function guardarPerfil(e) {
    e.preventDefault();

    setGuardando(true);
    setError("");

    try {
      await setDoc(doc(db, "users", usuario.uid), {
        nombre: nombre.trim(),
        apellido: apellido.trim(),
        email: usuario.email,
        uid: usuario.uid,
        creadoEn: serverTimestamp(),
        actualizadoEn: serverTimestamp()
      }, { merge: true });
      onPerfilGuardado({ nombre: nombre.trim(), apellido: apellido.trim() });

    } catch (error) {
      console.error("Error al guardar perfil:", error);
      setError("No pudimos guardar tu perfil. Intentá nuevamente.");
    } finally {
      setGuardando(false);
    }
  }

  return (
    <main className="login-container">
      <section className="login-card">
        <h1>Tu perfil</h1>

        <p>Completá tus datos para continuar.</p>

        <form onSubmit={guardarPerfil}>
          <label>Nombre</label>

          <input
            type="text"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            required
          />

          <label>Apellido</label>

          <input
            type="text"
            value={apellido}
            onChange={(e) => setApellido(e.target.value)}
            required
          />

          <label>Correo electrónico</label>

          <input
            type="email"
            value={usuario?.email || ""}
            disabled
          />

          {error && <p className="login-error">{error}</p>}

          <button type="submit" disabled={guardando}>
            {guardando ? "Guardando..." : "Guardar perfil"}
          </button>
        </form>
      </section>
    </main>
  );
}

export default Perfil;
