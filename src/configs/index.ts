import type { ESLint, Linter } from "eslint";

import { DEFAULT_SETTINGS } from "../utils/settings.js";

const SOURCE_FILES = ["**/*.{js,jsx,ts,tsx,mjs,cjs,mts,cts}"];

export type ReactRouterConfig<TRules extends Linter.RulesRecord = Linter.RulesRecord> =
  Omit<Linter.Config<TRules>, "rules"> & {
    rules: TRules;
  };

export type ReactRouterConfigs = {
  recommended: ReactRouterConfig;
  strict: ReactRouterConfig;
  all: ReactRouterConfig;
  rsc: ReactRouterConfig;
  "flat/recommended": ReactRouterConfig;
  "flat/strict": ReactRouterConfig;
  "flat/all": ReactRouterConfig;
  "flat/rsc": ReactRouterConfig;
};

export function createConfigs(plugin: ESLint.Plugin): ReactRouterConfigs {
  const recommended: ReactRouterConfig = {
    name: "react-router/recommended",
    files: SOURCE_FILES,
    plugins: { "react-router": plugin },
    settings: { reactRouter: DEFAULT_SETTINGS },
    rules: {
      "react-router/require-root-error-boundary": "error",
      "react-router/valid-route-config": "error",
      "react-router/valid-route-module-path": "error",
      "react-router/no-duplicate-route-ids": "error",
      "react-router/no-duplicate-route-params": "error",
      "react-router/no-conflicting-route-paths": "error",
      "react-router/no-action-only-routes": "warn",
    },
  };

  const strict: ReactRouterConfig = {
    name: "react-router/strict",
    files: SOURCE_FILES,
    plugins: { "react-router": plugin },
    settings: { reactRouter: DEFAULT_SETTINGS },
    rules: {
      ...recommended.rules,
      "react-router/no-action-only-routes": "error",
      "react-router/no-action-form-default-method": "warn",
      "react-router/no-multiple-middleware-next": "error",
      "react-router/return-server-middleware-response": "warn",
      "react-router/valid-route-params": "warn",
      "react-router/require-outlet-for-child-routes": "warn",
      "react-router/no-resource-route-client-navigation": "warn",
      "react-router/no-invalid-route-exports": "error",
      "react-router/require-hydrate-fallback": "warn",
      "react-router/safe-should-revalidate": "warn",
      "react-router/valid-route-module": "error",
      "react-router/no-orphan-route-modules": "warn",
      "react-router/valid-prerender-paths": "warn",
      "react-router/no-route-manifest-collision": "warn",
      "react-router/no-broad-action-origin": "warn",
      "react-router/require-resource-content-type": "warn",
      "react-router/no-sensitive-error-output": "warn",
      "react-router/consistent-route-module-extension": "warn",
      "react-router/no-deprecated-react-router-api": "warn",
      "react-router/no-server-only-imports-in-client-exports": "error",
      "react-router/no-browser-only-imports-in-server-exports": "error",
      "react-router/splittable-route-module": "warn",
      "react-router/require-route-error-boundary": "error",
      "react-router/prefer-link-for-internal-navigation": "warn",
    },
  };

  const all: ReactRouterConfig = {
    name: "react-router/all",
    files: SOURCE_FILES,
    plugins: { "react-router": plugin },
    settings: { reactRouter: DEFAULT_SETTINGS },
    rules: Object.fromEntries(
      Object.keys(plugin.rules ?? {}).map((ruleName) => [
        `react-router/${ruleName}`,
        "warn" as const,
      ]),
    ),
  };

  const rsc: ReactRouterConfig = {
    name: "react-router/rsc",
    files: SOURCE_FILES,
    plugins: { "react-router": plugin },
    settings: { reactRouter: DEFAULT_SETTINGS },
    rules: {
      "react-router/no-conflicting-route-exports": ["error", { rsc: true }],
    },
  };

  return {
    recommended,
    strict,
    all,
    rsc,
    "flat/recommended": recommended,
    "flat/strict": strict,
    "flat/all": all,
    "flat/rsc": rsc,
  };
}
