import type { TSESLint, TSESTree } from "@typescript-eslint/utils";

import { createRule } from "../utils/create-rule.js";
import { getRouteModuleExports } from "../utils/route-module.js";
import {
  getMiddlewareFunctions,
  getNextParameterName,
  isDirectNextCall,
  walkMiddlewareBody,
} from "../utils/middleware.js";

type Options = [];

function standaloneNextStatement(
  call: TSESTree.CallExpression,
): TSESTree.ExpressionStatement | undefined {
  const parent = call.parent;
  if (parent?.type === "ExpressionStatement") return parent;
  if (
    parent?.type === "AwaitExpression" &&
    parent.parent?.type === "ExpressionStatement"
  ) {
    return parent.parent;
  }
  return undefined;
}

export default createRule<Options, "multipleNext" | "removeDuplicateNext">({
  name: "no-multiple-middleware-next",
  meta: {
    type: "problem",
    hasSuggestions: true,
    docs: {
      description:
        "disallow statically provable repeated calls to next in a middleware invocation",
      recommended: false,
    },
    schema: [],
    messages: {
      multipleNext:
        "This {{middlewareName}} function calls next() more than once on the same unconditional path. React Router permits one next() call per middleware invocation; combine the work around one call or remove the duplicate.",
      removeDuplicateNext: "Remove this duplicate next() call.",
    },
  },
  defaultOptions: [],
  create(context) {
    return {
      Program(program: TSESTree.Program) {
        const routeExports = getRouteModuleExports(context, program);
        if (!routeExports) return;

        for (const middlewareName of ["middleware", "clientMiddleware"] as const) {
          const functions = getMiddlewareFunctions(program, routeExports, middlewareName);
          for (const fn of functions) {
            const nextName = getNextParameterName(fn);
            if (!nextName) continue;

            const unconditionalCalls: TSESTree.CallExpression[] = [];
            walkMiddlewareBody(fn, (node, uncertain) => {
              if (!uncertain && isDirectNextCall(node, nextName)) {
                unconditionalCalls.push(node);
              }
            });

            for (const call of unconditionalCalls.slice(1)) {
              const statement = standaloneNextStatement(call);
              const suggest:
                TSESLint.ReportSuggestionArray<"removeDuplicateNext"> | undefined =
                statement
                  ? [
                      {
                        messageId: "removeDuplicateNext",
                        fix(fixer) {
                          const before = context.sourceCode.getTokenBefore(statement);
                          if (before) {
                            const gap = context.sourceCode.text.slice(
                              before.range[1],
                              statement.range[0],
                            );
                            if (/^[ \t]*(?:\r?\n[ \t]*)?$/u.test(gap)) {
                              return fixer.removeRange([
                                before.range[1],
                                statement.range[1],
                              ]);
                            }
                          }
                          return fixer.remove(statement);
                        },
                      },
                    ]
                  : undefined;

              context.report({
                node: call,
                messageId: "multipleNext",
                data: { middlewareName },
                suggest,
              });
            }
          }
        }
      },
    };
  },
});
