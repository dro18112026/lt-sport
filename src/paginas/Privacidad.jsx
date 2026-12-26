import { EncabezadoPantalla } from "../components/piezas";
import { volver } from "../lib/ruta";

// Correo público para consultas sobre datos personales.
const CONTACTO = "chatmulty@gmail.com";

// Si cambia qué datos se guardan o quién los ve, hay que actualizar este texto y la fecha.
const ACTUALIZADA = "26 de diciembre de 2026";
const PUNTOS = [
  {
    titulo: "Qué datos guardamos",
    lista: [
      "Tu cuenta: correo, nombre, teléfono, comuna, si eres jugador o administras canchas, y tu nivel por deporte si lo indicas. La contraseña se guarda cifrada: nadie puede leerla.",
      "Tu actividad: partidos que organizas o juegas, reservas, pagos y asistencia que marca quien organiza, y avisos.",
      "Si activas las notificaciones: la dirección técnica que permite enviarlas a tu teléfono.",
      "Si administras un recinto: sus datos de contacto y ubicación, que son públicos dentro de la app.",
    ],
  },
  {
    titulo: "Para qué los usamos",
    texto: "Solo para que la app funcione: organizar partidos, reservar canchas y avisarte. No vendemos tus datos ni mostramos publicidad.",
  },
  {
    titulo: "Quién los ve",
    lista: [
      "Otros jugadores con cuenta ven tu nombre, comuna y nivel, y tu asistencia desde el tercer partido.",
      "Tu teléfono lo ve solo el recinto donde pides una reserva.",
      "Si pagaste tu parte lo ven solo tú y quien organiza.",
      "Tu correo no se muestra a nadie.",
    ],
  },
  {
    titulo: "Tu ubicación",
    texto: "Es opcional y la pide tu teléfono. Sirve para mostrarte lo que está cerca mientras usas la app, y no la guardamos en tu cuenta. Si marcas el punto de un partido, ese lugar sí queda publicado.",
  },
  {
    titulo: "Servicios que nos ayudan",
    texto: "Supabase guarda las cuentas y los datos, Vercel publica la app, CARTO dibuja el mapa y Google entrega la tipografía. Las notificaciones pasan por el servicio de tu navegador (Google, Apple, Mozilla o Microsoft). Pueden procesar datos fuera de Chile.",
  },
  {
    titulo: "Tus derechos",
    lista: [
      "Ver y corregir tus datos en “Mi perfil”.",
      "Eliminar tu cuenta en “Mi perfil”. Se borra en el momento; las copias de respaldo se eliminan después, en los plazos de Supabase.",
      "Los partidos ya jugados quedan para los demás a nombre de “Jugador eliminado”.",
    ],
  },
  {
    titulo: "Menores de edad",
    texto: "Si tienes menos de 14 años, tu madre, padre o quien te cuide debe autorizar que uses la app.",
  },
];

// Se puede ver con y sin sesión.
export default function PaginaPrivacidad() {
  return (
    <div className="min-h-screen bg-[#0b0a08] text-white font-display">
      <main className="mx-auto max-w-md px-5 pt-6 pb-12">
        <EncabezadoPantalla titulo="Privacidad" etiquetaVolver="Volver" onVolver={() => volver("/")} />
        <p className="mt-6 text-sm text-zinc-400">Actualizada el {ACTUALIZADA}</p>
        {PUNTOS.map(({ titulo, texto, lista }) => (
          <section key={titulo} className="mt-6 text-[15px] leading-relaxed text-zinc-300">
            <h2 className="mb-2 text-lg font-medium text-[#f6cf86]">{titulo}</h2>
            {texto && <p>{texto}</p>}
            {lista && <ul className="list-disc space-y-2 pl-5">{lista.map((l) => <li key={l}>{l}</li>)}</ul>}
          </section>
        ))}
        <section className="mt-6 text-[15px] leading-relaxed text-zinc-300">
          <h2 className="mb-2 text-lg font-medium text-[#f6cf86]">Contacto</h2>
          <p>
            Para pedir una copia de tus datos o hacer una consulta, escribe a{" "}
            <a href={`mailto:${CONTACTO}`} className="text-[#e8b65a] underline break-all">{CONTACTO}</a>.
          </p>
        </section>
      </main>
    </div>
  );
}
