import { expect, test } from "bun:test";

import { googleMapsNavUrl, MAX_WAYPOINTS } from "./navigation";

const p = (i: number) => ({ id: `p${i}`, name: `P${i}`, lat: 21 + i / 100, lng: 79 + i / 100 });

test("navigation visits the stops in order and ends at the last place", () => {
  const nav = googleMapsNavUrl([p(0), p(1), p(2), p(0)]);
  const q = new URL(nav!.url).searchParams;
  expect(q.get("waypoints")).toBe("21.01,79.01|21.02,79.02");
  expect(q.get("destination")).toBe("21,79");
  expect(q.get("origin")).toBeNull();
  expect(nav!.truncated).toBe(false);
});

test("a route longer than Google Maps accepts is cut and flagged", () => {
  const nav = googleMapsNavUrl(Array.from({ length: 14 }, (_, i) => p(i)));
  expect(new URL(nav!.url).searchParams.get("waypoints")!.split("|")).toHaveLength(MAX_WAYPOINTS);
  expect(nav!.truncated).toBe(true);
});

test("a route with nowhere to go has no link", () => {
  expect(googleMapsNavUrl([p(0)])).toBeNull();
});
