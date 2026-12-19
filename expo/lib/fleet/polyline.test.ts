import { expect, test } from "bun:test";

import { decodePolyline, roadDistance, roadDuration } from "./polyline";

test("decodes Google's documented example polyline", () => {
  expect(decodePolyline("_p~iF~ps|U_ulLnnqC_mqNvxq`@")).toEqual([
    { lat: 38.5, lng: -120.2 },
    { lat: 40.7, lng: -120.95 },
    { lat: 43.252, lng: -126.453 },
  ]);
});

test("an empty path has no points", () => {
  expect(decodePolyline("")).toEqual([]);
});

test("distances and times read the way a driver says them", () => {
  expect(roadDistance(873)).toBe("870 m");
  expect(roadDistance(3709)).toBe("3.7 km");
  expect(roadDuration(630)).toBe("11 min");
  expect(roadDuration(4320)).toBe("1 h 12 min");
});
