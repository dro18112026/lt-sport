import { useEffect, useState } from "react";
import Acceso from "./components/Acceso";
import BarraInferior from "./components/BarraInferior";
import ClaveNueva from "./components/ClaveNueva";
import EstadoCarga from "./components/EstadoCarga";
import Mensajes from "./components/Mensajes";
import PaginaAdministrador from "./paginas/Administrador";
import { PaginaInicio, PaginaMapa } from "./paginas/Inicio";
import PaginaAvisos from "./paginas/Avisos";
import PaginaPartido from "./paginas/Partido";
import PaginaPrivacidad from "./paginas/Privacidad";
import PaginaPerfil from "./paginas/Perfil";
import { PaginaCrearPartido, PaginaExplorar, PaginaMisPartidos } from "./paginas/Partidos";
import { PaginaBuscarCancha, PaginaMisReservas, PaginaRecinto, PaginaReserva } from "./paginas/Reservas";
import { panelAdmin } from "./datos/recintos";
import { useCarga } from "./lib/carga";
import { yaEmpezo } from "./lib/horas";
import { useRecibirNotificaciones } from "./lib/notificaciones";
import { comparar, ir, useRuta } from "./lib/ruta";
import { avisoDeAcceso, useSesion } from "./lib/sesion";

// Pantallas del administrador: al entrar a cualquiera se actualizan sus datos.
const VISTAS_ADMIN = {
  "/": "inicio",
  "/mi-recinto": "recinto",
  "/mis-canchas": "canchas",
  "/solicitudes": "solicitudes",
  "/agenda": "agenda",
};

// Botón de la barra de abajo que se marca en cada dirección.
const SECCIONES = {
  "/": "inicio",
  "/explorar": "explorar",
  "/partidos": "partidos",
  "/reservas": "reservas",
  "/perfil": "perfil",
  "/solicitudes": "solicitudes",
  "/agenda": "agenda",
  "/mis-canchas": "canchas",
};

