import { useState } from "react";
import { SelectorComuna, SelectorRol } from "./campos";
import { FondoFoto, Pestanas } from "./piezas";
import { fotoEstadio } from "../lib/fotos";
import { claseCampo, clasePrincipal } from "../lib/estilos";
import { ir, useCerrarConAtras } from "../lib/ruta";
import { CLAVE_MINIMA } from "../lib/sesion";

const MODOS = [
  { id: "entrar", titulo: "Iniciar sesión" },
  { id: "crear", titulo: "Crear cuenta" },
];

// onEntrar, onCrear y onRecuperar devuelven un mensaje de error, o null si salió bien.
// "oculto": hay otra pantalla encima. "aviso" es un texto para quien llega desde un enlace (una invitación o un correo).
export default function Acceso({ onEntrar, onCrear, onRecuperar, aviso, oculto = false }) {
  const [modo, setModo] = useState("entrar"); // "entrar" | "crear" | "recuperar"
  const [correo, setCorreo] = useState("");
  const [clave, setClave] = useState("");
  const [verClave, setVerClave] = useState(false);
  const [datos, setDatos] = useState({ full_name: "", phone: "", city: "", role: "player" });
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");
  const [enviado, setEnviado] = useState(false); // ya se pidió el correo de recuperación

  const creando = modo === "crear";
  const recuperando = modo === "recuperar";
  const cambiarModo = (m) => {
    setModo(m);
    setError("");
    setEnviado(false);
  };
  useCerrarConAtras(!oculto && modo !== "entrar", () => cambiarModo("entrar"));
  const cambiar = (campo, valor) => setDatos((d) => ({ ...d, [campo]: valor }));

  const enviar = async (e) => {
    e.preventDefault();
    if (creando && !(datos.full_name.trim() && datos.phone.trim() && datos.city)) {
      setError("Completa nombre, teléfono y comuna.");
      return;
    }
    setEnviando(true);
    setError("");
    if (recuperando) {
      const fallo = await onRecuperar(correo.trim());
      setEnviando(false);
      if (fallo) setError(fallo);
      else setEnviado(true);
      return;
    }
    const acceso = { email: correo.trim(), password: clave };
    const mensaje = creando
      ? await onCrear(acceso, { ...datos, full_name: datos.full_name.trim(), phone: datos.phone.trim() })
      : await onEntrar(acceso);
    setEnviando(false);
    if (mensaje) setError(mensaje);
  };

  return (
    <div className="relative min-h-screen bg-[#0b0a08] text-white font-display flex items-center">
      <FondoFoto foto={fotoEstadio} alto="h-[26rem]" />
      <div
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_top,rgba(232,182,90,0.14),transparent_60%)]"
        aria-hidden="true"
      />
      <main className="relative w-full max-w-md mx-auto px-5 py-10">
        <h1 className="text-center text-5xl font-bold bg-gradient-to-r from-[#f6cf86] to-[#d99a3e] bg-clip-text text-transparent">
          LT Sport
        </h1>
        <p className="mt-3 text-center text-[15px] text-zinc-200">
          Organiza partidos, conecta jugadores y vive el deporte local.
        </p>

        {aviso && (
          <p role="status" className="mt-6 rounded-2xl border border-[#e8b65a]/40 bg-[#1f1a10] px-4 py-3 text-center text-[15px] text-[#f6cf86]">
            {aviso}
          </p>
        )}

        <div className="mt-8 rounded-3xl border border-white/10 bg-[#17150f]/90 p-5">
          {recuperando ? (
            <>
              <h2 className="text-xl font-medium">Recuperar contraseña</h2>
              <p className="mt-1 text-sm text-zinc-400">Te enviaremos un enlace para crear una nueva.</p>
            </>
          ) : (
          <div className="-mt-5">
            <Pestanas
              etiqueta="Entrar o crear una cuenta"
              opciones={MODOS}
              activa={modo}
              onCambiar={cambiarModo}
            />
          </div>
          )}

          <form onSubmit={enviar} className="mt-5 space-y-4 text-sm text-zinc-400">
            <label className="block">
              Correo electrónico
              <input
                type="email"
                required
                autoComplete="email"
                value={correo}
                onChange={(e) => setCorreo(e.target.value)}
                className={claseCampo}
              />
            </label>

            {!recuperando && (
            <div>
              <div className="flex items-center justify-between">
                <label htmlFor="acceso-clave">Contraseña</label>
                <button
                  type="button"
                  onClick={() => setVerClave((v) => !v)}
                  className="-my-2 min-h-11 px-2 -mr-2 text-[#e8b65a] rounded focus-visible:outline-2 focus-visible:outline-[#e8b65a]"
                >
                  {verClave ? "Ocultar" : "Mostrar"}
                </button>
              </div>
              <input
                id="acceso-clave"
                type={verClave ? "text" : "password"}
                required
                minLength={creando ? CLAVE_MINIMA : undefined}
                autoComplete={creando ? "new-password" : "current-password"}
                value={clave}
                onChange={(e) => setClave(e.target.value)}
                className={claseCampo}
              />
              {creando && <p className="mt-1 text-zinc-400">Mínimo {CLAVE_MINIMA} caracteres.</p>}
            </div>
            )}

            {creando && (
              <>
                <label className="block">
                  Nombre completo
                  <input
                    type="text"
                    autoComplete="name"
                    value={datos.full_name}
                    onChange={(e) => cambiar("full_name", e.target.value)}
                    className={claseCampo}
                  />
                </label>
                <label className="block">
                  Teléfono
                  <input
                    type="tel"
                    autoComplete="tel"
                    value={datos.phone}
                    onChange={(e) => cambiar("phone", e.target.value)}
                    className={claseCampo}
                  />
                </label>
                <label className="block">
                  Comuna
                  <SelectorComuna valor={datos.city} onCambiar={(c) => cambiar("city", c)} />
                </label>
                <SelectorRol valor={datos.role} onCambiar={(r) => cambiar("role", r)} />
              </>
            )}

            {enviado && (
              <p role="status" className="text-emerald-300">
                Si hay una cuenta con ese correo, te llegará un enlace. Revisa también el spam.
              </p>
            )}
            {error && <p role="alert" className="text-red-300">{error}</p>}

            <button type="submit" disabled={enviando} className={clasePrincipal}>
              {enviando ? "Un momento…" : creando ? "Crear cuenta" : recuperando ? "Enviar enlace" : "Entrar"}
            </button>
            {creando && (
              <p className="text-center">
                Al crear tu cuenta aceptas cómo cuidamos tus datos, explicado en la política de privacidad de abajo.
              </p>
            )}
            {!creando && (
              <button
                type="button"
                onClick={() => cambiarModo(recuperando ? "entrar" : "recuperar")}
                className="min-h-11 w-full text-[#e8b65a] rounded focus-visible:outline-2 focus-visible:outline-[#e8b65a]"
              >
                {recuperando ? "Volver a iniciar sesión" : "Olvidé mi contraseña"}
              </button>
            )}
          </form>
        </div>

        <button
          type="button"
          onClick={() => ir("/privacidad")}
          className="mt-4 min-h-11 w-full text-sm text-[#e8b65a] rounded focus-visible:outline-2 focus-visible:outline-[#e8b65a]"
        >
          Política de privacidad
        </button>
        <p className="mt-2 text-center text-xs text-zinc-400">LT Sport · Deportes locales en equipo</p>
      </main>
    </div>
  );
}
