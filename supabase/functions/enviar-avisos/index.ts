// Servicio que envía los avisos de LT Sport como notificaciones al teléfono.
// Lo llama la base al crear un aviso (migración 007). No recibe ni devuelve datos de
// nadie: solo envía lo que esté pendiente, por eso se publica sin verificar JWT.
//   GET  -> clave pública que necesita el navegador para activar las notificaciones
//   POST -> envía lo pendiente
// Todo está en un archivo y sin dependencias, para poder pegarlo en el panel de Supabase.

type Envio = {
  endpoint: string;
  p256dh: string;
  auth: string;
  tipo: string;
  texto: string;
  ruta: string;
  vence_at: string | null;
};
type Clave = { publica: string; privada: JsonWebKey };

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};
const CONTACTO = "https://lt-sport.vercel.app"; // lo exigen los servicios de notificaciones
const TITULOS: Record<string, string> = {
  cambio: "Cambió tu partido",
  cancelado: "Partido cancelado",
  cupo: "Entraste al partido",
  falta: "Falta un jugador",
  recordatorio: "Hoy juegas",
  repetir: "Te invitan a jugar",
  reserva_si: "Reserva aprobada",
  reserva_no: "Reserva no aprobada",
  salio: "Un jugador salió",
  solicitud: "Nueva solicitud",
  reserva_cancelada: "Reserva cancelada",
};

