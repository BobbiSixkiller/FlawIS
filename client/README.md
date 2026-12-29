# FlawIS client

Next.js App Router frontend for the staff dashboard and conference, course, and internship participant portals. It uses React, TypeScript, Tailwind CSS, Base UI shadcn components, and Slovak/English localization.

## Development and checks

Use the Node version in [the root .nvmrc](../.nvmrc) (`nvm use` also works in this directory). Follow the [root README](../README.md) and [development guide](../docs/development.md) to start the Docker stack and configure its root `.env`.

For host-side tooling, run `npm ci` in this directory. From the repository root:

```sh
node scripts/verify.mjs client
node scripts/verify.mjs client --build
```

The first runs lint, typecheck, and unit/interaction tests. `--build` additionally builds the production Docker target and checks its Node runtime. Direct commands from `client/` are:

| Command                       | Purpose                                                                        |
| ----------------------------- | ------------------------------------------------------------------------------ |
| `npm run dev`                 | Next.js development server; needs the application environment and dependencies |
| `npm run lint`                | ESLint with no warnings allowed                                                |
| `npm run typecheck`           | Generate route types, then run the configured TypeScript compiler              |
| `npm test`                    | Node test runner through `tsx`, including React interaction tests              |
| `npm run build` / `npm start` | Build / serve the production Next.js application                               |
| `npm run codegen`             | Generate client contracts from `../core/schema.graphql` and GraphQL documents  |

Compose injects the root environment; running Next.js on the host needs its own environment and reachable service endpoints. Container DNS names such as `core` and `minio` are Docker-network addresses. `API_URI` selects core GraphQL; its Docker default is `http://core:5000/graphql`.

