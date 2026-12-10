import type { HeliportRecord } from "./facilities.js";

const PAIR_SPLIT = /\s*\/\s*/;

function parseDmsHalf(fragment: string): number | null {
  const f = fragment.trim().toUpperCase();
  const hemi = f[f.length - 1];
  if (!"NSEW".includes(hemi)) return null;
  const body = f.slice(0, -1).trim();
  const nums = body.match(/\d+(?:\.\d+)?/g);
  if (!nums || nums.length < 2) return null;
  const deg = parseInt(nums[0], 10);
  let minutes: number;
  let seconds: number;
  if (nums.length >= 3) {
    minutes = parseInt(nums[1], 10);
    seconds = parseFloat(nums[2]);
  } else {
    minutes = parseFloat(nums[1]);
    seconds = 0;
  }
  let dec = Math.abs(deg) + minutes / 60 + seconds / 3600;
  if (hemi === "S" || hemi === "W") dec *= -1;
  return Math.round(dec * 1e6) / 1e6;
}

export function parseRotaerCoordinates(text: string): [number, number] | null {
  if (!text?.trim()) return null;
  const parts = text.trim().split(PAIR_SPLIT);
  if (parts.length !== 2) return null;
  const lat = parseDmsHalf(parts[0]);
  const lon = parseDmsHalf(parts[1]);
  if (lat === null || lon === null) return null;
  return [lat, lon];
}

export function coordsForHeliport(hp: HeliportRecord): [number, number, string] | null {
  const latitude = hp.latitude;
  const longitude = hp.longitude;
  if (typeof latitude === "number" && typeof longitude === "number") {
    const lat = latitude;
    const lon = longitude;
    if (lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180) {
      return [lat, lon, `${hp.icao} — ${hp.nome}`];
    }
  }
  const r = (hp.rotaer as Record<string, unknown>) ?? {};
  const raw = (hp.coordenadas ?? r.coordenadas) as string | undefined;
  if (!raw) return null;
  const parsed = parseRotaerCoordinates(raw);
  if (!parsed) return null;
  return [parsed[0], parsed[1], `${hp.icao} — ${hp.nome}`];
}

export function osmLink(lat: number, lon: number, zoom = 16): string {
  return `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=${zoom}/${lat}/${lon}`;
}

export function buildMapPins(helipontos: HeliportRecord[]): Record<string, unknown>[] {
  const pins: Record<string, unknown>[] = [];
  for (const hp of helipontos) {
    const c = coordsForHeliport(hp);
    if (!c) continue;
    pins.push({ lat: c[0], lon: c[1], icao: hp.icao, label: c[2] });
  }
  return pins;
}