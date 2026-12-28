import noActionOnlyRoutes from "./rules/no-action-only-routes.js";
import noActionFormDefaultMethod from "./rules/no-action-form-default-method.js";
import noBrowserOnlyImportsInServerExports from "./rules/no-browser-only-imports-in-server-exports.js";
import noBroadActionOrigin from "./rules/no-broad-action-origin.js";
import noConflictingRoutePaths from "./rules/no-conflicting-route-paths.js";
import noConflictingRouteExports from "./rules/no-conflicting-route-exports.js";
import noDuplicateRouteIds from "./rules/no-duplicate-route-ids.js";
import noDuplicateRouteParams from "./rules/no-duplicate-route-params.js";
import noDeprecatedReactRouterApi from "./rules/no-deprecated-react-router-api.js";
import noInvalidRouteExports from "./rules/no-invalid-route-exports.js";
import noMultipleMiddlewareNext from "./rules/no-multiple-middleware-next.js";
import noOrphanRouteModules from "./rules/no-orphan-route-modules.js";
import noResourceRouteClientNavigation from "./rules/no-resource-route-client-navigation.js";
import noRouteManifestCollision from "./rules/no-route-manifest-collision.js";
import noSensitiveErrorOutput from "./rules/no-sensitive-error-output.js";
import noServerOnlyImportsInClientExports from "./rules/no-server-only-imports-in-client-exports.js";
import requireRootErrorBoundary from "./rules/require-root-error-boundary.js";
import requireHydrateFallback from "./rules/require-hydrate-fallback.js";
import requireOutletForChildRoutes from "./rules/require-outlet-for-child-routes.js";
import requireResourceContentType from "./rules/require-resource-content-type.js";
import requireRouteErrorBoundary from "./rules/require-route-error-boundary.js";
import preferLinkForInternalNavigation from "./rules/prefer-link-for-internal-navigation.js";
import returnServerMiddlewareResponse from "./rules/return-server-middleware-response.js";
import resourceRouteReturnsResponse from "./rules/resource-route-returns-response.js";
import safeShouldRevalidate from "./rules/safe-should-revalidate.js";
import splittableRouteModule from "./rules/splittable-route-module.js";
import validPrerenderPaths from "./rules/valid-prerender-paths.js";
import validRouteModule from "./rules/valid-route-module.js";
import validRouteParams from "./rules/valid-route-params.js";
import validRouteModulePath from "./rules/valid-route-module-path.js";
import validRouteConfig from "./rules/valid-route-config.js";
import consistentRouteModuleExtension from "./rules/consistent-route-module-extension.js";
import type { ESLint, Rule } from "eslint";

import packageJson from "../package.json";
import { createConfigs, type ReactRouterConfigs } from "./configs/index.js";

export type ReactRouterRuleName =
  | "consistent-route-module-extension"
  | "no-action-form-default-method"
  | "no-action-only-routes"
  | "no-browser-only-imports-in-server-exports"
  | "no-broad-action-origin"
  | "no-conflicting-route-paths"
  | "no-conflicting-route-exports"
  | "no-duplicate-route-ids"
  | "no-duplicate-route-params"
  | "no-deprecated-react-router-api"
  | "no-invalid-route-exports"
  | "no-multiple-middleware-next"
  | "no-orphan-route-modules"
  | "no-resource-route-client-navigation"
  | "no-route-manifest-collision"
  | "no-sensitive-error-output"
  | "no-server-only-imports-in-client-exports"
  | "prefer-link-for-internal-navigation"
  | "require-hydrate-fallback"
  | "require-outlet-for-child-routes"
  | "require-resource-content-type"
  | "require-route-error-boundary"
  | "require-root-error-boundary"
  | "return-server-middleware-response"
  | "resource-route-returns-response"
  | "safe-should-revalidate"
  | "splittable-route-module"
  | "valid-prerender-paths"
  | "valid-route-config"
  | "valid-route-module"
  | "valid-route-module-path"
  | "valid-route-params";

