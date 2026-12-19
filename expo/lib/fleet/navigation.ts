import type { Place } from "./types";

/** Google Maps accepts at most this many in-between stops in one directions link. */
export const MAX_WAYPOINTS = 9;

/**
 * A link that opens Google Maps with turn-by-turn directions through the stops in order.
 * It starts from wherever the driver is, so the first place in `path` (the depot they leave from) is left out.
 */
export function googleMapsNavUrl(path: Place[]): { url: string; truncated: boolean } | null {
  const stops = path.slice(1);
  if (stops.length === 0) return null;
  const truncated = stops.length > MAX_WAYPOINTS + 1;
  const used = truncated ? stops.slice(0, MAX_WAYPOINTS + 1) : stops;
  const at = (p: Place) => `${p.lat},${p.lng}`;
  const params = [
    "api=1",
    `destination=${encodeURIComponent(at(used[used.length - 1]))}`,
    "travelmode=driving",
    "dir_action=navigate",
  ];
  const between = used.slice(0, -1);
  if (between.length > 0) params.push(`waypoints=${encodeURIComponent(between.map(at).join("|"))}`);
  return { url: `https://www.google.com/maps/dir/?${params.join("&")}`, truncated };
}
