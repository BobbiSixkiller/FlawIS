# Client conventions

- A detail route with a missing record renders the localized `not-found.tsx`. Use `requireRouteRecord` for required GraphQL records and validate ObjectId route parameters before querying. Keep valid empty collections on their pages and propagate query failures. Optional parallel slots can return `null`.

- Keep App Router pages and layouts as Server Components across all tenants. The route owns fetching, permission-dependent composition, headings, summaries, read-only cards and navigation. Extract named server components into the owning route’s `_components` when that improves readability.
- Put `"use client"` on the controls that need events, browser APIs or shared interactive state. Pass only the data each control uses. A client provider can accept server-rendered children or named slots. Keep a form, editor or live workspace together when its parts depend on the same browser state.
- The `flawis/server-route-composition` ESLint rule checks route entries and direct delegation to client screens. For a genuinely interactive whole view, put a reason on the specific return statement’s ESLint suppression. Review whether read-only content inside a mixed screen can move back to the server. See [client conventions](README.md#server-and-client-components).
- Preserve UK Sans, the purple accent, semantic theme tokens, and light/dark support. Use the existing Base UI shadcn primitives in `src/components/ui`.
- Keep `src/components` for shared controls and cross-feature components. Extract feature-specific components beside their route in `_components`. When several pages of a feature use one, place it in the nearest common owning route. A reusable primitive may have a single caller. Client lint checks JSX placement under `src/app`, including parallel routes. Update imports directly when moving files.
- Group shared form composition, builders, dialogs, answer/input controls and the rich-text editor in `src/components/form`. Keep shadcn primitives in `src/components/ui` and non-React form helpers in `src/lib/forms` or `src/lib/validation`.
- Put reusable application hooks in `src/hooks`, using kebab-case filenames and `useX` exports. Keep private context helpers with their owning component, shadcn context adapters with their primitives, and Zustand store factories in `src/stores`. Components use PascalCase exports and kebab-case filenames. Import modules directly; use `cn` from `@/lib/utils`.
- Keep shared form builders, dialogs and answer controls independent of feature mutations. Hosts own saving, error translation and domain annotations. The shared `FormBuilder` edits the parent React Hook Form's `formFields`; persisted field IDs and option values are separate from React field-array keys.
- Inspect users/conferences pages for established navigation and search patterns. Dashboard search belongs in the `@headerActions` parallel route; ensure fallback routes clear stale actions on navigation.
- Reviewers, forms, and submission reviews currently use search only. Do not add filters to those pages without a task requiring them.
- Use `GenericCombobox` with `multiple` for multi-selection and the shared multiple-file uploader for attachment inputs. Preserve configured file-count limits across previews and live forms.
- Management tasks use focused dialogs; submission details and reviewer/author questionnaires use dedicated pages.
- Management forms use React Hook Form and Zod with validation inside the active dialog, retained values on failure, guarded dirty dismissal, and focus restoration.
- Keep action state scoped to its submission/assignment. Preserve queue navigation context through URL state.
- Localize new user-facing copy in Slovak and English using the neighbouring translation approach.
- Treat client-side checks as UX only; authorization and workflow prerequisites belong in core.
- Edit GraphQL documents and regenerate contracts; do not hand-edit `src/lib/graphql/generated`.
- Read the relevant React/shadcn rules, not their entire reference collections, for each task.

## Validation

- `node scripts/verify.mjs client` from the repository root runs lint, typecheck, and unit/interaction tests. Use existing test-runner options for a focused test while iterating.
- Add `--build` for a production build, or use the documented Docker build workflow.
- Browser tests under `e2e/` target staging by default. Read `docs/development.md` before running them; credentials, auth state, traces, and reports stay untracked.
- Cover keyboard focus, mobile scrolling, and both languages for interaction changes. Assert user-visible behaviour rather than implementation details.
- Avoid backend rebuilds for isolated cosmetic changes unless evidence warrants them.
