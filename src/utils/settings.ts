import path from "node:path";
import { cwd as processCwd } from "node:process";

import type { TSESLint, TSESTree } from "@typescript-eslint/utils";

import {
  DEFAULT_EXTENSIONS,
  type NormalizedReactRouterSettings,
  type ReactRouterSettings,
} from "../types.js";

const DEFAULT_SETTINGS: NormalizedReactRouterSettings = {
  appDirectory: "app",
  rootRoute: ["app/root.*"],
  routeConfig: ["app/routes.ts", "app/routes.js"],
  frameworkConfig: ["react-router.config.*", "react-router.config.*.*"],
  routePaths: [],
  resourceRoutePaths: [],
  routeModuleFiles: ["app/root.*", "app/routes/**/*"],
  extensions: [...DEFAULT_EXTENSIONS],
};

function asStringArray(value: unknown, fallback: string[]): string[] {
  if (typeof value === "string") return [value];
  if (Array.isArray(value) && value.every((entry) => typeof entry === "string")) {
    return [...value];
  }
  return [...fallback];
}

export function getSettings(
  context: TSESLint.RuleContext<string, readonly unknown[]>,
): NormalizedReactRouterSettings {
  const raw = (context.settings as { reactRouter?: ReactRouterSettings } | undefined)
    ?.reactRouter;

  return {
    appDirectory:
      typeof raw?.appDirectory === "string"
        ? raw.appDirectory
        : DEFAULT_SETTINGS.appDirectory,
    rootRoute: asStringArray(raw?.rootRoute, DEFAULT_SETTINGS.rootRoute),
    routeConfig: asStringArray(raw?.routeConfig, DEFAULT_SETTINGS.routeConfig),
    frameworkConfig: asStringArray(
      raw?.frameworkConfig,
      DEFAULT_SETTINGS.frameworkConfig,
    ),
    routePaths: asStringArray(raw?.routePaths, DEFAULT_SETTINGS.routePaths),
    resourceRoutePaths: asStringArray(
      raw?.resourceRoutePaths,
      DEFAULT_SETTINGS.resourceRoutePaths,
    ),
    routeModuleFiles: asStringArray(
      raw?.routeModuleFiles,
      DEFAULT_SETTINGS.routeModuleFiles,
    ),
    extensions: asStringArray(raw?.extensions, DEFAULT_SETTINGS.extensions),
  };
}

