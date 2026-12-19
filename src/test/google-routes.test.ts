import { describe, expect, it } from "vitest";

import { parseDuration, toRoadRoute } from "@/lib/google-routes.server";

describe("Google road route answers", () => {
  it("reads travel time in seconds without rounding", () => {
    expect(parseDuration("12.5s")).toBe(12.5);
  });

  it("treats a missing travel time as an error, never as zero", () => {
    expect(() => parseDuration(undefined)).toThrow();
  });

  it("keeps an omitted distance as zero and drops steps without an instruction", () => {
    const route = toRoadRoute({
      routes: [
        {
          duration: "630s",
          polyline: { encodedPolyline: "abc" },
          legs: [
            {
              duration: "630s",
              steps: [
                {
                  distanceMeters: 600,
                  navigationInstruction: { maneuver: "TURN_LEFT", instructions: "Turn left" },
                },
                { distanceMeters: 5 },
              ],
            },
          ],
        },
      ],
    });
    expect(route.distanceMeters).toBe(0);
    expect(route.legs[0]?.steps).toEqual([
      { instruction: "Turn left", maneuver: "TURN_LEFT", distanceMeters: 600 },
    ]);
  });

  it("reports no route when Google finds none", () => {
    expect(() => toRoadRoute({})).toThrow("No road route");
  });
});
