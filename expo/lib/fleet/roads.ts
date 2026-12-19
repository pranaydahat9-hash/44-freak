import { useCallback, useEffect, useState } from "react";

import { ApiError, computeRoadRoute, type ComputeRoadRouteOutput } from "@/lib/api.gen";
import { BackendUnavailableError, isBackendAvailable } from "@/lib/lovable-api";
import { signOut } from "@/lib/supabase-auth";

import { fetchOsrmRoadRoute } from "./osrm";
import type { Place } from "./types";

export type RoadRoute = ComputeRoadRouteOutput;

/** Most stops the server accepts in one lookup. */
const MAX_STOPS = 12;

export type RoadState =
  | { status: "idle" | "loading" | "too-long" | "unavailable" | "signed-out" }
  | { status: "ready"; route: RoadRoute; source: "google" | "osrm" }
  | { status: "error"; retry: () => void };

// Each lookup is billed, so one trip is asked for once while the app stays open.
const cache = new Map<string, { route: RoadRoute; source: "google" | "osrm" }>();
// A lookup still on its way is shared, so picking the same vehicle again does not ask twice.
const pending = new Map<string, Promise<{ route: RoadRoute; source: "google" | "osrm" }>>();

/**
 * The road route through `path` in order.
 * Uses signed-in Google Routes when available, and falls back to free OSRM road routing otherwise.
 */
export function useRoadRoute(path: Place[] | null, signedIn: boolean): RoadState {
  const key = path ? path.map((p) => `${p.lat},${p.lng}`).join("|") : "";
  const [state, setState] = useState<RoadState>({ status: "idle" });
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  useEffect(() => {
    if (!key || !path) return setState({ status: "idle" });
    const stops = key.split("|").map((pair) => {
      const [lat, lng] = pair.split(",").map(Number);
      return { lat: lat ?? 0, lng: lng ?? 0 };
    });
    if (stops.length > MAX_STOPS) return setState({ status: "too-long" });

    const modeKey = `${signedIn && isBackendAvailable() ? "g" : "o"}:${key}`;
    const cached = cache.get(modeKey);
    if (cached) return setState({ status: "ready", route: cached.route, source: cached.source });

    let stale = false;
    setState({ status: "loading" });
    let lookup = pending.get(modeKey);
    if (!lookup) {
      const runLookup = async (): Promise<{ route: RoadRoute; source: "google" | "osrm" }> => {
        if (signedIn && isBackendAvailable()) {
          try {
            const route = await computeRoadRoute({ stops });
            return { route, source: "google" };
          } catch (error) {
            if (error instanceof ApiError && error.status === 401) {
              void signOut();
            } else if (!(error instanceof BackendUnavailableError)) {
              // Fall back to free OSRM if Google Routes fails on a local preview.
            }
          }
        }
        const osrmRoute = await fetchOsrmRoadRoute(path);
        return { route: osrmRoute, source: "osrm" };
      };
      lookup = runLookup()
        .then((res) => {
          cache.set(modeKey, res);
          return res;
        })
        .finally(() => pending.delete(modeKey));
      pending.set(modeKey, lookup);
    }

    lookup
      .then((res) => {
        if (!stale) setState({ status: "ready", route: res.route, source: res.source });
      })
      .catch(() => {
        if (!stale) setState({ status: "error", retry });
      });

    return () => {
      stale = true;
    };
  }, [key, path, signedIn, attempt, retry]);

  return state;
}
