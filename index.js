// Puente TikTok → Copa LATAM.
import { createServer } from "node:http";
import { TikTokLiveConnection, WebcastEvent, ControlEvent } from "tiktok-live-connector";

const puerto = Number(process.env.PORT ?? 8080);
const usuario = (process.env.TIKTOK_USUARIO ?? "").replace(/^@/, "").trim();
const url = (process.env.CARRERA_URL ?? "").trim();
const clave = (process.env.VOTOS_CLAVE ?? "").trim();
const mantener = (process.env.MANTENER_VIVO ?? "").trim();
const prueba = process.env.PRUEBA === "1";

if (!url || !clave || (!usuario && !prueba)) {
  console.error("Faltan variables: TIKTOK_USUARIO, CARRERA_URL y VOTOS_CLAVE.");
  process.exit(1);
}

createServer((_req, res) => {
  res.writeHead(200, { "content-type": "text/plain" });
  res.end("ok");
}).listen(puerto, () => console.log("Servicio escuchando en el puerto " + puerto));

if (mantener) setInterval(() => { fetch(mantener).catch(() => {}); }, 240000);

let pendientes = [];

async function enviar() {
  if (pendientes.length === 0) return;
  const comentarios = pendientes.splice(0, 200);
  try {
    const respuesta = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: "Bearer " + clave },
      body: JSON.stringify({ comentarios }),
    });
    const texto = await respuesta.text();
    if (!respuesta.ok) console.error("La carrera rechazó los votos:", respuesta.status, texto);
    else console.log("Enviados:", texto);
  } catch (error) {
    console.error("No se pudo llegar a la carrera:", error.message);
  }
}

if (prueba) { pendientes.push("Nicaragua"); await enviar(); process.exit(0); }

setInterval(enviar, 500);

async function conectar() {
  const directo = new TikTokLiveConnection(usuario);
  directo.on(WebcastEvent.CHAT, (dato) => {
    const comentario = String(dato.comment ?? "").slice(0, 300);
    if (comentario && pendientes.length < 2000) pendientes.push(comentario);
  });
  const reintentar = (motivo) => {
    console.log(motivo + " Reintento en 30 segundos.");
    setTimeout(conectar, 30000);
  };
  directo.on(ControlEvent.DISCONNECTED, () => reintentar("Se cortó la conexión con el directo."));
  directo.on(WebcastEvent.STREAM_END, () => console.log("El directo terminó."));
  try {
    await directo.connect();
    console.log("Conectado al directo de @" + usuario);
  } catch (error) {
    reintentar("No se pudo conectar (¿@" + usuario + " está en vivo?): " + error.message);
  }
}

conectar();

