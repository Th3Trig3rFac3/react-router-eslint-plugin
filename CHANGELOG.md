# Changelog

## Unreleased

## 1.1.2

### Changed

- **Release Patch**: Bumped package version to `1.1.2` to publish a clean npm release after fixing Trusted Publishing configuration.

## 1.1.1

### Fixed

- **npm OIDC Trusted Publishing Workflow**: Removed `registry-url` from `actions/setup-node` in `.github/workflows/release.yml` so it no longer injects an unresolved `_authToken=${NODE_AUTH_TOKEN}` into `.npmrc` during OIDC provenance publishing.

## 1.1.0

### Added

- **Agent Guide (`AGENTS.md`)**: Added a repository guide documenting project structure, commands, static-analysis boundaries, TypeScript/ESLint conventions, and documentation/CI synchronization rules.
- **Safe Autofixes (`--fix`)**: Added semantics-preserving autofixes to `consistent-route-module-extension` (disk-verified extension stripping/appending for string literals) and `splittable-route-module` (converting unmutated, initialized top-level `let` declarations to `const`).
- **Opt-In Editor Suggestions (`hasSuggestions`)**: Added quick-fix suggestions to `no-resource-route-client-navigation` (`reloadDocument`), `return-server-middleware-response` (`return await next()` / captured response), `no-action-form-default-method` (`method="post"`), `prefer-link-for-internal-navigation` (`<a>` → `<Link>`), `no-multiple-middleware-next` (remove standalone duplicate `next()`), `no-deprecated-react-router-api` (namespace replacement, aliased import, safe reference rename), `no-invalid-route-exports` (typo rename), and `valid-route-params` (typo rename).

### Changed

- **Zero Runtime Dependencies & Slimmer Package**: Removed `@typescript-eslint/utils` and `@typescript-eslint/parser` from runtime `dependencies` (`@typescript-eslint/utils` moved to `devDependencies` with a lightweight local `createRule` helper; `@typescript-eslint/parser` moved to an optional `peerDependency` with `context.languageOptions.parser` fallback for cross-file route indexing). Disabled published sourcemaps (`sourcemap: false`, `declarationMap: false`), typed public plugin/config exports against ESLint 10 types, and deduplicated shared AST, JSX, URL-pattern, and file-scope helpers across utilities and rules (removing unused `RuleFileNode`, `isHydrationEnabled`, and `resolveMiddlewareFunction` exports).
- **Toolchain & Engines**: Updated `engines.node` to `^22.24.0 || ^24.24.0 || ^26.15.0`, updated `devEngines.packageManager.version` to `^12.31.0`, updated the CI `eslint-boundary` matrix to `[10.4.0, 10.17.0]` (`eslint` `^10.17.0`), and updated dependencies (`@typescript-eslint/*` `^8.77.0`, `@types/node` `^26.6.12`, `vitest` and `@vitest/coverage-v8` `^5.1.2`, `prettier` `^3.10.3`, `tsdown` `^0.23.13`, `tsx` `^4.23.16`, `@arethetypeswrong/cli` `^0.18.6`).
- **Documentation & Verification Sync**: Synchronized Node.js, pnpm, and ESLint boundary versions across `README.md`, `CONTRIBUTING.md`, `docs/compatibility.md`, `scripts/rule-index.ts`, and `tests/integration/rule-index.test.ts`, and updated rule documentation for autofix and suggestion support.

### Removed

- **Redundant Docs**: Removed superseded development docs (`docs/README.md`, `docs/PLAN.md`, `docs/RULE_IDEAS.md`, `docs/test-coverage.md`) that duplicated `README.md`, `docs/rules/*.md`, `docs/compatibility.md`, and live coverage output, updating `docs/rules/*.md` links to point directly to root `README.md`.

### Fixed

- **TypeScript ESLint 8.77 AST Property Types**: Narrowed `ObjectExpression` property helpers in `src/utils/ast.ts`, `src/utils/framework-config.ts`, and `src/utils/route-config.ts` to `TSESTree.ObjectExpressionProperty` for compatibility with `@typescript-eslint/utils` `^8.77.0`.

## 1.0.0

### Added

- **Stable 1.0.0 Release**: Published the stable 1.0.0 release with 32 React Router framework-mode rules and `recommended`, `strict`, `all`, and `rsc` flat configs (plus `flat/recommended`, `flat/strict`, `flat/all`, and `flat/rsc` aliases).

### Changed

- **Packaging & Consumer Documentation**: Removed development-only `docs/` from the published npm package `"files"` array (`["dist", "README.md", "LICENSE", "CHANGELOG.md"]`), consolidated complete configuration, rule options, `settings.reactRouter`, and static-analysis boundary documentation into `README.md`, and removed prerelease notices.
- **Toolchain & Engines**: Updated `engines.node` to `^22.23.5 || ^24.22.3 || ^26.13.1`, updated the ESLint CI boundary matrix to `[10.4.0, 10.15.0]` (`eslint` `^10.15.0`), and updated development/plugin dependencies (`@typescript-eslint/*` `^8.73.0`, `prettier` `^3.10.1`, `vitest` `^5.1.1`, `@vitest/coverage-v8` `^5.1.1`, and `devEngines.packageManager.version` `^12.21.0`).

### Removed

