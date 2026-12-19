import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";

export const Route = createFileRoute("/api/public/map-config")({
  server: {
    handlers: apiHandlers(
      // The browser key is made to sit in a page and only works on this project's own web addresses.
      apiGet({
        name: "getMapConfig",
        summary: "What a web page needs to show a Google map",
        public: true,
        output: z.object({ browserKey: z.string().nullable(), trackingId: z.string().nullable() }),
        handler: () => ({
          browserKey:
            process.env["GOOGLE_MAPS_BROWSER_KEY"] ??
            process.env["VITE_LOVABLE_CONNECTOR_GOOGLE_MAPS_BROWSER_KEY"] ??
            null,
          trackingId:
            process.env["GOOGLE_MAPS_TRACKING_ID"] ??
            process.env["VITE_LOVABLE_CONNECTOR_GOOGLE_MAPS_TRACKING_ID"] ??
            null,
        }),
      }),
    ),
  },
});