function globToRegExp(pattern: string): RegExp {
  let normalized = pattern.replaceAll("\\", "/").replace(/^\.\//, "");
  normalized = normalized.replace(/(?:\*\*\/)+/g, "**/");
  normalized = normalized.replace(/\*{3,}/g, "**");
  let expression = "^";

  for (let index = 0; index < normalized.length; index += 1) {
    const character = normalized[index] ?? "";

    if (character === "*" && normalized[index + 1] === "*") {
      index += 1;
      if (normalized[index + 1] === "/") {
        index += 1;
        expression += "(?:.*/)?";
      } else {
        expression += ".*";
      }
      continue;
    }

    if (character === "*") {
      expression += "[^/]*";
      continue;
    }

    if (character === "?") {
      expression += "[^/]";
      continue;
    }

    expression += /[\\^$+?.()|[\]{}]/.test(character) ? `\\${character}` : character;
  }

  return new RegExp(`${expression}$`);
}

const MAX_BRACE_EXPANSIONS = 64;

function expandBracePatterns(
  pattern: string,
  limit = { remaining: MAX_BRACE_EXPANSIONS },
): string[] {
  const opening = pattern.indexOf("{");
  if (opening < 0 || limit.remaining <= 0) return [pattern];
  const closing = pattern.indexOf("}", opening + 1);
  if (closing < 0) return [pattern];

  const alternatives = pattern
    .slice(opening + 1, closing)
    .split(",")
    .filter((alternative) => alternative.length > 0);
  if (alternatives.length === 0) return [pattern];

  const results: string[] = [];
  for (const alternative of alternatives) {
    if (limit.remaining <= 0) {
      results.push(
        `${pattern.slice(0, opening)}${alternative}${pattern.slice(closing + 1)}`,
      );
      break;
    }
    limit.remaining -= 1;
    results.push(
      ...expandBracePatterns(
        `${pattern.slice(0, opening)}${alternative}${pattern.slice(closing + 1)}`,
        limit,
      ),
    );
  }
  return results.length > 0 ? results : [pattern];
}

const REGEX_CACHE_LIMIT = 512;
const patternRegexCache = new Map<string, RegExp[]>();

export function clearPatternCache(): void {
  patternRegexCache.clear();
}

function getCompiledPatternRegexes(pattern: string): RegExp[] {
  const cached = patternRegexCache.get(pattern);
  if (cached) return cached;

  const compiled = expandBracePatterns(pattern).map((expanded) => globToRegExp(expanded));
  if (patternRegexCache.size >= REGEX_CACHE_LIMIT) {
    const firstKey = patternRegexCache.keys().next().value;
    if (firstKey !== undefined) patternRegexCache.delete(firstKey);
  }
  patternRegexCache.set(pattern, compiled);
  return compiled;
}

export function matchesPattern(filename: string, pattern: string): boolean {
  const normalizedFilename = filename.replaceAll("\\", "/").replace(/^\.\//, "");
  const regexes = getCompiledPatternRegexes(pattern);
  return regexes.some((regex) => regex.test(normalizedFilename));
}

export function matchesAnyPattern(
  filename: string | undefined,
  patterns: readonly string[] | undefined,
): boolean {
  return (
    filename !== undefined &&
    patterns !== undefined &&
    patterns.some((pattern) => matchesPattern(filename, pattern))
  );
}

export function matchesUrlPattern(pathValue: string, patternValue: string): boolean {
  const normalize = (value: string): string => {
    const [withoutQuery] = value.split(/[?#]/u, 1);
    const normalized = (withoutQuery ?? value).replaceAll("\\", "/");
    return normalized === ""
      ? "/"
      : normalized.startsWith("/")
        ? normalized
        : `/${normalized}`;
  };
  const pathParts = normalize(pathValue).split("/").filter(Boolean);
  const patternParts = normalize(patternValue).split("/").filter(Boolean);
  let pathIndex = 0;
  for (const pattern of patternParts) {
    if (pattern === "*") return true;
    const actual = pathParts[pathIndex];
    if (actual === undefined) return false;
    if (!pattern.startsWith(":") && pattern !== actual) return false;
    pathIndex += 1;
  }
  return pathIndex === pathParts.length;
}

export function relativeFilename(
  context: TSESLint.RuleContext<string, readonly unknown[]>,
): string | undefined {
  const filename = context.filename ?? context.getFilename();
  if (!filename || filename === "<input>" || filename === "<text>") return undefined;

  const relative = path.relative(getCwd(context), filename);
  return relative.replaceAll("\\", "/");
}

export function getCwd(
  context: TSESLint.RuleContext<string, readonly unknown[]>,
): string {
  const contextWithCwd = context as TSESLint.RuleContext<string, readonly unknown[]> & {
    getCwd?: () => string;
    cwd?: string;
  };
  if (typeof contextWithCwd.getCwd === "function") return contextWithCwd.getCwd();
  if (typeof contextWithCwd.cwd === "string") return contextWithCwd.cwd;
  return processCwd();
}

export function isRootRouteFile(
  context: TSESLint.RuleContext<string, readonly unknown[]>,
  settings = getSettings(context),
): boolean {
  const filename = relativeFilename(context);
  return (
    filename !== undefined &&
    settings.rootRoute.some((pattern) => matchesPattern(filename, pattern))
  );
}

export function isRouteConfigFile(
  context: TSESLint.RuleContext<string, readonly unknown[]>,
  settings = getSettings(context),
): boolean {
  const filename = relativeFilename(context);
  return (
    filename !== undefined &&
    settings.routeConfig.some((pattern) => matchesPattern(filename, pattern))
  );
}

export function isFrameworkConfigFile(
  context: TSESLint.RuleContext<string, readonly unknown[]>,
  settings = getSettings(context),
): boolean {
  const filename = relativeFilename(context);
  return (
    filename !== undefined &&
    settings.frameworkConfig.some((pattern) => matchesPattern(filename, pattern))
  );
}

function hasGeneratedRouteTypeImport(program: TSESTree.Program): boolean {
  return program.body.some((statement) => {
    if (statement.type !== "ImportDeclaration") return false;
    const source = statement.source.value;
    return typeof source === "string" && /(?:^|\/)\+types(?:\/|$)/.test(source);
  });
}

export function isLikelyRouteModule(
  context: TSESLint.RuleContext<string, readonly unknown[]>,
  program: TSESTree.Program,
  settings = getSettings(context),
): boolean {
  if (isRootRouteFile(context, settings)) return true;

  const filename = relativeFilename(context);
  if (
    filename !== undefined &&
    settings.routeModuleFiles.some((pattern) => matchesPattern(filename, pattern))
  ) {
    // React Router treats `.server`/`.client` files as shared graph modules,
    // not route modules, and common file-route conventions use a `+` prefix
    // for colocated helpers. A broad `app/routes/**/*` default must not turn
    // those support files into route exports.
    const segments = filename.split("/");
    const basename = segments.at(-1) ?? "";
    if (
      /\.(?:server|client)\.(?:js|jsx|ts|tsx|mjs|cjs|mts|cts)$/.test(basename) ||
      segments.some((segment) => segment.startsWith("+"))
    ) {
      return false;
    }
    return true;
  }

  return hasGeneratedRouteTypeImport(program);
}

export { DEFAULT_SETTINGS };
