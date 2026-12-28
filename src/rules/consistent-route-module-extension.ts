import path from "node:path";

import type { TSESLint, TSESTree } from "@typescript-eslint/utils";

import { createRule } from "../utils/create-rule.js";
import { resolveRouteModule } from "../utils/path-resolution.js";
import { analyzeRouteConfig } from "../utils/route-config.js";
import { getSettings, isRouteConfigFile } from "../utils/settings.js";

type Options = [
  {
    mode?: "always" | "never";
    extension?: string;
  }?,
];

function createExtensionFix(
  context: TSESLint.RuleContext<"inconsistentExtension", Options>,
  fileNode: TSESTree.Node,
  modulePath: string,
  extension: string,
  mode: "always" | "never",
  configuredExtension: string | undefined,
  extensions: string[],
): TSESLint.ReportFixFunction | undefined {
  if (fileNode.type !== "Literal" || typeof fileNode.value !== "string") return undefined;
  if (modulePath.includes("?") || modulePath.includes("#")) return undefined;
  const raw = fileNode.raw;
  const quote = raw[0];
  if ((quote !== '"' && quote !== "'") || !raw.endsWith(quote)) return undefined;

  if (mode === "never") {
    const stripped = modulePath.slice(0, -extension.length);
    if (!stripped || stripped.endsWith("/") || !raw.endsWith(`${extension}${quote}`)) {
      return undefined;
    }
    const original = resolveRouteModule(context, modulePath);
    const withoutExt = resolveRouteModule(context, stripped);
    if (original.absolutePath && withoutExt.absolutePath !== original.absolutePath) {
      return undefined;
    }
    if (!original.absolutePath && withoutExt.absolutePath) return undefined;
    const replacement = `${raw.slice(0, -(extension.length + 1))}${quote}`;
    return (fixer) => fixer.replaceText(fileNode, replacement);
  }

  // Only append an extension when the path is currently extensionless (or
  // unrecognized) and resolves to a real file whose extension satisfies policy.
  if (extensions.includes(extension)) return undefined;
  const resolved = resolveRouteModule(context, modulePath);
  if (!resolved.absolutePath) return undefined;
  const resolvedExt = path.extname(resolved.absolutePath);
  const matchesPolicy = configuredExtension
    ? resolvedExt === configuredExtension
    : extensions.includes(resolvedExt);
  if (!matchesPolicy || !resolvedExt) return undefined;
  const replacement = `${raw.slice(0, -1)}${resolvedExt}${quote}`;
  return (fixer) => fixer.replaceText(fileNode, replacement);
}

export default createRule<Options, "inconsistentExtension">({
  name: "consistent-route-module-extension",
  meta: {
    type: "suggestion",
    fixable: "code",
    docs: {
      description: "enforce a configured extension style for static route-module paths",
      recommended: false,
    },
    schema: [
      {
        type: "object",
        properties: {
          mode: { type: "string", enum: ["always", "never"] },
          extension: { type: "string", pattern: "^\\.[A-Za-z0-9]+$" },
        },
        additionalProperties: false,
      },
    ],
    messages: {
      inconsistentExtension:
        "Route module '{{modulePath}}' does not follow the configured {{mode}} extension policy{{extension}}.",
    },
  },
  defaultOptions: [{}],
  create(context) {
    return {
      Program(program: TSESTree.Program) {
        if (!isRouteConfigFile(context)) return;
        const options = context.options[0] ?? {};
        const mode = options.mode;
        if (!mode) return;
        const configuredExtension = options.extension;
        const extensions = getSettings(context).extensions;
        for (const entry of analyzeRouteConfig(program).entries) {
          if (!entry.file || !entry.fileNode) continue;
          const extension = path.extname(entry.file);
          const hasRecognizedExtension = extensions.includes(extension);
          const valid =
            mode === "never"
              ? !hasRecognizedExtension
              : configuredExtension
                ? extension === configuredExtension
                : hasRecognizedExtension;
          if (valid) continue;
          const fix = createExtensionFix(
            context,
            entry.fileNode,
            entry.file,
            extension,
            mode,
            configuredExtension,
            extensions,
          );
          context.report({
            node: entry.fileNode,
            messageId: "inconsistentExtension",
            data: {
              modulePath: entry.file,
              mode,
              extension: configuredExtension ? ` (${configuredExtension})` : "",
            },
            fix,
          });
        }
      },
    };
  },
});
