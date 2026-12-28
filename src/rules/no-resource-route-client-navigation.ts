import type { TSESLint, TSESTree } from "@typescript-eslint/utils";

import {
  isTruthyJsxAttribute,
  jsxAttribute,
  jsxStringAttribute,
  jsxTagName,
  propertyName,
  staticString,
} from "../utils/ast.js";
import { createRule } from "../utils/create-rule.js";
import { getRouteModuleExports } from "../utils/route-module.js";
import { getSettings, matchesUrlPattern } from "../utils/settings.js";

type Options = [
  {
    resourceRoutes?: string[];
    allow?: string[];
  }?,
];

function callTarget(node: TSESTree.CallExpression): string | undefined {
  const callee = node.callee;
  if (callee.type === "Identifier" && callee.name === "navigate") {
    return staticString(node.arguments[0] as TSESTree.Node | undefined);
  }
  if (
    callee.type === "MemberExpression" &&
    propertyName(callee.property) === "navigate"
  ) {
    return staticString(node.arguments[0] as TSESTree.Node | undefined);
  }
  return undefined;
}

function isFalseLiteralAttribute(attribute: TSESTree.JSXAttribute): boolean {
  if (!attribute.value) return false;
  if (attribute.value.type === "Literal") return attribute.value.value === false;
  if (attribute.value.type === "JSXExpressionContainer") {
    const expression = attribute.value.expression;
    return expression.type === "Literal" && expression.value === false;
  }
  return false;
}

export default createRule<Options, "clientNavigation" | "addReloadDocument">({
  name: "no-resource-route-client-navigation",
  meta: {
    type: "problem",
    hasSuggestions: true,
    docs: {
      description:
        "require document navigation when Link or navigate targets a known resource route",
      recommended: false,
    },
    schema: [
      {
        type: "object",
        properties: {
          resourceRoutes: { type: "array", items: { type: "string" }, uniqueItems: true },
          allow: { type: "array", items: { type: "string" }, uniqueItems: true },
        },
        additionalProperties: false,
      },
    ],
    messages: {
      clientNavigation:
        "This client-side navigation targets the resource route '{{target}}'. Use an HTML anchor or Link with reloadDocument so the resource is requested as a document instead of being treated as route data.",
      addReloadDocument: "Add reloadDocument to perform a full document request.",
    },
  },
  defaultOptions: [{}],
  create(context) {
    const options = context.options[0] ?? {};
    const resourceRoutes =
      options.resourceRoutes ?? getSettings(context).resourceRoutePaths;
    const allowed = options.allow ?? [];
    let active = false;

    function isResourceTarget(target: string): boolean {
      return (
        resourceRoutes.some((pattern) => matchesUrlPattern(target, pattern)) &&
        !allowed.some((pattern) => matchesUrlPattern(target, pattern))
      );
    }

    return {
      Program(program: TSESTree.Program) {
        active =
          Boolean(getRouteModuleExports(context, program)) && resourceRoutes.length > 0;
      },
      JSXOpeningElement(node: TSESTree.JSXOpeningElement) {
        if (!active) return;
        const name = jsxTagName(node.name);
        if (name !== "Link" && name !== "NavLink") return;
        const reloadAttr = jsxAttribute(node, "reloadDocument");
        if (isTruthyJsxAttribute(reloadAttr)) return;
        const target = jsxStringAttribute(node, "to");
        if (!target || !isResourceTarget(target)) return;
        const suggest: TSESLint.ReportSuggestionArray<"addReloadDocument"> | undefined =
          !reloadAttr || isFalseLiteralAttribute(reloadAttr)
            ? [
                {
                  messageId: "addReloadDocument",
                  fix: (fixer) =>
                    reloadAttr
                      ? fixer.replaceText(reloadAttr, "reloadDocument")
                      : fixer.insertTextAfter(node.name, " reloadDocument"),
                },
              ]
            : undefined;
        context.report({
          node,
          messageId: "clientNavigation",
          data: { target },
          suggest,
        });
      },
      CallExpression(node: TSESTree.CallExpression) {
        if (!active) return;
        const target = callTarget(node);
        if (!target || !isResourceTarget(target)) return;
        context.report({
          node,
          messageId: "clientNavigation",
          data: { target },
        });
      },
    };
  },
});
