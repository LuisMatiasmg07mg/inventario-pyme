export const SESSION_COOKIE = "inventario_sesion";
export const DEMO_PASSWORD = "demo1234";

/** Se ignoran espacios y saltos de línea al inicio y al final: es fácil que se cuelen al pegar la variable en Vercel. */
export const adminPassword = () => process.env.ADMIN_PASSWORD?.trim() || DEMO_PASSWORD;

/** Token de sesión: HMAC-SHA256 de un texto fijo con la contraseña como clave. Funciona en Node y Edge. */
export async function sessionToken(password = adminPassword()) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(password), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode("inventario-session-v1"));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Comparación en tiempo constante para no filtrar información por tiempos de respuesta. */
export function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function isValidSession(cookie: string | undefined) {
  return !!cookie && safeEqual(cookie, await sessionToken());
}
