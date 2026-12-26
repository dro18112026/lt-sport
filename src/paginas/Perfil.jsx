import MiPerfil from "../components/MiPerfil";
import { miAsistencia } from "../datos/partidos";
import { useCarga } from "../lib/carga";
import { volver } from "../lib/ruta";

export default function PaginaPerfil({ usuario, perfil, onGuardar, onCerrarSesion, onEliminar }) {
  const { datos: asistencia } = useCarga(`asistencia-${usuario.id}`, () => miAsistencia(usuario.id));
  return (
    <MiPerfil
      perfil={perfil}
      correo={usuario.email}
      asistencia={asistencia}
      onGuardar={onGuardar}
      onCerrarSesion={onCerrarSesion}
      onEliminar={onEliminar}
      onVolver={() => volver("/")}
    />
  );
}
