import type { TSESLint, TSESTree } from "@typescript-eslint/utils";

import { closestMatch } from "../utils/ast.js";
import { createRule } from "../utils/create-rule.js";
import { exportedNames } from "../utils/exports.js";
import { getRouteModuleExports } from "../utils/route-module.js";
import type { ExportInfo } from "../types.js";

type Options = [
  {
    allow?: string[];
  }?,
];

const OFFICIAL_EXPORTS = new Set([
  "default",
  "middleware",
  "clientMiddleware",
  "loader",
  "clientLoader",
  "action",
  "clientAction",
  "ErrorBoundary",
  "HydrateFallback",
  "Layout",
  "ServerAction",
  "ServerComponent",
  "ServerErrorBoundary",
  "ServerHeaders",
  "ServerHydrateFallback",
  "ServerLayout",
  "ServerLoader",
  "ServerMiddleware",
  "clientHeaders",
  "clientMeta",
  "headers",
  "handle",
  "links",
  "meta",
  "shouldRevalidate",
]);

function hasInternalReferences(scope: TSESLint.Scope.Scope, name: string): boolean {
  const variable =
    scope.set.get(name) ??
    scope.childScopes.find((child) => child.type === "module")?.set.get(name);
  if (!variable) return false;
  return variable.references.some((ref) => !ref.init);
}

function createRenameSuggestion(
  scope: TSESLint.Scope.Scope,
  info: ExportInfo,
  name: string,
  candidate: string,
): TSESLint.ReportSuggestionArray<"renameExport"> | undefined {
  if (info.node.type === "ExportSpecifier") {
    const specifier = info.node;
    if (
      specifier.local.type === "Identifier" &&
      specifier.exported.type === "Identifier" &&
      specifier.local.range[0] === specifier.exported.range[0]
    ) {
      return [
        {
          messageId: "renameExport",
          data: { name, candidate },
          fix: (fixer) => fixer.replaceText(specifier, `${name} as ${candidate}`),
        },
      ];
    }
    const replacement =
      specifier.exported.type === "Literal"
        ? `${specifier.exported.raw[0] ?? '"'}${candidate}${specifier.exported.raw[0] ?? '"'}`
        : candidate;
    return [
      {
        messageId: "renameExport",
        data: { name, candidate },
        fix: (fixer) => fixer.replaceText(specifier.exported, replacement),
      },
    ];
  }

  const declaration = info.declaration;
  if (
    declaration &&
    (declaration.type === "VariableDeclarator" ||
      declaration.type === "FunctionDeclaration" ||
      declaration.type === "ClassDeclaration") &&
    declaration.id?.type === "Identifier" &&
    !hasInternalReferences(scope, declaration.id.name)
  ) {
    const idNode = declaration.id;
    return [
      {
        messageId: "renameExport",
        data: { name, candidate },
        fix: (fixer) => fixer.replaceText(idNode, candidate),
      },
    ];
  }

  return undefined;
}

export default createRule<Options, "invalidExport" | "renameExport">({
  name: "no-invalid-route-exports",
  meta: {
    type: "problem",
    hasSuggestions: true,
    docs: {
      description: "disallow misspelled or unsupported route-module exports",
      recommended: false,
    },
    schema: [
      {
        type: "object",
        properties: {
          allow: {
            type: "array",
            items: { type: "string" },
            uniqueItems: true,
          },
        },
        additionalProperties: false,
      },
    ],
    messages: {
      invalidExport:
        "{{name}} is not a recognized React Router route-module export. Check its spelling or add it to this rule's allow option if it is provided by an integration.",
      renameExport: "Rename export '{{name}}' to '{{candidate}}'.",
    },
  },
  defaultOptions: [{}],
  create(context) {
    return {
      Program(program: TSESTree.Program) {
        const routeExports = getRouteModuleExports(context, program);
        if (!routeExports || routeExports.hasExportAll) return;

        const allowed = new Set([
          ...OFFICIAL_EXPORTS,
          ...(context.options[0]?.allow ?? []),
        ]);
        const currentExports = new Set(exportedNames(routeExports));
        const renameCandidates = [...allowed].filter(
          (candidate) => candidate !== "default" && !currentExports.has(candidate),
        );
        const topLevelScope = context.sourceCode.getScope(program);

        for (const name of currentExports) {
          if (allowed.has(name) || name.startsWith("unstable_")) continue;
          const info =
            name === "default" ? routeExports.default : routeExports.named.get(name);
          if (!info) continue;
          const candidate = closestMatch(name, renameCandidates);
          const suggest = candidate
            ? createRenameSuggestion(topLevelScope, info, name, candidate)
            : undefined;
          context.report({
            node: info.node,
            messageId: "invalidExport",
            data: { name },
            suggest,
          });
        }
      },
    };
  },
});
