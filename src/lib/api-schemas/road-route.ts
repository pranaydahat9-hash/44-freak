import { z } from "zod/v4";

/** Most stops one lookup may carry: the start, the end and Google's 10 in-between stops at the basic rate. */
export const MAX_ROUTE_STOPS = 12;

const Point = z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) });

export const RoadRouteInput = z.object({ stops: z.array(Point).min(2).max(MAX_ROUTE_STOPS) });

export const RoadRoute = z.object({
  distanceMeters: z.number(),
  durationSeconds: z.number(),
  /** Google's encoded polyline of the whole trip. */
  polyline: z.string(),
  /** One leg per stop after the first, in order. */
  legs: z.array(
    z.object({
      distanceMeters: z.number(),
      durationSeconds: z.number(),
      steps: z.array(
        z.object({ instruction: z.string(), maneuver: z.string(), distanceMeters: z.number() }),
      ),
    }),
  ),
});
