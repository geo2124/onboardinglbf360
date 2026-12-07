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
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Workshop materials
- Use nullable `recipient_ids` for links, files, and forms: null means broadcast; nonempty arrays mean selected recipients. Validate session membership before writes and filter attendee reads before signing URLs to avoid exposing other attendees' materials.
- Check form publication, session membership, and recipient authorization for both responses and upload URL creation, so hidden forms cannot be accessed directly.
- Use `is_downloadable` to control file download affordances; generate attachment signed URLs only for authorized downloadable files. View-only controls are not DRM.
- Share recipient UI and authorization helpers across material types to keep single, multiple, and broadcast delivery consistent.

- Centralize workshop pass state in `workshop-access.server.ts`; attendee reads, attendance confirmation, form submissions, upload preparation, and shared-file serving must reject completed or revoked access. Completion takes priority over attendee revocation.
- Stream attendee shared files through the app's access-checked file endpoint instead of exposing storage URLs, so later revocations block new requests. Do not cache private file responses; preserve Range headers for video playback.
- Termination updates session status or attendee access state without deleting attendance history; confirmation dialogs prevent accidental termination.
- Form responses lock after every submission; `reopened_at` grants one update. Use conditional writes in `form-submission.server.ts` to prevent duplicate/racing submissions, check uploads against the same lock, and authorize individual reopening against the owning active session and attendee access. Key attendee editors by submission/reopening timestamps to restore persisted answers without overwriting drafts during polling.
- Store club audience divisions independently in `men_divisions` and `women_divisions`; empty arrays mean that gender is unselected. Require at least one division for new club sessions, clear club fields for employees, and share audience formatting and attendance totals across the dashboard, session view, and PDF to keep them consistent.
- Store hybrid attendee membership in `session_attendees.attendee_group`, independently of session audience. Recipient group buttons resolve current members to validated `recipient_ids` so delivery retains existing recipient authorization; group filtering uses attendee membership and recipient overlap, includes broadcasts for both groups, and scopes PDF totals to the selected group.
