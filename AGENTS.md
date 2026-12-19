<!-- LOVABLE:BEGIN -->

> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.

<!-- LOVABLE:END -->

# VoltFleet Optimizer

- The app is an Expo phone app under `expo/`; the root TanStack Start web app (`src/`) exists only as its backend on Lovable Cloud and has no pages of its own. Why: Lovable builds phone apps with Expo, and Cloud needs a web app beside it; phone-facing server routes go under `src/routes/api/public/`.
- Fleet data lives on the device (AsyncStorage, via `expo/lib/fleet/store.tsx`). Why: the user chose "this phone only"; Cloud is enabled but holds no fleet data until the user asks to move it.
- The scheduling engine is a pure module, `expo/lib/fleet/optimizer.ts`, with tests beside it run by `bun test` from `expo/`. Why: its rules (charge floor, connector capacity, off-peak preference) must stay testable without the UI.
- The Map draws its own `react-native-svg` canvas on phones and swaps in Google's street map (Maps JavaScript, `GoogleMapView.web.tsx`) only on web, falling back to the canvas when Google rejects the page. Why: the managed Google browser key works only on web pages, not in a native map SDK.
- Road routes and turn lists come from Google Routes through the signed-in operation in `src/routes/api/public/road-route.ts`; never call Google from the phone or open that operation to signed-out callers. Why: every lookup is billed.
- Sign-in (Supabase Auth: Google through the Lovable broker, plus email) gates only server lookups; every on-device screen stays usable signed out. Why: fleet data is local and App Store review expects a guest path.
