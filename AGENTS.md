# AGENTS.md

Guidance for AI coding agents working in `@th3trig3rfac3/eslint-plugin-react-router`.

## Project Overview

This repository implements an ESLint 10 flat-config plugin (`@th3trig3rfac3/eslint-plugin-react-router`) for React Router framework-mode route modules, route configurations (`app/routes.ts`), and framework configurations (`react-router.config.*`).

- **Rules**: 32 rules under `src/rules/` (2 autofixable via `--fix`, 8 with opt-in editor suggestions, 22 diagnostic-only).
- **Presets**: `recommended`, `strict`, `all`, and `rsc` (plus `flat/*` aliases) in `src/configs/index.ts`.
- **Packaging**: Zero mandatory runtime dependencies (`@typescript-eslint/parser` is an optional peer dependency; public `.d.ts` uses ESLint 10 types directly). Dual ESM (`dist/index.js`) and CJS (`dist/index.cjs`) bundles without published sourcemaps built via `tsdown`. Only `dist`, `README.md`, `LICENSE`, and `CHANGELOG.md` are published to npm (`docs/` is development-only).

## Commands

Use `pnpm` (version declared in `package.json` `devEngines.packageManager`).

- `pnpm run ci` — Full validation gate (`format`, `lint`, `typecheck`, `test`, `docs:check`, `build`). Run before finishing any change.
- `pnpm run format` / `pnpm run format:fix` — Check or apply Prettier formatting (`printWidth: 90`, double quotes, semicolons, trailing commas, LF).
- `pnpm run lint` — ESLint across all source, test, and script files.
- `pnpm run typecheck` — `tsc --noEmit` with `strict`, `noUncheckedIndexedAccess`, and `verbatimModuleSyntax`.
- `pnpm run test` — Run all Vitest suites (`tests/**/*.test.ts`).
- `pnpm run test:coverage` — Run Vitest with V8 coverage.
- `pnpm run test:mocks` / `test:perf` / `test:security` — Targeted resilience, benchmark, and security suites.
- `pnpm run docs:check` — Runs `scripts/verify-rule-index.ts` to verify rule docs, README rows, preset labels, engine ranges, and CI boundaries.
- `pnpm run build` — Build ESM/CJS outputs and `.d.ts`/`.d.cts` files via `tsdown`.
- `pnpm run package:check` — Build + verify ESM/CJS entry points + `publint` + `@arethetypeswrong/cli`. Run when changing exports, build config, or `package.json` metadata.

## Repository Structure

- `src/index.ts` — Plugin entry point exporting `meta`, `rules`, `configs`, and `plugin`.
- `src/configs/index.ts` — Flat config preset definitions and default `settings.reactRouter`.
- `src/rules/` — Rule implementations created via `createRule` (`src/utils/create-rule.ts`).
- `src/utils/` — Shared static-analysis utilities:
  - `ast.ts` — AST unwrapping, static literal extraction, `getProperty`, parent-safe `walkNode`/`walkFunctionBody`/`collectReturnAndThrowStatements`, JSX attribute helpers, and bounded Damerau-Levenshtein `closestMatch`.
  - `exports.ts` — Export inspection for route modules.
  - `framework-config.ts` — Static analysis of default-exported `react-router.config.*`.
  - `middleware.ts` — Middleware handler inspection helpers.
  - `path-resolution.ts` — Safe project-bounded path resolution and symlink checks.
  - `project-route-config.ts` — Cross-file route-config graph analysis with `WeakMap` and `mtimeMs`/`size` caching.
  - `route-config.ts` — Single-file route-config AST analysis (`route`, `index`, `layout`, `prefix`, object entries).
  - `route-module.ts` — Route-module classification (including `.server`, `.client`, and `+` exclusions).
  - `settings.ts` — Shared `settings.reactRouter` parsing and bounded glob matching.
