import { createFileRoute } from "@tanstack/react-router";

// No head() here: the home route inherits its meta from __root.tsx and ships no
// og:image, so serve-time hosting can inject the project's social preview.
export const Route = createFileRoute("/")({
  component: Index,
});

// Redirects to or embeds the phone app web preview for Lovable Editor.
function Index() {
  return (
    <div className="flex min-h-screen w-full flex-col bg-background">
      <iframe
        src="http://localhost:8082"
        className="h-full w-full flex-1 border-none"
        title="VoltFleet – EV Fleet Scheduling & Optimization"
      />
    </div>
  );
}
