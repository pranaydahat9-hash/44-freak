import { createFileRoute } from "@tanstack/react-router";

import { apiError, apiHandlers, apiPost } from "@/lib/api-route";
import { RoadRoute, RoadRouteInput } from "@/lib/api-schemas/road-route";

export const Route = createFileRoute("/api/public/road-route")({
  server: {
    handlers: apiHandlers(
      // Each call is a billed Google lookup, so it stays behind sign-in (the helper rejects callers without one).
      apiPost({
        name: "computeRoadRoute",
        summary: "Road route and turn directions through the stops in order",
        input: RoadRouteInput,
        output: RoadRoute,
        handler: async ({ input }) => {
          const { computeRoadRoute, RoadRouteError } = await import("@/lib/google-routes.server");
          try {
            return await computeRoadRoute(input.stops);
          } catch (error) {
            if (error instanceof RoadRouteError) throw apiError(error.status, error.message);
            throw error;
          }
        },
      }),
    ),
  },
});
