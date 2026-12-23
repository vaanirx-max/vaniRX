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

## Project rules

- All AI calls go through `src/lib/vanirx.server.ts` (Lovable AI Gateway SDK), exposed by server functions in `src/lib/vanirx.functions.ts`; the browser never calls a model directly. Why: the key must stay on the server.
- When the owner's Gemini connector is linked, text and photo calls use it server-side through the connector gateway before other configured providers; speech stays on the AI gateway with device voice as fallback. Why: keep the owner's credential private and use their Gemini account.
- Input limits, the guide shape and the language list live in `src/lib/vanirx.ts` and are shared by browser and server. Why: one source of truth for validation.
- The server derives the language name from a validated language code, never from client text. Why: client text would go straight into the prompt.
- `src/components/VaniRxApp.tsx` keeps the Tailwind palette classes (teal/slate/rose…) from the user's original code instead of semantic tokens. Why: the user supplied this design and it must match.
- Photos are shrunk to JPEG in the browser (`src/lib/vanirx-image.ts`) before upload, and only a small thumbnail is stored. Why: request size and device storage limits.
- `src/generated/ai-gateway` is generated; rerun `bunx ai-gateway generate --model <slug>` after changing the model.