Avoid running a production build against the development server's live `.next` directory. Use the verification wrapper's Docker build or the [isolated output mount](../docs/conference-reviews.md#validation).

## Routes and contracts

- `src/app/[lng]/flawis/` contains staff routes. `@headerActions` supplies route-specific search controls in the dashboard header. `src/proxy.ts` composes localization, authentication, and hostname-based routing for staff and participant portals.
- Conference templates have a dedicated `/conferences/[slug]/templates` tab for administrators and conference-wide coordinators. Authors download the manuscript template from the conference workspace and submission forms. Paper edits and correction requests offer the pinned version. Reviewers complete their questionnaire online. Staff manage formal checks, correction points, proofs and editorial handoff in submission review details. See [template behavior](../docs/conference-reviews.md#conference-templates).
- Conference review details use dedicated pages; reviewer management, settings, and form editing use dialogs. Reviewers/forms/review queues expose header search without additional filter controls. See [conference reviews](../docs/conference-reviews.md).
- `src/app/api/conference-review/` proxies protected review operations to core. Other API routes forward Reach webhooks and render invoice PDFs for the mail worker.
- GraphQL documents live in `src/lib/graphql/`; generated contracts live in `src/lib/graphql/generated/`. Regenerate from core rather than editing generated files. The [shared regeneration sequence](../docs/development.md#routine-verification) updates both schema files and client types.

## Server and Client Components

A detail URL whose record is missing renders the localized 404 view through `notFound()`. Required GraphQL record lookups distinguish a missing root record from a failed query. A valid catalogue or queue with zero rows keeps its own empty state, and an unused modal or header slot may return `null`. Lint flags a direct `return null` from a primary page.

Next.js sends HTTP 404 when the lookup finishes before streaming begins. If the loading UI has already started streaming, the response keeps HTTP 200 and includes the not-found view and a `noindex` directive. See the [Next.js not-found reference](https://nextjs.org/docs/app/api-reference/file-conventions/not-found).

Compose each route in its server `page.tsx` or `layout.tsx`. Fetch data there and render the read-only parts, including titles, descriptions, card summaries and access-dependent actions. Both Server and Client Components can live in a route’s `_components`. Dialog triggers, editors, uploads and controls that coordinate selection own their browser state there. See the [Next.js guide to Server and Client Components](https://nextjs.org/docs/app/getting-started/server-and-client-components).

For example, Review Settings renders the guidance count and the coordinator list on the server. Each edit button receives the values its dialog edits. In the form library, the server renders the cards inside a client provider so buttons on different cards can share one open dialog.

`npm run lint` checks page and layout entries, templates, loading states, defaults and not-found views. It flags client directives and direct hand-offs to client screens, including a single client screen inside an otherwise empty HTML wrapper. A page that consists entirely of a live form or workspace can use a local ESLint suppression explaining the shared state. Parallel slots may render a single control, such as a header search. Next.js error boundaries keep their framework-required client directive. Code review covers the placement of boundaries inside mixed components. The same lint command runs during the production image build.

## UI conventions

- Keep `src/components` for shared primitives, editors, inputs, dialogs, navigation helpers and cross-feature controls. Put extracted feature components in their owning route’s `_components`. Use the nearest common route for components reused by several pages. Client lint flags JSX in ordinary route modules outside `_components` and recognizes framework entry files, including generated metadata images. A generic primitive may have only one current caller. Update consumers directly when moving files.
- Shared form composition, the builder, dialogs, answer/input controls and rich-text editor live in `src/components/form`. Import the concrete module, such as `@/components/form/form-builder`. Non-React field helpers live in `src/lib/forms`; schemas and validation helpers live in `src/lib/validation`.
- Reusable application hooks live in `src/hooks`, with kebab-case filenames and `useX` exports, including translation, editor, file, theme, breadcrumb and unsaved-draft hooks. Private context helpers stay with their owner; shadcn context adapters stay with the primitives and Zustand store factories stay in `src/stores`. Use the single `cn` implementation from `@/lib/utils` and neutral bilingual copy helper from `@/lib/i18n/text`.
- Forms and reviewers own their library/directory dialogs. Conference review, review-settings, templates and activity routes own their respective screens; public reviewer and author routes own their portals, with revision UI shared under public `conferences/_components`. Staff shell composition lives under `flawis/_components`. Existing route URLs and `@headerActions` searches remain the navigation contract.
- `FormBuilder` edits a parent React Hook Form's `formFields` using the shared localized schema. The course wizard and route-local form publishing dialog own persistence and host validation. Generic dialogs and answer controls accept callbacks/annotations; review error translation and author-visibility labels belong in feature callers. See [shared form behavior](../docs/conference-reviews.md#shared-forms).
- Shared primitives live in `src/components/ui`; [components.json](components.json) configures shadcn's `base-nova` style with Base UI. Use the existing primitives and Base UI `render` composition.
- The shared auth layout keeps the faculty photo beside the form from 768 px upward, and uses a 160–200 px photo header with the full logo on smaller screens. One registered `auth-scroll` container includes the header and form; registration keeps its error-recovery scrolling, and the desktop photo stays sticky during long forms. Theme/language controls retain their own space, and forms use the solid theme background.
- Theme and language use the shared `ExpandablePicker`. It opens inline on hover, focus, or tap and accepts labelled option content with a selection callback. Arrow keys select an option, Escape closes the picker, and a touch selection closes it after activation.
- Preserve UK Sans, the university purple accent, semantic theme tokens, dark mode, labelled controls, and keyboard focus behaviour. Theme tokens live in `src/app/globals.css`; shared state variants live in `src/app/shadcn.css`.
- Shared `.prose` colours use the semantic theme tokens for both rendered rich text and the editor. Use `prose` without `dark:prose-invert` so descriptions, headings, links, lists, tables, and code follow the active theme.
- Use kebab-case filenames and PascalCase React exports. Put dashboard searches in `@headerActions`, following users/conferences. Use `GenericCombobox` with `multiple` for multi-selection and the shared multiple-file uploader for attachment inputs.
- Set `layout="wizard"` on a `Modal` hosting a wizard. Its surface fills the viewport on mobile and desktop, with internal padding and a bounded reading width. Single-task dialogs and confirmations use an inset, rounded surface. A wide single-task editor can fill small screens and use an inset dialog on desktop.
- Dialogs keep the title and footer visible within the viewport. Put instructions, fields, errors and other long content in `DialogBody`. Place Cancel and Submit in `DialogFooter` inside the native form. Forms shared with standalone pages use `ModalBody` and `ModalFooter` so the page keeps its normal scrolling. Required account workflows omit Cancel.
- Management forms use React Hook Form/Zod, field errors inside dialogs, guarded dirty dismissal, retained input after failure, and focus restoration. Keep action state scoped to the submission/assignment.
- Localize new copy in Slovak and English. Client checks support the interface; core enforces authorization and workflow prerequisites.
- `useTranslation(lng, namespaces)` binds translations and namespace loading to the route locale during server rendering and initial hydration. Keep server language selection out of the shared i18next instance; browser language and document attributes synchronize after mount. Server components use the request-local `translate()` helper.

The package manifest and lockfile are the dependency source of truth. `@typescript/native` supplies the TypeScript 7 compiler for typechecking; the `typescript` alias supplies the TypeScript 6 JavaScript API used by dependent tools. Codegen uses explicit scalar mappings and native enums in [codegen.yml](codegen.yml). Review dependency changes with the relevant checks rather than forcing automatic major-version audit fixes.

## Browser checks

Playwright targets the university staging dashboard. Public checks cover login, registration and password recovery localization, conflicting saved-language preferences, concurrent SK/EN requests, and language switching with invalid login validation. They reject browser console errors and hydration failures and cover desktop/light and mobile/dark appearance. Authenticated reviewer/form/conference navigation checks require a locally saved login; conference checks also need `E2E_CONFERENCE_SLUG`.

Use the [staging browser instructions](../docs/development.md#staging-browser-checks) for browser installation, `npm run test:browser:login`, and `npm run test:browser`. Authentication files, traces, screenshots, and reports stay untracked. The maintained smoke suite does not save valid forms or send notifications.

Responsive auth verification completed on 2026-11-16: local production-browser checks passed 48 layout/interaction cases across login, registration, forgot-password and reset-password routes. Coverage included SK/EN, light/dark, 320–1440 px widths, short/landscape viewports, keyboard focus, language-menu dismissal, registration scrolling and invalid-field focus. Lint, typecheck, all 140 client tests and the isolated production build passed for this layout. No valid forms were submitted and no deployment was performed. That run also reproduced a language hydration warning in both the previous production image and the updated image; it was resolved in the subsequent check below.

Auth localization follow-up completed on 2026-11-16: server renders now bind translations to the requested locale without changing a shared server language, and the English registration heading reads “Create an account.” Five regression tests cover alternating/interleaved server renders, hydration from the opposite browser language, and validation/language changes preserving entered values. Lint, typecheck, all 145 client tests and the isolated production build passed. All seven public Playwright tests passed against the local production image, including concurrent SK/EN requests and both directions of language switching, with no browser console errors or hydration failures in the localization checks. No valid forms were submitted, notifications sent, or staging/production deployment performed.
