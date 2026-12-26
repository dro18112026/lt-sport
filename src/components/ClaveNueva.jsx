import { useState } from "react";
import { CLAVE_MINIMA } from "../lib/sesion";
import { claseCampo, clasePrincipal } from "../lib/estilos";

// Se muestra al llegar desde el correo de "Olvidé mi contraseña".
// onGuardar devuelve un mensaje de error, o null si salió bien.
export default function ClaveNueva({ onGuardar }) {
  const [clave, setClave] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");

  const guardar = async (e) => {
    e.preventDefault();
    setEnviando(true);
    setError("");
    const mensaje = await onGuardar(clave);
    if (mensaje) {
      setError(mensaje);
      setEnviando(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0b0a08] text-white font-display flex items-center">
      <main className="w-full max-w-md mx-auto px-5 py-10">
        <h1 className="text-center text-[28px] font-semibold">Crea tu nueva contraseña</h1>
        <form
          onSubmit={guardar}
          className="mt-6 space-y-4 rounded-3xl border border-white/10 bg-[#17150f] p-5 text-sm text-zinc-400"
        >
          <label className="block">
            Nueva contraseña
            <input
              type="password"
              required
              minLength={CLAVE_MINIMA}
              autoComplete="new-password"
              value={clave}
              onChange={(e) => setClave(e.target.value)}
              className={claseCampo}
            />
          </label>
          <p>Mínimo {CLAVE_MINIMA} caracteres.</p>
          {error && <p role="alert" className="text-red-300">{error}</p>}
          <button type="submit" disabled={enviando} className={clasePrincipal}>
            {enviando ? "Guardando…" : "Guardar y entrar"}
          </button>
        </form>
      </main>
    </div>
  );
}
