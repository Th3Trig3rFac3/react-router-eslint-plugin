import type { TSESTree } from "@typescript-eslint/utils";

import {
  collectReturnAndThrowStatements,
  functionFromDeclaration,
  unwrap,
} from "../utils/ast.js";
import { createRule } from "../utils/create-rule.js";
import { getExport } from "../utils/exports.js";
import { getRouteModuleExports } from "../utils/route-module.js";
import { matchesAnyPattern, relativeFilename } from "../utils/settings.js";

type Options = [
  {
    allowData?: boolean;
    files?: string[];
    allowFiles?: string[];
  }?,
];

function unwrapWithAwait(node: TSESTree.Node): TSESTree.Node {
  const expression = unwrap(node);
  if (expression.type === "AwaitExpression") return unwrapWithAwait(expression.argument);
  return expression;
}

function isResponseExpression(node: TSESTree.Node, allowData: boolean): boolean {
  const expression = unwrapWithAwait(node);

  if (
    expression.type === "NewExpression" &&
    expression.callee.type === "Identifier" &&
    expression.callee.name === "Response"
  ) {
    return true;
  }

  if (expression.type !== "CallExpression") return false;
  const callee = expression.callee;
  if (callee.type !== "Identifier") return false;
  return (
    callee.name === "redirect" ||
    callee.name === "redirectDocument" ||
    callee.name === "replace" ||
    (allowData && callee.name === "data")
  );
}

export const resourceRouteReturnsResponseRule = createRule<Options, "missingResponse">({
  name: "resource-route-returns-response",
  meta: {
    type: "problem",
    docs: {
      description:
        "require explicitly scoped resource-route handlers to return a Response",
      recommended: false,
    },
    schema: [
      {
        type: "object",
        properties: {
          allowData: { type: "boolean" },
          files: {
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
      missingResponse:
        "This resource-route {{handler}} must return or throw a Response on every statically understood path. Use new Response(...), redirect(...), or enable allowData for fetcher/form-facing routes.",
    },
  },
  defaultOptions: [{}],
  create(context) {
    return {
      Program(program: TSESTree.Program) {
        const routeExports = getRouteModuleExports(context, program);
        if (!routeExports || routeExports.default) return;

        const filename = relativeFilename(context);
        const options = context.options[0] ?? {};
        if (
          (options.files && !matchesAnyPattern(filename, options.files)) ||
          matchesAnyPattern(filename, options.allowFiles)
        ) {
          return;
        }
        const allowData = context.options[0]?.allowData ?? false;
        for (const handlerName of ["loader", "action", "clientLoader", "clientAction"]) {
          const handler = getExport(routeExports, handlerName);
          if (!handler) continue;
          const functionNode = functionFromDeclaration(handler.declaration);
          if (!functionNode) continue;

          const { returns, throws } = collectReturnAndThrowStatements(functionNode);

          const invalidReturn = returns.find(
            (statement) =>
              statement.argument === null ||
              !isResponseExpression(statement.argument, allowData),
          );
          const invalidThrow = throws.find(
            (statement) => !isResponseExpression(statement.argument, allowData),
          );

          if (
            invalidReturn ||
            invalidThrow ||
            (returns.length === 0 && throws.length === 0)
          ) {
            context.report({
              node: invalidReturn ?? invalidThrow ?? functionNode,
              messageId: "missingResponse",
              data: { handler: handlerName },
            });
          }
        }
      },
    };
  },
});

export default resourceRouteReturnsResponseRule;
