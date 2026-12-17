# AGENTS.md

Docs are an Rspress 2 site. Prefer executable config and `docs/README.md` over stale assumptions.

## Commands

- Use pnpm, matching `pnpm-lock.yaml` and CI: `pnpm install`, `pnpm dev`, `pnpm build`, `pnpm preview`.
- Use `DOCS_BASE=/CBCTF/ pnpm build` for GitHub Project Pages-style subpaths.
- `pnpm inspect` writes the final builder config when Rspress/Rsbuild behavior is unclear.

## Content

- Source pages live under repo-root `docs/docs` (`docs/` from this directory); build output is `doc_build/` and must not be committed.
- Every page needs `title` and `description` frontmatter for SEO, local search, and generated `llms.txt` output.
- Pages are usage tutorials for operators, organizers and players: steps, configuration, examples and troubleshooting. Release workflow internals, repository layout, build/test procedures and raw API references belong outside the user docs.
- Pages describe the current behavior. A change request's reason does not belong in the documentation, and neither does a narration of how a feature came to be.
- Navigation/sidebar order comes from `_nav.json` and `_meta.json`, not filename prefixes.
- `rspress.config.ts` strips MDX `style` attributes during rendering; prefer classes/global CSS for styling.

## Theme

- The site follows the platform frontend: dark only (`themeConfig.darkMode: 'force-dark'`), neutral surface scale and the geek accent.
- `styles/global.css` holds the palette tokens and the component overrides. Theme rules ship after it, so component overrides need the `html.dark` prefix to win on specificity.
- Maple Mono is loaded by `components/FontFaces.tsx` from imported assets, so the font URL carries the deployment base path; CSS `url()` references do not.

## Docs

- Rspress: https://rspress.rs/llms.txt
- Rsbuild: https://rsbuild.rs/llms.txt
- Rspack: https://rspack.rs/llms.txt
