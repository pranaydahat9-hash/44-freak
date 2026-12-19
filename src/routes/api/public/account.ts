import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiDelete, apiHandlers } from "@/lib/api-route";

export const Route = createFileRoute("/api/public/account")({
  server: {
    handlers: apiHandlers(
      // Removes only the signed-in caller's own account: the id comes from their verified session, never from input.
      apiDelete({
        name: "deleteAccount",
        summary: "Permanently delete the signed-in person's account",
        output: z.object({ deleted: z.boolean() }),
        handler: async ({ userId }) => {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { error } = await supabaseAdmin.auth.admin.deleteUser(userId);
          // Already gone (a second tap, another device) is the outcome the caller asked for.
          if (error && error.status !== 404) throw error;
          return { deleted: true };
        },
      }),
    ),
  },
});
