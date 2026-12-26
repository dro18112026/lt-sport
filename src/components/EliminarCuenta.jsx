import { useState } from "react";
import { claseCampo, claseSecundario } from "../lib/estilos";
import { useCerrarConAtras } from "../lib/ruta";

const CONSECUENCIAS = [
  "Se borran tu nombre, teléfono, correo, niveles y avisos.",
  "Se cancelan los partidos que organizas y tus reservas por jugar, y avisamos a los demás.",
  "Los partidos que ya jugaste quedan para los demás a nombre de “Jugador eliminado”.",
];
const DE_ADMINISTRADOR = "Tu recinto y sus canchas se cierran, y avisamos a quienes tenían reservas.";

// onEliminar recibe la contraseña y devuelve un mensaje de error, o null si salió bien.
export default function EliminarCuenta({ esAdmin, onEliminar }) {
  const [abierto, setAbierto] = useState(false);
  const [clave, setClave] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");
  const cerrar = () => {
    if (enviando) return;
    setAbierto(false);
    setClave("");
    setError("");
  };
  useCerrarConAtras(abierto && !enviando, cerrar);

  if (!abierto) {
    return (
      <button
        onClick={() => setAbierto(true)}
        className="min-h-11 w-full rounded text-sm text-zinc-400 hover:text-red-300 focus-visible:outline-2 focus-visible:outline-red-300"
      >
        Eliminar mi cuenta
      </button>
    );
  }

  const eliminar = async (e) => {
    e.preventDefault();
    setEnviando(true);
    setError("");
    const mensaje = await onEliminar(clave);
    if (!mensaje) return; // la pantalla ya cambió
    setError(mensaje);
    setEnviando(false);
  };

  return (
    <form onSubmit={eliminar} aria-label="Eliminar mi cuenta" className="mt-4 space-y-4 rounded-3xl border border-red-400/30 bg-[#17150f] p-5 text-sm text-zinc-300">
      <h2 className="text-lg font-medium text-white">¿Eliminar tu cuenta?</h2>
      <p>No se puede deshacer.</p>
      <ul className="list-disc space-y-1.5 pl-5">
        {(esAdmin ? [...CONSECUENCIAS, DE_ADMINISTRADOR] : CONSECUENCIAS).map((c) => <li key={c}>{c}</li>)}
      </ul>
      <label className="block">
        Escribe tu contraseña para confirmar
        <input
          type="password"
          required
          autoComplete="current-password"
          value={clave}
          onChange={(e) => setClave(e.target.value)}
          className={claseCampo}
        />
      </label>
      {error && <p role="alert" className="text-red-300">{error}</p>}
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={cerrar} disabled={enviando} className={claseSecundario}>No, volver</button>
        <button
          type="submit"
          disabled={enviando || !clave}
          className="min-h-11 rounded-xl bg-red-500/20 py-3 text-[15px] font-medium text-red-200 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-red-300"
        >
          {enviando ? "Eliminando…" : "Sí, eliminar"}
        </button>
      </div>
    </form>
  );
}