function AppConSesion({ sesion }) {
  const { usuario, perfil } = sesion;
  const { ruta, datos, retrocede } = useRuta();
  useRecibirNotificaciones();
  const [zonaElegida, setZonaElegida] = useState(null); // { ciudad, punto }
  const [pestanaPartidos, setPestanaPartidos] = useState("organizo");

  // Al avanzar, partir desde arriba. Al volver, el navegador recupera la posición.
  useEffect(() => {
    if (!retrocede) window.scrollTo(0, 0);
  }, [ruta, retrocede]);

  const esAdmin = perfil?.role === "venue_admin";
  const panel = useCarga(esAdmin ? `panel-${usuario.id}` : null, () => panelAdmin(usuario.id), ruta in VISTAS_ADMIN ? ruta : "");
  // Solicitudes que todavía se pueden responder.
  const solicitudes = (panel.datos?.reservas ?? []).filter(
    (r) => r.status === "pending" && !yaEmpezo(r.booking_date, r.start_time)
  );

  const zona = zonaElegida
    ? { ...zonaElegida, elegida: true }
    : { ciudad: perfil?.city || "Temuco", punto: null, elegida: false };

  // El detalle de un partido mantiene marcada la sección desde la que se abrió.
  const seccion = SECCIONES[ruta] ?? datos?.desde ?? null;

  const acciones = {
    abrirPartido: ({ id }) => ir(`/partido/${id}`, { datos: { desde: seccion } }),
    abrirReserva: (id) => ir(id ? `/reserva/${id}` : "/reservas"),
    crearPartido: (lugar = null) => ir("/partidos/nuevo", { datos: { lugar } }),
    verRecinto: ({ id }) => ir(`/recinto/${id}`),
  };

  // Botones de la barra de abajo, iguales en toda la app.
  const navegacion = {
    onInicio: () => ir("/"),
    onExplorar: () => ir("/explorar"),
    onPartidos: () => ir("/partidos"),
    onReservas: () => ir("/reservas"),
    onPerfil: () => ir("/perfil"),
    // Solo administrador
    esAdmin,
    solicitudes: solicitudes.length,
    onSolicitudes: () => ir("/solicitudes"),
    onAgenda: () => ir("/agenda"),
    onCanchas: () => ir("/mis-canchas"),
  };

  const comun = { usuario, perfil, zona, acciones, navegacion, onCerrarSesion: sesion.cerrar };

  // La primera que calza. "sinBarra": trae su propia barra o no debe llevarla.
  const paginas = [
    esAdmin && ruta in VISTAS_ADMIN && {
      patron: ruta,
      ver: () => <PaginaAdministrador {...comun} vista={VISTAS_ADMIN[ruta]} panel={panel} solicitudes={solicitudes} />,
    },
    { patron: "/", sinBarra: true, ver: () => <PaginaInicio {...comun} onZona={setZonaElegida} /> },
    { patron: "/mapa", sinBarra: true, ver: () => <PaginaMapa {...comun} /> },
    { patron: "/avisos", ver: () => <PaginaAvisos {...comun} /> },
    { patron: "/privacidad", sinBarra: true, ver: () => <PaginaPrivacidad /> },
    { patron: "/explorar", ver: () => <PaginaExplorar {...comun} /> },
    { patron: "/partidos", ver: () => <PaginaMisPartidos {...comun} pestana={pestanaPartidos} onPestana={setPestanaPartidos} /> },
    {
      patron: "/partidos/nuevo",
      sinBarra: true,
      ver: () => <PaginaCrearPartido {...comun} lugar={datos?.lugar} repetir={datos?.repetir} onCreado={() => setPestanaPartidos("organizo")} />,
    },
    { patron: "/partido/:id", ver: ({ id }) => <PaginaPartido key={id} {...comun} id={id} vista="detalle" /> },
    { patron: "/partido/:id/equipos", sinBarra: true, ver: ({ id }) => <PaginaPartido key={id} {...comun} id={id} vista="equipos" /> },
    { patron: "/partido/:id/editar", sinBarra: true, ver: ({ id }) => <PaginaPartido key={id} {...comun} id={id} vista="editar" /> },
    { patron: "/partido/:id/control", sinBarra: true, ver: ({ id }) => <PaginaPartido key={id} {...comun} id={id} vista="control" /> },
    { patron: "/reservas", ver: () => <PaginaMisReservas {...comun} /> },
    { patron: "/reserva/:id", ver: ({ id }) => <PaginaReserva key={id} id={id} /> },
    { patron: "/canchas", ver: () => <PaginaBuscarCancha {...comun} /> },
    { patron: "/recinto/:id", ver: ({ id }) => <PaginaRecinto key={id} {...comun} id={id} /> },
    { patron: "/recinto/:id/cancha/:canchaId", ver: (v) => <PaginaRecinto key={v.canchaId} {...comun} {...v} /> },
    perfil && {
      patron: "/perfil",
      ver: () => <PaginaPerfil {...comun} onGuardar={sesion.guardarPerfil} onEliminar={sesion.eliminarCuenta} />,
    },
  ].filter(Boolean);

  let contenido = <EstadoCarga titulo="LT Sport" vacio="No encontramos esta pantalla." onVolver={() => ir("/", { reemplazar: true })} />;
  let conBarra = true;
  for (const { patron, sinBarra, ver } of paginas) {
    const valores = comparar(patron, ruta);
    if (!valores) continue;
    contenido = ver(valores);
    conBarra = !sinBarra;
    break;
  }

  if (!conBarra) return contenido;
  return (
    <>
      {/* Espacio para que la barra no tape el final de la pantalla */}
      <div className="bg-[#0b0a08] pb-24">{contenido}</div>
      <BarraInferior activo={seccion} navegacion={navegacion} />
    </>
  );
}

export default function App() {
  const sesion = useSesion();
  const { ruta } = useRuta();
  const enPrivacidad = ruta === "/privacidad";
  useEffect(() => {
    if (enPrivacidad) window.scrollTo(0, 0);
  }, [enPrivacidad]);

  let contenido = <AppConSesion key={sesion.usuario?.id} sesion={sesion} />;
  if (!sesion.lista) contenido = <div className="min-h-screen bg-[#0b0a08]" />;
  else if (!sesion.usuario) {
    // La política se lee sin perder lo que ya se escribió en el formulario.
    contenido = (
      <>
        <div hidden={enPrivacidad}>
          <Acceso
            oculto={enPrivacidad}
            onEntrar={sesion.entrar}
            onCrear={sesion.crear}
            onRecuperar={sesion.recuperar}
            aviso={avisoDeAcceso()}
          />
        </div>
        {enPrivacidad && <PaginaPrivacidad />}
      </>
    );
  } else if (sesion.recuperando) contenido = <ClaveNueva onGuardar={sesion.guardarClave} />;

  return (
    <>
      {contenido}
      <Mensajes />
    </>
  );
}
