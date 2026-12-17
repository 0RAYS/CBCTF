# AGENTS.md

Frontend is the embedded React app for CBCTF. Trust executable config over stale `frontend/README.md`.

## Commands

- Use pnpm 12.29.0: `pnpm install`, `pnpm dev`, `pnpm lint`, `pnpm build`, `pnpm preview`.
- `pnpm lint` runs `eslint . --fix`; expect it to rewrite files.
- `pnpm build` outputs `dist/`, which is embedded by `dist.go` into the Go binary.
- `pnpm test` runs the committed Node test suite (models, payloads, sessions, polling, and architecture). No extra test dependency is required.
- `pnpm lint:check` checks without editing and enables `react-hooks/rules-of-hooks`; prefer this for verification.

## App Wiring

- Vite serves the app at `base: '/platform/'`; backend redirects `/` to `/platform` and serves embedded static files there.
- Routing uses `HashRouter`; route definitions live in `src/routes`.
- Redux stores live in `src/store`; API wrappers live in `src/api`.
- API base URL is hardcoded in `src/api/config.js`; there is no Vite proxy config.
- Imports never use relative paths. App code uses the `@` alias for `src` (`@/components/common`); tests, scripts and build helpers use the `package.json` subpath imports (`#tests/`, `#scripts/`, `#build/`). The architecture test rejects relative imports across all four.

## Code Rules

- Current stack is React 19, Vite 8, Tailwind CSS 4, React Router 7, Redux Toolkit 2, i18next 27, ECharts 6, Monaco, and motion 15.
- ESLint enforces `exhaustive-deps` and `set-state-in-effect`; only `rules-of-hooks` stays off in the config and `pnpm lint:check` turns it on.
- Prettier is enforced as ESLint warnings: single quotes, semicolons, trailing commas, width 120, `endOfLine: auto`.
- Keep UI bilingual for `en` and `zh-CN`; check CJK text length and wrapping.
- Keep comments minimal: one short line per exported function, no commented-out code, no pasted JSON request/response samples, and no narration of how the code changed over time.
- A comment or a hint string documents the behavior, never the request that produced it: the reason of a change request stays out of the code and out of the locales.

## Structure

- See `README.md` for the domain map and component contracts. Pages adapt routes/scopes; business components, hooks, loaders and pure models live together in `components/features`.
- Shared leaderboard presentation lives in `features/Leaderboard`. Admin detail hooks, IP lookup, traffic, images, generators and victims live in their Admin domains, not `common`, global `hooks`, or contest-only directories.
- Keep `common` business-independent, never import pages from components, and avoid synchronous dependency cycles. Import heavy Markdown/EChart adapters directly, preserving lazy chart/editor boundaries.
- Use `Modal` for the shell, `ConfirmModal` for confirmation actions, `Checkbox` for checkbox fields, and `MarkdownContent` for GFM. Do not restore deleted compatibility aliases or old-path re-export wrappers.
- Tests enforce a 500-line limit for each source JS/JSX file and exact-case import resolution. Split by responsibility rather than moving a large page into a large hook. New pure modules must be added to the reviewed architecture-test dependency set.
- Preserve independent request scope, query and selection generations. Polling must not supersede an in-flight request for the same query, and cleanup must invalidate late responses.
- Use the real toast service contract in tests: `toast.danger({ description })`, not a fabricated `toast.error` method or a string argument.
- The tests replace React with `tests/helpers/pollingHookHarness.js`; a hook a module under test imports and its harness does not re-export fails the import, so the harness is updated with the hook.

## Language And Dependencies

- A change speaks the version the stack targets, React 19 / Vite 8 / Tailwind 4 and the current browser baseline. A construct that a newer release of React, of the framework or of the browser already replaced does not come back.
- React 19 takes `ref` as a prop, so a component that forwards a ref takes it that way instead of through `forwardRef`.
- A value that an effect only reads goes through `useEffectEvent`, not through a ref that mirrors the state into the effect.
- An effect never sets state synchronously. A loading flag is derived from the request its result belongs to, state that resets on a changed prop is adjusted during render, and a toast that reads `t` goes through an effect event so a language switch does not re-run the effect.
- The current recommended entry point of a dependency is the one used: `createRoot` over the legacy render call, the hooks of the installed major version over the compatibility wrapper.
- A call the toolchain marks as deprecated is replaced in the change that surfaces it, not deferred to a later release.
- `pnpm lint:check` and `pnpm build` are the check; a warning about a deprecated call is a defect to fix.

## Functions And Structure

- Keep the call graph shallow: a reader should reach the behavior of a code path in one or two hops, not through a chain of single-expression wrappers.
- Write an expression where it is used instead of wrapping it in a helper that only restates it.
- When the data a function returns grows, extend that function. A second function whose name encodes the new data splits one operation into two implementations that drift apart.
- Chainable configurators that build a value (`WithX`) are exempt: they belong to the construction API of that value.
- A helper is justified when it names a domain concept, removes duplication, or isolates logic worth testing.
