import type { TSESTree } from "@typescript-eslint/utils";

import { jsxAttribute, jsxStringAttribute, jsxTagName } from "../utils/ast.js";
import { createRule } from "../utils/create-rule.js";
import { getRouteModuleExports } from "../utils/route-module.js";

type Options = [
  {
    actionPaths?: string[];
    allowGetActions?: boolean | string[];
    components?: string[];
  }?,
];

function normalizePath(value: string): string {
  const normalized = value.replaceAll("\\", "/");
  if (normalized === "." || normalized === "./") return "/";
  return normalized.startsWith("/") ? normalized : `/${normalized}`;
}

function isTargetedAction(
  actionPaths: string[],
  target: string | undefined,
  currentFileHasAction: boolean,
): boolean {
  if (target === undefined || target === "" || target === "." || target === "./") {
    return currentFileHasAction;
  }
  const normalized = normalizePath(target.split(/[?#]/u, 1)[0] ?? target);
  return actionPaths.some((path) => normalizePath(path) === normalized);
}

export default createRule<Options, "missingMethod" | "addPostMethod">({
  name: "no-action-form-default-method",
  meta: {
    type: "problem",
    hasSuggestions: true,
    docs: {
      description:
        "require a method on Forms that target a statically known action route",
      recommended: false,
    },
    schema: [
      {
        type: "object",
        properties: {
          actionPaths: {
            type: "array",
            items: { type: "string" },
            uniqueItems: true,
          },
          allowGetActions: {
            anyOf: [
              { type: "boolean" },
              { type: "array", items: { type: "string" }, uniqueItems: true },
            ],
          },
          components: {
            type: "array",
            items: { type: "string" },
            uniqueItems: true,
          },
        },
        additionalProperties: false,
      },
    ],
    messages: {
      missingMethod:
        'This Form targets a route with an action but omits method, so the browser defaults to GET. Add method="post" (or another intentional method), or allow an intentional GET action.',
      addPostMethod: 'Add method="post" to submit via POST.',
    },
  },
  defaultOptions: [{}],
  create(context) {
    return {
      JSXOpeningElement(node: TSESTree.JSXOpeningElement) {
        const program = context.sourceCode.ast;
        const routeExports = getRouteModuleExports(context, program);
        if (!routeExports) return;
        const options = context.options[0] ?? {};
        const actionPaths = options.actionPaths ?? [];
        const allowGetActions = options.allowGetActions;
        if (allowGetActions === true) return;

        const name = jsxTagName(node.name);
        if (!name || !(options.components ?? ["Form"]).includes(name)) return;
        if (jsxAttribute(node, "method")) return;

        const action = jsxStringAttribute(node, "action");
        const hasCurrentAction = routeExports.named.has("action");
        if (!isTargetedAction(actionPaths, action, hasCurrentAction)) return;

        if (
          Array.isArray(allowGetActions) &&
          action !== undefined &&
          allowGetActions.some((pattern) => pattern === action)
        ) {
          return;
        }

        context.report({
          node,
          messageId: "missingMethod",
          suggest: [
            {
              messageId: "addPostMethod",
              fix: (fixer) => fixer.insertTextAfter(node.name, ' method="post"'),
            },
          ],
        });
      },
    };
  },
});
