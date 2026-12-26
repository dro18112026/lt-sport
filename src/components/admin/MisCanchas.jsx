import { useState } from "react";
import { EncabezadoPantalla, FotoDeporte, SinResultados } from "../piezas";
import { claseCampo, claseOpcion, clasePrincipal, claseSecundario } from "../../lib/estilos";
import { formatoCLP, miles } from "../../lib/formato";
import { useCerrarConAtras } from "../../lib/ruta";

const DEPORTES = ["Fútbol", "Fútbol 7", "Básquet", "Vóley", "Pádel", "Tenis"];
const SUPERFICIES = ["Sintético", "Pasto natural", "Cemento", "Madera"];

function Opciones({ titulo, opciones, valor, onCambiar }) {
  // Las canchas antiguas pueden tener un valor que ya no está en la lista.
  const lista = valor && !opciones.includes(valor) ? [valor, ...opciones] : opciones;
  return (
    <div role="group" aria-label={titulo}>
      <p>{titulo}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {lista.map((o) => (
          <button key={o} type="button" onClick={() => onCambiar(o)} aria-pressed={valor === o} className={`${claseOpcion(valor === o)} px-3 py-1.5`}>
            {o}
          </button>
        ))}
      </div>
    </div>
  );
}

function Formulario({ cancha, onGuardar, onCancelar }) {
  const [datos, setDatos] = useState({
    name: cancha?.name ?? "",
    sport: cancha?.sport ?? "",
    surface_type: cancha?.surface_type ?? "",
    capacity: String(cancha?.capacity ?? ""),
    price_per_hour: String(cancha?.price_per_hour ?? ""),
  });
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");

  const cambiar = (campo, valor) => setDatos((d) => ({ ...d, [campo]: valor }));
  const soloNumeros = (campo) => (e) => cambiar(campo, e.target.value.replace(/\D/g, "").slice(0, 7));
  const listo = datos.name.trim() && datos.sport && datos.surface_type && Number(datos.capacity) > 0 && datos.price_per_hour !== "";

  const guardar = async (e) => {
    e.preventDefault();
    if (!listo || enviando) return;
    setEnviando(true);
    setError("");
    const mensaje = await onGuardar({
      ...datos,
      name: datos.name.trim(),
      capacity: Number(datos.capacity),
      price_per_hour: Number(datos.price_per_hour),
    });
    if (mensaje) {
      setError(mensaje);
      setEnviando(false);
    }
  };

  return (
    <form onSubmit={guardar} className="space-y-5 rounded-3xl border border-white/10 bg-[#17150f] p-5 text-sm text-zinc-400">
      <h2 className="text-lg font-medium text-white">{cancha ? "Editar cancha" : "Nueva cancha"}</h2>
      <label className="block">
        Nombre
        <input type="text" value={datos.name} onChange={(e) => cambiar("name", e.target.value)} placeholder="Ej: Cancha 1" className={claseCampo} />
      </label>
      <Opciones titulo="Deporte" opciones={DEPORTES} valor={datos.sport} onCambiar={(v) => cambiar("sport", v)} />
      <Opciones titulo="Superficie" opciones={SUPERFICIES} valor={datos.surface_type} onCambiar={(v) => cambiar("surface_type", v)} />
      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          Jugadores
          <input inputMode="numeric" value={datos.capacity} onChange={soloNumeros("capacity")} placeholder="14" className={claseCampo} />
        </label>
        <label className="block">
          Precio por hora
          <input
            inputMode="numeric"
            value={datos.price_per_hour && `$${miles(datos.price_per_hour)}`}
            onChange={soloNumeros("price_per_hour")}
            placeholder="$30.000"
            className={claseCampo}
          />
        </label>
      </div>
      {error && <p role="alert" className="text-red-300">{error}</p>}
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={onCancelar} className={claseSecundario}>Cancelar</button>
        <button type="submit" disabled={!listo || enviando} className={clasePrincipal}>
          {enviando ? "Guardando…" : "Guardar"}
        </button>
      </div>
    </form>
  );
}

// onGuardar(datos, id?) devuelve un mensaje de error, o null si salió bien.
export default function MisCanchas({ recinto, canchas, cargando, onGuardar, onVolver, onMiRecinto }) {
  const [editando, setEditando] = useState(null); // null | "nueva" | id de la cancha
  useCerrarConAtras(editando !== null, () => setEditando(null));
  const [aviso, setAviso] = useState({}); // { id, texto }

  const guardar = async (datos, id) => {
    const mensaje = await onGuardar(datos, id);
    if (!mensaje) setEditando(null);
    return mensaje;
  };

  const alternar = async (cancha) => {
    const mensaje = await onGuardar({ is_active: !cancha.is_active }, cancha.id);
    setAviso(mensaje ? { id: cancha.id, texto: mensaje } : {});
  };

  return (
    <div className="min-h-screen bg-[#0b0a08] text-white font-display">
      <main className="max-w-md mx-auto px-5 pt-6 pb-8">
        <EncabezadoPantalla titulo="Mis canchas" onVolver={onVolver} />

        {!recinto ? (
          cargando ? (
            <p className="mt-16 text-center text-zinc-400">Cargando canchas…</p>
          ) : (
            <SinResultados texto="Primero registra tu recinto." boton="Registrar recinto" onClick={onMiRecinto} />
          )
        ) : (
          <div className="mt-6 space-y-4">
            {editando === "nueva" ? (
              <Formulario onGuardar={(d) => guardar(d)} onCancelar={() => setEditando(null)} />
            ) : (
              <button onClick={() => setEditando("nueva")} className={clasePrincipal}>Agregar cancha</button>
            )}

            {canchas.length === 0 && editando !== "nueva" && (
              <p className="pt-6 text-center text-zinc-400">Aún no tienes canchas.</p>
            )}

            {canchas.map((c) =>
              editando === c.id ? (
                <Formulario key={c.id} cancha={c} onGuardar={(d) => guardar(d, c.id)} onCancelar={() => setEditando(null)} />
              ) : (
                <article key={c.id} className="rounded-2xl border border-white/10 bg-[#1a1815] p-4">
                  <div className={`flex gap-4 ${c.is_active ? "" : "opacity-60"}`}>
                    <FotoDeporte deporte={c.sport} />
                    <div className="min-w-0 flex-1">
                      <h2 className="text-[17px] font-medium break-words">{c.name}</h2>
                      <p className="mt-0.5 text-sm text-zinc-400">
                        {[c.sport, c.surface_type, `${c.capacity} jugadores`].filter(Boolean).join(" · ")}
                      </p>
                      <p className="mt-1 text-[15px] text-[#f6cf86]">
                        {c.is_active ? `${formatoCLP(c.price_per_hour)} la hora` : "En pausa: no recibe reservas"}
                      </p>
                    </div>
                  </div>
                  {aviso.id === c.id && <p role="alert" className="mt-3 text-sm text-red-300">{aviso.texto}</p>}
                  <div className="mt-4 grid grid-cols-2 gap-2">
                    <button onClick={() => alternar(c)} className={claseSecundario}>{c.is_active ? "Pausar" : "Activar"}</button>
                    <button onClick={() => setEditando(c.id)} className={claseSecundario}>Editar</button>
                  </div>
                </article>
              )
            )}
          </div>
        )}
      </main>
    </div>
  );
}
