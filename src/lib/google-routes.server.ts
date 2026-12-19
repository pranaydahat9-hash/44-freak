import type { z } from "zod/v4";

import type { RoadRoute } from "./api-schemas/road-route";

const GATEWAY_URL = "https://connector-gateway.lovable.dev/google_maps";
const FIELDS = [
  "routes.distanceMeters",
  "routes.duration",
  "routes.polyline.encodedPolyline",
  "routes.legs.distanceMeters",
  "routes.legs.duration",
  "routes.legs.steps.distanceMeters",
  "routes.legs.steps.navigationInstruction",
].join(",");

export class RoadRouteError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

type Point = { lat: number; lng: number };
type GoogleStep = {
  distanceMeters?: number;
  navigationInstruction?: { maneuver?: string; instructions?: string };
};
type GoogleLeg = { distanceMeters?: number; duration?: string; steps?: GoogleStep[] };
type GoogleRoute = {
  distanceMeters?: number;
  duration?: string;
  polyline?: { encodedPolyline?: string };
  legs?: GoogleLeg[];
};

/** "12.5s" to 12.5; anything else is malformed route data. */
export function parseDuration(value: unknown): number {
  const match = typeof value === "string" ? /^(\d+(?:\.\d+)?)s$/.exec(value) : null;
  if (!match) throw new RoadRouteError(502, "Google returned a route without a travel time");
  return Number(match[1]);
}

/** Turns Google's answer into the app's route. An omitted distance means zero (protobuf JSON default). */
export function toRoadRoute(body: unknown): z.input<typeof RoadRoute> {
  const route = (body as { routes?: GoogleRoute[] } | null)?.routes?.[0];
  if (!route) throw new RoadRouteError(404, "No road route was found between these stops");
  const polyline = route.polyline?.encodedPolyline;
  if (!polyline) throw new RoadRouteError(502, "Google returned a route without its path");
  return {
    distanceMeters: route.distanceMeters ?? 0,
    durationSeconds: parseDuration(route.duration),
    polyline,
    legs: (route.legs ?? []).map((leg) => ({
      distanceMeters: leg.distanceMeters ?? 0,
      durationSeconds: parseDuration(leg.duration),
      steps: (leg.steps ?? [])
        .filter((step) => step.navigationInstruction?.instructions)
        .map((step) => ({
          instruction: step.navigationInstruction?.instructions ?? "",
          maneuver: step.navigationInstruction?.maneuver ?? "",
          distanceMeters: step.distanceMeters ?? 0,
        })),
    })),
  };
}

const waypoint = (p: Point) => ({ location: { latLng: { latitude: p.lat, longitude: p.lng } } });

/** One Google Routes lookup through the stops in order. The caller must already be a signed-in user. */
export async function computeRoadRoute(stops: Point[]): Promise<z.input<typeof RoadRoute>> {
  const lovableKey = process.env["LOVABLE_API_KEY"];
  const mapsKey = process.env["GOOGLE_MAPS_API_KEY"];
  if (!lovableKey || !mapsKey) throw new Error("Missing Google Maps connector credentials");

  const response = await fetch(`${GATEWAY_URL}/routes/directions/v2:computeRoutes`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${lovableKey}`,
      "X-Connection-Api-Key": mapsKey,
      "Content-Type": "application/json",
      "X-Goog-FieldMask": FIELDS,
    },
    body: JSON.stringify({
      origin: waypoint(stops[0]!),
      destination: waypoint(stops[stops.length - 1]!),
      intermediates: stops.slice(1, -1).map(waypoint),
      travelMode: "DRIVE",
      languageCode: "en-IN",
      units: "METRIC",
    }),
  });

  if (response.status === 403) {
    const text = await response.text();
    console.error(`Google Routes denied [403]: ${text}`);
    const reason = /API_KEY_HTTP_REFERRER_BLOCKED|API_KEY_SERVICE_BLOCKED/.exec(text)?.[0];
    if (reason === "API_KEY_HTTP_REFERRER_BLOCKED")
      throw new RoadRouteError(
        502,
        "The Google Maps server key is limited to websites, so road routes are blocked",
      );
    if (reason === "API_KEY_SERVICE_BLOCKED")
      throw new RoadRouteError(502, "The Google Maps key does not allow the Routes service");
    throw new RoadRouteError(502, "Google Maps denied the road route request");
  }
  if (!response.ok) {
    const text = await response.text();
    console.error(`Google Routes failed [${response.status}]: ${text}`);
    throw new RoadRouteError(502, `Google Maps could not work out this route (${response.status})`);
  }
  return toRoadRoute(await response.json());
}
