import Campana from "../components/Campana";
import EstadoCarga from "../components/EstadoCarga";
import MiRecinto from "../components/MiRecinto";
import Agenda from "../components/admin/Agenda";
import InicioAdmin from "../components/admin/InicioAdmin";
import MisCanchas from "../components/admin/MisCanchas";
import Solicitudes from "../components/admin/Solicitudes";
import { DIAS_AGENDA, crearRecinto, guardarCancha, ubicarRecinto } from "../datos/recintos";
import { responderSolicitud } from "../datos/reservas";
import { ir, volver } from "../lib/ruta";

const atras = () => volver("/");

// "panel" es la carga de panelAdmin() y vive en App, que muestra las solicitudes en la barra.
// vista: "inicio" | "recinto" | "canchas" | "solicitudes" | "agenda".
export default function PaginaAdministrador({ vista, panel, solicitudes, usuario, perfil, navegacion, onCerrarSesion }) {
  const { datos } = panel;
  if (panel.error && !datos) return <EstadoCarga titulo="Tu recinto" carga={panel} onVolver={atras} />;

  // Hace la acción y, si salió bien, actualiza el panel.
  const yActualizar = async (accion) => {
    const error = await accion;
    if (!error) await panel.recargar();
    return error;
  };
  const responder = async (reserva, estado) => {
    const error = await responderSolicitud(reserva.id, estado);
    await panel.recargar(); // también si falló: la solicitud pudo cambiar
    return error;
  };
  const irAMiRecinto = () => ir("/mi-recinto");

  if (vista === "recinto") {
    if (!datos) return <EstadoCarga titulo="Mi recinto" carga={panel} onVolver={atras} />;
    return (
      <MiRecinto
        key={datos.recinto?.id ?? "nuevo"}
        recinto={datos.recinto}
        ciudadInicial={perfil?.city}
        onGuardar={(nuevo) => yActualizar(crearRecinto(usuario.id, nuevo))}
        onUbicar={(recinto, punto) => yActualizar(ubicarRecinto(recinto.id, punto))}
        onVolver={atras}
      />
    );
  }
  if (vista === "canchas") {
    return (
      <MisCanchas
        recinto={datos?.recinto}
        canchas={datos?.canchas ?? []}
        cargando={!datos}
        onGuardar={(cancha, id) => yActualizar(guardarCancha(datos.recinto.id, cancha, id))}
        onVolver={atras}
        onMiRecinto={irAMiRecinto}
      />
    );
  }
  if (vista === "solicitudes") {
    return (
      <Solicitudes
        solicitudes={solicitudes}
        cargando={!datos}
        onResponder={responder}
        onVolver={atras}
        onAgenda={navegacion.onAgenda}
      />
    );
  }
  if (vista === "agenda") {
    return (
      <Agenda
        canchas={datos?.canchas ?? []}
        reservas={datos?.reservas ?? []}
        cargando={!datos}
        diasAtras={DIAS_AGENDA}
        onVolver={atras}
        onAgregarCancha={navegacion.onCanchas}
      />
    );
  }
  return (
    <InicioAdmin
      perfil={perfil}
      panel={datos ?? null}
      solicitudes={solicitudes}
      campana={<Campana usuarioId={usuario.id} />}
      onResponder={responder}
      onMiRecinto={irAMiRecinto}
      navegacion={navegacion}
      onCerrarSesion={onCerrarSesion}
    />
  );
}
