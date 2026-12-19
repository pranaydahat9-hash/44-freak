import type { RoadRoute } from "./roads";
import type { Place } from "./types";

const OSRM_BASE = "https://router.project-osrm.org/route/v1/driving";
const MAX_OSRM_STOPS = 14;

const osrmCache = new Map<string, RoadRoute>();
const osrmPending = new Map<string, Promise<RoadRoute>>();

type OsrmStep = {
  distance?: number;
  name?: string;
  maneuver?: { type?: string; modifier?: string };
};

type OsrmLeg = {
  distance?: number;
  duration?: number;
  steps?: OsrmStep[];
};

type OsrmResponse = {
  code?: string;
  routes?: {
    distance?: number;
    duration?: number;
    geometry?: string;
    legs?: OsrmLeg[];
  }[];
};

function formatStepInstruction(step: OsrmStep): string {
  const type = step.maneuver?.type ?? "continue";
  const mod = step.maneuver?.modifier ? ` ${step.maneuver.modifier}` : "";
  const road = step.name ? ` onto ${step.name}` : "";
  if (type === "depart") return `Head${mod}${road}`;
  if (type === "arrive") return `Arrive at destination${road}`;
  if (type === "turn") return `Turn${mod}${road}`;
  if (type === "roundabout" || type === "rotary") return `Take roundabout${mod}${road}`;
  if (type === "merge") return `Merge${mod}${road}`;
  if (type === "fork") return `Keep${mod}${road}`;
  return `Continue${mod}${road}`;
}

/** Fetches a free road route and turn-by-turn steps via OSRM when Google Routes is unavailable. */
export async function fetchOsrmRoadRoute(stops: Place[]): Promise<RoadRoute> {
  if (stops.length < 2) throw new Error("At least 2 stops required");
  if (stops.length > MAX_OSRM_STOPS) throw new Error("Too many stops for OSRM lookup");
  const key = stops.map((p) => `${p.lat},${p.lng}`).join("|");
  const cached = osrmCache.get(key);
  if (cached) return cached;

  let inflight = osrmPending.get(key);
  if (!inflight) {
    const coords = stops.map((p) => `${p.lng},${p.lat}`).join(";");
    const url = `${OSRM_BASE}/${coords}?overview=full&geometries=polyline&steps=true`;
    inflight = fetch(url)
      .then(async (res) => {
        if (!res.ok) throw new Error(`OSRM error ${res.status}`);
        const json = (await res.json()) as OsrmResponse;
        const route = json.routes?.[0];
        if (!route?.geometry) throw new Error("OSRM returned no route geometry");
        const mapped: RoadRoute = {
          distanceMeters: Math.round(route.distance ?? 0),
          durationSeconds: Math.round(route.duration ?? 0),
          polyline: route.geometry,
          legs: (route.legs ?? []).map((leg) => ({
            distanceMeters: Math.round(leg.distance ?? 0),
            durationSeconds: Math.round(leg.duration ?? 0),
            steps: (leg.steps ?? []).map((s) => ({
              instruction: formatStepInstruction(s),
              maneuver: s.maneuver?.type ?? "",
              distanceMeters: Math.round(s.distance ?? 0),
            })),
          })),
        };
        osrmCache.set(key, mapped);
        return mapped;
      })
      .finally(() => osrmPending.delete(key));
    osrmPending.set(key, inflight);
  }
  return inflight;
}
