# Repository Guidelines

## Project Structure & Module Organization
- Entry point is `src/main.ts`, which mounts the root UI in `src/App.vue`.
- UI screens live in `src/components/` (for example `TranslationView.vue`, `VocabularyView.vue`).
- API and AI integration logic lives in `src/services/` (notably `geminiService.ts`).
- Shared types are defined in `src/types.ts`.
- Build and tooling configs are `vite.config.ts`, `tsconfig.json`, and `index.html`.

## Build, Test, and Development Commands
- `npm install` installs dependencies.
- `npm run dev` starts the Vite dev server for local development.
- `npm run build` creates a production build in `dist/`.
- `npm run preview` serves the production build locally.

## Coding Style & Naming Conventions
- TypeScript + Vue 3 function components are the standard.
- Use 2-space indentation and keep semicolons.
- Prefer single quotes for local imports; keep external imports consistent with existing files.
- Component names use PascalCase; functions and variables use camelCase.
- Keep shared types in `types.ts` instead of duplicating interfaces.

## Testing Guidelines
- No automated test framework is configured yet.
- For changes, run a manual smoke test: translation flow, vocabulary add/remove, image editor.
- If you add tests, wire a `test` script in `package.json` and document how to run it.

## Commit & Pull Request Guidelines
- Follow Conventional Commits seen in history (for example `feat: add login flow`).
- PRs should include a concise summary, test steps, and linked issues.
- Include before/after screenshots for UI changes.

## Configuration & Secrets
- The app expects `process.env.API_KEY` for Google Gemini access.
- Do not commit secrets; keep keys in local env files or shell config.