const texto = new TextEncoder();
const aBase64 = (datos: ArrayBuffer | Uint8Array) =>
  btoa(String.fromCharCode(...new Uint8Array(datos))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const deBase64 = (s: string) =>
  Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const unir = (...partes: Uint8Array[]) => {
  const todo = new Uint8Array(partes.reduce((n, p) => n + p.length, 0));
  let i = 0;
  for (const p of partes) {
    todo.set(p, i);
    i += p.length;
  }
  return todo;
};

// ---------- Base de datos ----------
const claveServicio = () => {
  const nuevas = Deno.env.get("SUPABASE_SECRET_KEYS");
  return (nuevas && JSON.parse(nuevas).default) || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
};

const base = async (ruta: string, opciones: RequestInit = {}) => {
  const clave = claveServicio();
  const r = await fetch(`${Deno.env.get("SUPABASE_URL")}/rest/v1/${ruta}`, {
    ...opciones,
    headers: {
      apikey: clave,
      // Las claves antiguas son un JWT y van también aquí; las nuevas, solo en "apikey".
      ...(clave.startsWith("eyJ") ? { Authorization: `Bearer ${clave}` } : {}),
      "Content-Type": "application/json",
      ...opciones.headers,
    },
  });
  if (!r.ok) throw new Error(`Base ${r.status}: ${await r.text()}`);
  const cuerpo = await r.text();
  return cuerpo ? JSON.parse(cuerpo) : null;
};

// Clave con que se firman las notificaciones: se crea una sola vez y queda en la base.
export const obtenerClave = async (): Promise<Clave> => {
  const leer = async () => (await base("clave_notificaciones?select=publica,privada"))[0];
  const existente = await leer();
  if (existente) return existente;

  const par = (await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign"])) as CryptoKeyPair;
  await base("clave_notificaciones?on_conflict=id", {
    method: "POST",
    headers: { Prefer: "resolution=ignore-duplicates" }, // si otra llamada la creó primero, vale esa
    body: JSON.stringify({
      publica: aBase64(await crypto.subtle.exportKey("raw", par.publicKey)),
      privada: await crypto.subtle.exportKey("jwk", par.privateKey),
    }),
  });
  return leer();
};

// ---------- Web Push ----------
// Firma VAPID (RFC 8292).
export const firmar = async (endpoint: string, clave: Clave) => {
  const llave = await crypto.subtle.importKey("jwk", clave.privada, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const parte = (o: unknown) => aBase64(texto.encode(JSON.stringify(o)));
  const datos = `${parte({ typ: "JWT", alg: "ES256" })}.${parte({
    aud: new URL(endpoint).origin,
    exp: Math.floor(Date.now() / 1000) + 12 * 3600,
    sub: CONTACTO,
  })}`;
  const firma = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, llave, texto.encode(datos));
  return `vapid t=${datos}.${aBase64(firma)}, k=${clave.publica}`;
};

// Cifrado para que solo ese navegador pueda leer el mensaje (RFC 8291, aes128gcm).
export const cifrar = async (mensaje: string, p256dh: string, auth: string) => {
  const suya = deBase64(p256dh);
  const curva = { name: "ECDH", namedCurve: "P-256" };
  const par = (await crypto.subtle.generateKey(curva, true, ["deriveBits"])) as CryptoKeyPair;
  const mia = new Uint8Array(await crypto.subtle.exportKey("raw", par.publicKey));
  const compartido = new Uint8Array(
    await crypto.subtle.deriveBits(
      { name: "ECDH", public: await crypto.subtle.importKey("raw", suya, curva, false, []) },
      par.privateKey,
      256,
    ),
  );
  const derivar = async (origen: Uint8Array, salt: Uint8Array, info: Uint8Array, largo: number) => {
    const llave = await crypto.subtle.importKey("raw", origen, "HKDF", false, ["deriveBits"]);
    return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, llave, largo * 8));
  };
  const secreto = await derivar(compartido, deBase64(auth), unir(texto.encode("WebPush: info\0"), suya, mia), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const llave = await derivar(secreto, salt, texto.encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await derivar(secreto, salt, texto.encode("Content-Encoding: nonce\0"), 12);
  const aes = await crypto.subtle.importKey("raw", llave, "AES-GCM", false, ["encrypt"]);
  const cifrado = new Uint8Array(
    await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, aes, unir(texto.encode(mensaje), new Uint8Array([2]))),
  );
  // Encabezado: salt, tamaño de registro (4096), largo de la clave y la clave.
  return unir(salt, new Uint8Array([0, 0, 16, 0, mia.length]), mia, cifrado);
};

const enviar = async (e: Envio, clave: Clave) => {
  const segundos = e.vence_at ? Math.floor((Date.parse(e.vence_at) - Date.now()) / 1000) : 86400;
  const r = await fetch(e.endpoint, {
    method: "POST",
    headers: {
      Authorization: await firmar(e.endpoint, clave),
      "Content-Encoding": "aes128gcm",
      "Content-Type": "application/octet-stream",
      TTL: String(Math.min(86400, Math.max(60, segundos))), // después de eso ya no sirve entregarla
      Urgency: "high",
    },
    body: await cifrar(
      JSON.stringify({ titulo: TITULOS[e.tipo] ?? "LT Sport", texto: e.texto, ruta: e.ruta }),
      e.p256dh,
      e.auth,
    ),
    signal: AbortSignal.timeout(10000),
  });
  await r.body?.cancel();
  // Ese navegador ya no existe o quitó el permiso.
  if (r.status === 404 || r.status === 410) {
    await base(`dispositivos?endpoint=eq.${encodeURIComponent(e.endpoint)}`, { method: "DELETE" });
  } else if (!r.ok) console.error(`Envío rechazado: ${r.status} de ${new URL(e.endpoint).host}`);
};

export const atender = async (pedido: Request) => {
  if (pedido.method === "OPTIONS") return new Response(null, { headers: CORS });
  try {
    const clave = await obtenerClave();
    if (pedido.method === "GET") return Response.json({ clave: clave.publica }, { headers: CORS });
    if (pedido.method !== "POST") return new Response(null, { status: 405, headers: CORS });

    const pendientes: Envio[] = await base("rpc/tomar_avisos_por_enviar", { method: "POST", body: "{}" });
    // De a 20, y si uno falla los demás siguen.
    for (let i = 0; i < pendientes.length; i += 20) {
      const resultados = await Promise.allSettled(pendientes.slice(i, i + 20).map((e) => enviar(e, clave)));
      for (const r of resultados) if (r.status === "rejected") console.error("Envío fallido:", String(r.reason));
    }
    return Response.json({ ok: true }, { headers: CORS });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "No disponible" }, { status: 500, headers: CORS });
  }
};

Deno.serve(atender);
