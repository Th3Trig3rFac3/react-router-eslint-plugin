import type { TSESTree } from "@typescript-eslint/utils";

import { findLocalDeclaration, functionFromDeclaration, unwrap } from "../utils/ast.js";
import { createRule } from "../utils/create-rule.js";
import { getExport } from "../utils/exports.js";
import { getRouteModuleExports } from "../utils/route-module.js";
import { matchesAnyPattern, relativeFilename } from "../utils/settings.js";

type Options = [
  {
    allow?: string[];
    allowFiles?: string[];
  }?,
];

function isFalse(node: TSESTree.Node | null): boolean {
  const expression = node ? unwrap(node) : undefined;
  return expression?.type === "Literal" && expression.value === false;
}

function isAlwaysFalse(
  node: NonNullable<ReturnType<typeof functionFromDeclaration>>,
): boolean {
  if (node.body.type !== "BlockStatement") return isFalse(node.body);
  const statements = node.body.body.filter(
    (statement) => statement.type !== "EmptyStatement",
  );
  return (
    statements.length === 1 &&
    statements[0]?.type === "ReturnStatement" &&
    isFalse(statements[0].argument)
  );
}

export default createRule<Options, "alwaysFalse">({
  name: "safe-should-revalidate",
  meta: {
    type: "problem",
    docs: {
      description:
        "disallow trivially unconditional shouldRevalidate implementations that always return false",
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
          allowFiles: {
            type: "array",
            items: { type: "string" },
            uniqueItems: true,
          },
        },
        additionalProperties: false,
      },
    ],
    messages: {
      alwaysFalse:
        "This shouldRevalidate implementation always returns false, which can leave route data stale. Return defaultShouldRevalidate or explicitly allow this intentional policy.",
    },
  },
  defaultOptions: [{}],
  create(context) {
    return {
      Program(program: TSESTree.Program) {
        const exports = getRouteModuleExports(context, program);
        const shouldRevalidate = exports && getExport(exports, "shouldRevalidate");
        if (!shouldRevalidate) return;

        const options = context.options[0] ?? {};
        const filename = relativeFilename(context);
        const allowFiles = [...(options.allow ?? []), ...(options.allowFiles ?? [])];
        if (matchesAnyPattern(filename, allowFiles)) {
          return;
        }

        const functionNode = functionFromDeclaration(
          shouldRevalidate.declaration ??
            findLocalDeclaration(program, shouldRevalidate.localName),
        );
        if (!functionNode || !isAlwaysFalse(functionNode)) return;

        context.report({ node: shouldRevalidate.node, messageId: "alwaysFalse" });
      },
    };
  },
});