- **Legacy Rule Alias (`valid-resource-route`)**: Removed the `valid-resource-route` compatibility alias; `resource-route-returns-response` is now the sole exported name, eliminating duplicate reports in the `all` config.
- **Unused Middleware Rule Options**: Removed the unused `allow` schema option from `no-multiple-middleware-next` and `return-server-middleware-response`.

## 0.2.3

### Documentation

- Corrected prerelease notices and installation instructions in `README.md` following the initial npm release.

## 0.2.2

### Changed

- **Package Identity & Scope**: Scoped package name to `@th3trig3rfac3/eslint-plugin-react-router` for npm registry release.
- **Documentation**: Updated package installation commands and flat config import examples to the scoped package name.

## 0.2.1

### Changed

- **Performance Benchmarks**: Enhanced performance benchmarks with improved overhead measurement and warmup configuration.
- **Tooling & Environment**: Refined CI and local action runner configurations, ignore files, and workspace engine permissions.

## 0.2.0

### Added

- **Fault-Injection & Resilience Tests**: Dedicated test suite (`tests/mocks/fault-injection.test.ts`) ensuring graceful degradation and non-crashing diagnostics/skips for filesystem permission errors (`EACCES`/`EPERM`), broken or cyclic symlinks (`ELOOP`/`ENOENT`), and missing parser fallbacks.
- **Performance Benchmarks & Cache Verification**: Dedicated performance test suite (`tests/performance/benchmark.test.ts`) verifying overhead stays below 20% on a 1,000 route modules fixture and confirming a 100% cache hit rate with zero redundant disk reads across all 8 route-config rules.
- **Security & Boundary Test Suite**: Dedicated security suite (`tests/security/security.test.ts`) asserting strict project-boundary containment, path traversal prevention (`../../`), null-byte injection rejection (`\0`), symlink escape protection, recursion bounds (`maxDepth = 16`), and zero user code execution guarantees during AST parsing.
- **Rule Index Verification**: Added `scripts/rule-index.ts` and `scripts/verify-rule-index.ts` alongside integration tests (`tests/integration/rule-index.test.ts`) to validate in CI that rule documentation, README entries, preset memberships, and engine boundaries remain synchronized.
- **Exported Caching Utilities**: Exported `readCachedFile`, `getCachedExports`, `clearProjectRouteCache`, and `clearPatternCache` from project route configuration and settings utilities.
- **Node.js 26 Support**: Expanded supported engines and development runtime to include Node.js 26.x (`^26.13.0`), upgrading `@types/node` to `^26.6.6`.

### Changed

- **Route Configuration Caching**: Optimized `analyzeProjectRouteConfig` with AST Program-level `WeakMap` memoization and `statSync`-before-read cache invalidation (`mtimeMs` + `size`), preventing redundant file reads and re-parsing across multi-rule lint passes.
- **Centralized File & Export Resolution**: Refactored `valid-route-module` and `require-outlet-for-child-routes` to utilize the shared route cache and exports resolver.
- **Expanded Test Suite**: Grown to 193 tests across 37 test suites with full V8 coverage reporting.

### Fixed

- Restrict framework-config rule analysis to the default-exported config and recognize nested route-discovery manifests and object-form prerender paths.
- Detect all literal wildcard action-origin patterns, including multi-segment globs, while skipping ambiguous configuration expressions.
- Aligned `eslint-boundary` CI job matrix to target supported LTS lines Node 22.x and 24.x with ESLint 10.4.0 and 10.14.0.

### Security

- **ReDoS & Glob Protection**: Added bounded brace expansion (`MAX_BRACE_EXPANSIONS = 64`), collapsed redundant `**/**` wildcards, and introduced a bounded pattern compilation cache (`REGEX_CACHE_LIMIT = 512`) in settings pattern matching.
- **Recursion Exhaustion Bounds**: Enforced strict `maxDepth = 16` recursion limits on imported route-config fragment chains to prevent stack exhaustion on deep or cyclic graphs.

### Documentation

- Added comprehensive documentation index (`docs/README.md`) detailing preset mechanics, required context for strict rules, shared settings, and static-analysis architectural limits.
- Added TypeScript and TSX flat-config setup guidance, aligning rule index and compatibility claims with package metadata.
- Updated `docs/compatibility.md` and `docs/test-coverage.md` to reflect Node 26 runtimes, current ESLint/parser versions, and benchmark metrics.
- Updated `docs/RULE_IDEAS.md` to catalog all 32 implemented rules, adding `prefer-link-for-internal-navigation` and `require-route-error-boundary`.
- Updated `docs/PLAN.md` to record completion of performance, resilience, and security test milestones.

## 0.1.1

### Added

- Added MVP rule RFCs and validation guidance, plus a compatibility baseline for
  supported React Router, ESLint, and Node.js versions.
- Added CI coverage across supported Node.js versions and a package type check
  for the published entry points.

### Changed

- Improved route-module and route-config path resolution, including project
  boundary handling and more conservative orphan detection for uncertain or
  cyclic route graphs.
- Expanded rule and integration coverage, with test coverage reporting in CI.

## 0.1.0

Initial development release. The package foundation and rule contracts are
available for validation; the project is not yet considered a stable 1.0 API.

The prerelease implementation now includes the route-config project index and
the static follow-up rules documented in `RULE_IDEAS.md`: middleware continuation
checks, route parameter/outlet/navigation policies, resource-response headers,
framework-config security checks, client/server import checks, and route-module
policy diagnostics. Context-dependent rules remain opt-in or strict-only.
