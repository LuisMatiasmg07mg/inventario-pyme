import { BUSINESS } from "./business";

const clpFmt = new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 });
const numFmt = new Intl.NumberFormat("es-CL");

export const clp = (n: number) => clpFmt.format(n);
export const num = (n: number) => numFmt.format(n);

export const dateTime = (iso: string) =>
  new Intl.DateTimeFormat("es-CL", { timeZone: BUSINESS.timeZone, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

/** "2026-03-04" → "4 mar". */
export const shortDay = (ymd: string) =>
  new Intl.DateTimeFormat("es-CL", { timeZone: "UTC", day: "numeric", month: "short" }).format(new Date(`${ymd}T12:00:00Z`));

export const longDay = (ymd: string) =>
  new Intl.DateTimeFormat("es-CL", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" }).format(new Date(`${ymd}T12:00:00Z`));

/** Fecha local (YYYY-MM-DD) de un instante, en la zona horaria del negocio. */
export const localDate = (date: Date, timeZone = BUSINESS.timeZone) =>
  new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);

export const addDays = (ymd: string, days: number) => {
  const d = new Date(`${ymd}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

export const pct = (n: number) => `${n > 0 ? "+" : ""}${n.toLocaleString("es-CL", { maximumFractionDigits: 1 })} %`;

const UNIT_PLURAL: Record<string, string> = { unidad: "unidades", "galón": "galones", par: "pares", kg: "kg" };

/** "1 unidad", "4 unidades", "3 cajas". */
export const unitLabel = (n: number, unit: string) =>
  Math.abs(n) === 1 ? unit : UNIT_PLURAL[unit] ?? (/[aeiou]$/i.test(unit) ? `${unit}s` : unit);

/** "1 producto", "3 productos". */
export const plural = (n: number, one: string, many = `${one}s`) => `${num(n)} ${n === 1 ? one : many}`;
