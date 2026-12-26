// Reemplazo de Supabase para probar las pantallas sin conexión. Cada tabla o función
// responde con lo que diga "respuestas", y todo lo pedido queda en "pedidos".
export const respuestas = {}; // "matches", "match_participants.insert", "rpc.cancelar_partido"…
export const pedidos = [];

const consulta = (tabla) => {
  const pedido = { clave: tabla, tabla, accion: "select", filtros: {} };
  pedidos.push(pedido);
  const responder = async () => {
    const r = respuestas[pedido.clave] ?? { data: [] };
    const { data = null, error = null } = typeof r === "function" ? await r(pedido) : r;
    return { data: pedido.unica && Array.isArray(data) ? (data[0] ?? null) : data, error };
  };
  const cadena = new Proxy(
    {},
    {
      get: (_, metodo) => {
        if (metodo === "then") return (bien, mal) => responder().then(bien, mal);
        return (...datos) => {
          if (["insert", "update", "delete"].includes(metodo)) {
            Object.assign(pedido, { accion: metodo, clave: `${tabla}.${metodo}`, datos: datos[0] });
          }
          if (["single", "maybeSingle"].includes(metodo)) pedido.unica = true;
          if (["eq", "is", "or", "in"].includes(metodo)) pedido.filtros[metodo === "or" ? "or" : datos[0]] = datos.at(-1);
          return cadena;
        };
      },
    }
  );
  return cadena;
};

export const URL_SERVICIOS = "https://servicios.test";
export const CLAVE = "clave-de-prueba";
export const USUARIO = { id: "yo", email: "yo@prueba.cl" };

export const supabase = {
  from: consulta,
  rpc: async (nombre, datos) => {
    pedidos.push({ clave: `rpc.${nombre}`, datos });
    const { data = null, error = null } = respuestas[`rpc.${nombre}`] ?? {};
    return { data, error };
  },
  auth: { getUser: async () => ({ data: { user: USUARIO } }), signOut: async () => ({}), signInWithPassword: async ({ password }) => ({
    data: { user: USUARIO },
    error: password === CLAVE ? null : { code: "invalid_credentials" },
  }) },
};
