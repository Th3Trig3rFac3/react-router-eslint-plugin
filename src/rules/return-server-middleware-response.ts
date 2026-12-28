import type { TSESLint, TSESTree } from "@typescript-eslint/utils";

import { unwrap } from "../utils/ast.js";
import { createRule } from "../utils/create-rule.js";
import {
  getMiddlewareFunctions,
  getNextParameterName,
  isDirectNextCall,
} from "../utils/middleware.js";
import { getRouteModuleExports } from "../utils/route-module.js";

type Options = [];

function nextCallFromExpression(
  node: TSESTree.Node | undefined,
  nextName: string,
): TSESTree.CallExpression | undefined {
  if (!node) return undefined;
  const expression = unwrap(node);
  if (isDirectNextCall(expression, nextName)) return expression;
  if (expression.type === "AwaitExpression") {
    return nextCallFromExpression(expression.argument, nextName);
  }
  return undefined;
}

function isUndefinedExpression(node: TSESTree.Node | null): boolean {
  if (!node) return true;
  const expression = unwrap(node);
  return expression.type === "Identifier" && expression.name === "undefined";
}

function hasResponseReturn(statements: TSESTree.Statement[]): boolean {
  return statements.some(
    (statement) =>
      statement.type === "ReturnStatement" && !isUndefinedExpression(statement.argument),
  );
}

export default createRule<Options, "discardedNextResponse" | "returnNextResponse">({
  name: "return-server-middleware-response",
  meta: {
    type: "problem",
    hasSuggestions: true,
    docs: {
      description:
        "require server middleware that calls next to return the downstream response",
      recommended: false,
    },
    schema: [],
    messages: {
      discardedNextResponse:
        "This server middleware calls next() but reaches the end without returning its response. Return the value from next() (or an intentionally replaced Response) so downstream status, headers, and body are preserved.",
      returnNextResponse: "Return the downstream response from next().",
    },
  },
  defaultOptions: [],
  create(context) {
    return {
      Program(program: TSESTree.Program) {
        const routeExports = getRouteModuleExports(context, program);
        if (!routeExports) return;

        for (const fn of getMiddlewareFunctions(program, routeExports, "middleware")) {
          const nextName = getNextParameterName(fn);
          if (!nextName || fn.body.type !== "BlockStatement") continue;
          const statements = fn.body.body;
          if (hasResponseReturn(statements)) continue;

          const capturedIdentifiers: string[] = [];
          const nextStatements = statements.flatMap((statement) => {
            if (statement.type === "ExpressionStatement") {
              const call = nextCallFromExpression(statement.expression, nextName);
              return call ? [call] : [];
            }
            if (statement.type === "VariableDeclaration") {
              return statement.declarations.flatMap((declaration) => {
                const call = nextCallFromExpression(
                  declaration.init ?? undefined,
                  nextName,
                );
                if (
                  call &&
                  statement.kind !== "var" &&
                  declaration.id.type === "Identifier"
                ) {
                  capturedIdentifiers.push(declaration.id.name);
                }
                return call ? [call] : [];
              });
            }
            return [];
          });
          if (nextStatements.length === 0) continue;

          const last = statements.at(-1);
          if (
            !last ||
            last.type !== "ReturnStatement" ||
            isUndefinedExpression(last.argument)
          ) {
            let suggest: TSESLint.ReportSuggestionArray<"returnNextResponse"> | undefined;
            if (nextStatements.length === 1 && last) {
              if (
                last.type === "ExpressionStatement" &&
                nextCallFromExpression(last.expression, nextName)
              ) {
                suggest = [
                  {
                    messageId: "returnNextResponse",
                    fix: (fixer) => fixer.insertTextBefore(last, "return "),
                  },
                ];
              } else if (capturedIdentifiers.length === 1) {
                const responseName = capturedIdentifiers[0]!;
                if (last.type === "ReturnStatement") {
                  suggest = [
                    {
                      messageId: "returnNextResponse",
                      fix: (fixer) =>
                        last.argument
                          ? fixer.replaceText(last.argument, responseName)
                          : fixer.replaceText(last, `return ${responseName};`),
                    },
                  ];
                } else {
                  const singleLine = fn.body.loc.start.line === fn.body.loc.end.line;
                  const lineText =
                    context.sourceCode.lines[last.loc.start.line - 1] ?? "";
                  const indent = /^(\s*)/u.exec(lineText)?.[1] ?? "";
                  const insertText = singleLine
                    ? ` return ${responseName};`
                    : `\n${indent}return ${responseName};`;
                  suggest = [
                    {
                      messageId: "returnNextResponse",
                      fix: (fixer) => fixer.insertTextAfter(last, insertText),
                    },
                  ];
                }
              }
            }

            context.report({
              node: last ?? fn,
              messageId: "discardedNextResponse",
              suggest,
            });
          }
        }
      },
    };
  },
});