export const rules: Record<ReactRouterRuleName, Rule.RuleModule> = {
  "consistent-route-module-extension":
    consistentRouteModuleExtension as unknown as Rule.RuleModule,
  "no-action-form-default-method":
    noActionFormDefaultMethod as unknown as Rule.RuleModule,
  "no-action-only-routes": noActionOnlyRoutes as unknown as Rule.RuleModule,
  "no-browser-only-imports-in-server-exports":
    noBrowserOnlyImportsInServerExports as unknown as Rule.RuleModule,
  "no-broad-action-origin": noBroadActionOrigin as unknown as Rule.RuleModule,
  "no-conflicting-route-paths": noConflictingRoutePaths as unknown as Rule.RuleModule,
  "no-conflicting-route-exports": noConflictingRouteExports as unknown as Rule.RuleModule,
  "no-duplicate-route-ids": noDuplicateRouteIds as unknown as Rule.RuleModule,
  "no-duplicate-route-params": noDuplicateRouteParams as unknown as Rule.RuleModule,
  "no-deprecated-react-router-api":
    noDeprecatedReactRouterApi as unknown as Rule.RuleModule,
  "no-invalid-route-exports": noInvalidRouteExports as unknown as Rule.RuleModule,
  "no-multiple-middleware-next": noMultipleMiddlewareNext as unknown as Rule.RuleModule,
  "no-orphan-route-modules": noOrphanRouteModules as unknown as Rule.RuleModule,
  "no-resource-route-client-navigation":
    noResourceRouteClientNavigation as unknown as Rule.RuleModule,
  "no-route-manifest-collision": noRouteManifestCollision as unknown as Rule.RuleModule,
  "no-sensitive-error-output": noSensitiveErrorOutput as unknown as Rule.RuleModule,
  "no-server-only-imports-in-client-exports":
    noServerOnlyImportsInClientExports as unknown as Rule.RuleModule,
  "prefer-link-for-internal-navigation":
    preferLinkForInternalNavigation as unknown as Rule.RuleModule,
  "require-hydrate-fallback": requireHydrateFallback as unknown as Rule.RuleModule,
  "require-outlet-for-child-routes":
    requireOutletForChildRoutes as unknown as Rule.RuleModule,
  "require-resource-content-type":
    requireResourceContentType as unknown as Rule.RuleModule,
  "require-route-error-boundary": requireRouteErrorBoundary as unknown as Rule.RuleModule,
  "require-root-error-boundary": requireRootErrorBoundary as unknown as Rule.RuleModule,
  "return-server-middleware-response":
    returnServerMiddlewareResponse as unknown as Rule.RuleModule,
  "resource-route-returns-response":
    resourceRouteReturnsResponse as unknown as Rule.RuleModule,
  "safe-should-revalidate": safeShouldRevalidate as unknown as Rule.RuleModule,
  "splittable-route-module": splittableRouteModule as unknown as Rule.RuleModule,
  "valid-prerender-paths": validPrerenderPaths as unknown as Rule.RuleModule,
  "valid-route-config": validRouteConfig as unknown as Rule.RuleModule,
  "valid-route-module": validRouteModule as unknown as Rule.RuleModule,
  "valid-route-module-path": validRouteModulePath as unknown as Rule.RuleModule,
  "valid-route-params": validRouteParams as unknown as Rule.RuleModule,
};

export interface ReactRouterPlugin extends ESLint.Plugin {
  meta: {
    name: string;
    version: string;
    namespace: "react-router";
  };
  rules: Record<ReactRouterRuleName, Rule.RuleModule>;
  configs: ReactRouterConfigs;
}

export const meta: ReactRouterPlugin["meta"] = {
  name: packageJson.name,
  version: packageJson.version,
  namespace: "react-router",
};

const plugin: ReactRouterPlugin = {
  meta,
  rules,
  configs: {} as ReactRouterConfigs,
};

export const configs: ReactRouterConfigs = createConfigs(plugin);
Object.assign(plugin.configs, configs);

export { plugin };
export default plugin;
