import type { TSESTree } from "@typescript-eslint/utils";

import { findLocalDeclaration, walkNode } from "../utils/ast.js";
import { createRule } from "../utils/create-rule.js";
import { getExport } from "../utils/exports.js";
import { getRouteModuleExports } from "../utils/route-module.js";

type Options = [
  {
    allow?: string[];
  }?,
];

function collectPatternIdentifiers(node: TSESTree.Node, names: Set<string>): void {
  if (node.type === "Identifier") {
    names.add(node.name);
    return;
  }
  if (node.type === "AssignmentPattern") {
    collectPatternIdentifiers(node.left, names);
    return;
  }
  if (node.type === "RestElement") {
    collectPatternIdentifiers(node.argument, names);
    return;
  }
  if (node.type === "ArrayPattern") {
    for (const element of node.elements) {
      if (element) collectPatternIdentifiers(element, names);
    }
    return;
  }
  if (node.type === "ObjectPattern") {
    for (const property of node.properties) {
      if (property.type === "RestElement") {
        collectPatternIdentifiers(property.argument, names);
      } else {
        collectPatternIdentifiers(property.value, names);
      }
    }
  }
}

function collectMutatedIdentifiers(program: TSESTree.Program): Set<string> {
  const mutated = new Set<string>();
  walkNode(program, (node) => {
    if (node.type === "AssignmentExpression") {
      collectPatternIdentifiers(node.left, mutated);
    } else if (node.type === "UpdateExpression") {
      collectPatternIdentifiers(node.argument, mutated);
    } else if (
      (node.type === "ForInStatement" || node.type === "ForOfStatement") &&
      node.left.type !== "VariableDeclaration"
    ) {
      collectPatternIdentifiers(node.left, mutated);
    }
  });
  return mutated;
}

export default createRule<Options, "unsplittableState">({
  name: "splittable-route-module",
  meta: {
    type: "suggestion",
    fixable: "code",
    docs: {
      description:
        "disallow top-level mutable module state that can prevent client route exports from splitting cleanly",
      recommended: false,
    },
    schema: [
      {
        type: "object",
        properties: {
          allow: { type: "array", items: { type: "string" }, uniqueItems: true },
        },
        additionalProperties: false,
      },
    ],
    messages: {
      unsplittableState:
        "Top-level mutable binding '{{name}}' is shared by client route exports. Move request-independent state into a separate module or make the binding immutable so route modules can be split.",
    },
  },
  defaultOptions: [{}],
  create(context) {
    return {
      Program(program: TSESTree.Program) {
        const exports = getRouteModuleExports(context, program);
        if (
          !exports ||
          !(
            exports.default ||
            exports.named.has("clientLoader") ||
            exports.named.has("clientAction") ||
            exports.named.has("clientMiddleware") ||
            exports.named.has("HydrateFallback")
          )
        ) {
          return;
        }
        const allowed = new Set(context.options[0]?.allow ?? []);
        const clientUses = new Set<string>();
        for (const exportName of [
          "default",
          "clientLoader",
          "clientAction",
          "clientMiddleware",
          "HydrateFallback",
        ] as const) {
          const info = getExport(exports, exportName);
          if (!info) continue;
          const declaration =
            info.declaration ?? findLocalDeclaration(program, info.localName);
          if (!declaration) continue;
          walkNode(declaration, (node) => {
            if (node.type === "Identifier") clientUses.add(node.name);
          });
        }
        let mutated: Set<string> | undefined;
        const fixedDeclarations = new Set<TSESTree.VariableDeclaration>();
        for (const statement of program.body) {
          if (statement.type !== "VariableDeclaration" || statement.kind === "const")
            continue;
          for (const declaration of statement.declarations) {
            if (
              declaration.id.type !== "Identifier" ||
              allowed.has(declaration.id.name) ||
              !clientUses.has(declaration.id.name)
            )
              continue;

            let canConvertToConst = false;
            if (
              statement.kind === "let" &&
              !fixedDeclarations.has(statement) &&
              statement.declarations.every((item) => item.init !== null)
            ) {
              mutated ??= collectMutatedIdentifiers(program);
              const declaredNames = new Set<string>();
              for (const item of statement.declarations) {
                collectPatternIdentifiers(item.id, declaredNames);
              }
              canConvertToConst = [...declaredNames].every((name) => !mutated!.has(name));
            }

            const letToken = canConvertToConst
              ? context.sourceCode.getFirstToken(
                  statement,
                  (token) => token.type === "Keyword" && token.value === "let",
                )
              : null;
            if (letToken) fixedDeclarations.add(statement);

            context.report({
              node: declaration.id,
              messageId: "unsplittableState",
              data: { name: declaration.id.name },
              fix: letToken ? (fixer) => fixer.replaceText(letToken, "const") : undefined,
            });
          }
        }
      },
    };
  },
});