- `scripts/` — CI and release verification (`rule-index.ts`, `verify-rule-index.ts`, `verify-package.ts`, `check-package-types.ts`, `validate-mvp-apps.ts`).
- `tests/` — Vitest suites (`rules/`, `integration/`, `mocks/`, `performance/`, `security/`, `fixtures/`, and `rule-tester.ts`).
- `docs/` — Development documentation (`compatibility.md`, `rules/*.md`, `rfcs/`, `validation/`).

## Non-Negotiable Design Principles

1. **Zero user-code execution**: Never `import()`, `require()`, or evaluate application route configs, framework configs, or route modules. All rules inspect parsed ASTs and resolved file paths only.
2. **No TypeScript type-checker requirement**: Rules must operate purely on syntactic ASTs without type information.
3. **Conservative diagnostics & no speculative autofixes**: Skip dynamic, computed, or ambiguous patterns rather than guessing. Only add `--fix` autofixes when strictly semantics-preserving (`consistent-route-module-extension`, `splittable-route-module`); use opt-in `hasSuggestions` for edits that warrant developer review.
4. **Security & DoS boundaries**:
   - Reject path traversal outside the project root, null bytes, and escaping symlinks (`src/utils/path-resolution.ts`).
   - Preserve recursion/cycle bounds (`maxDepth = 16`) on imported route-config fragments.
   - Preserve bounded glob/brace expansion (`MAX_BRACE_EXPANSIONS = 64`) and bounded regex cache (`REGEX_CACHE_LIMIT = 512`) in `src/utils/settings.ts`.
5. **Performance budget**: Reuse `src/utils/project-route-config.ts` caches across rules. `tests/performance/benchmark.test.ts` enforces `< 20%` overhead on 1,000 route modules and 100% cache hit rate across route-config rules.

## Coding Conventions

- **Imports**: Use `.js` extensions on all relative TypeScript imports (`verbatimModuleSyntax: true`).
- **AST types (`@typescript-eslint/utils` `>= 8.77`)**: `TSESTree.Property` is a union of `ObjectExpressionProperty | ObjectPatternProperty`. When narrowing elements of `TSESTree.ObjectExpression["properties"]` (`TSESTree.ObjectLiteralElement`), use `TSESTree.ObjectExpressionProperty` rather than `TSESTree.Property`.
- **Rule metadata**: `eslint.config.mjs` enforces `eslint-plugin/require-meta-docs-description`, `eslint-plugin/require-meta-schema`, and `eslint-plugin/require-meta-type` on `src/rules/**/*.ts`. Always create rules through `createRule` in `src/utils/create-rule.ts`.
- **Error handling**: Filesystem and parser failures must degrade gracefully without throwing unhandled exceptions (covered by `tests/mocks/fault-injection.test.ts`).

## Keeping Rules, Docs, and CI Synchronized

`pnpm run docs:check` (`scripts/rule-index.ts`) fails CI if metadata drifts.

- **Adding or changing a rule**:
  1. Implement the rule in `src/rules/<name>.ts` and register it in `src/index.ts`.
  2. Assign preset membership in `src/configs/index.ts`.
  3. Add documentation at `docs/rules/<name>.md`.
  4. Add or update the rule row in `README.md` with a config label starting with `Recommended`, `Strict`, `RSC opt-in`, or `All only` matching `src/configs/index.ts`.
  5. Add valid and invalid test cases in `tests/rules/<name>.test.ts`.
- **Updating Node.js, ESLint, or pnpm versions**:
  1. Update `package.json` (`engines.node`, `peerDependencies.eslint`, `devEngines.packageManager`, dependencies) and `.github/workflows/ci.yml` (`eslint-boundary` matrix).
  2. Sync matching version ranges in `README.md`, `CONTRIBUTING.md`, `docs/compatibility.md`, `scripts/rule-index.ts`, and `tests/integration/rule-index.test.ts`.
- **Changelog**: Record notable user-facing, fix, and toolchain changes under `## Unreleased` in `CHANGELOG.md`.
