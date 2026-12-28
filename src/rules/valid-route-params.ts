import type { TSESLint, TSESTree } from "@typescript-eslint/utils";

import {
  closestMatch,
  findLocalDeclaration,
  functionFromDeclaration,
  propertyName,
  walkFunctionBody,
} from "../utils/ast.js";
import { createRule } from "../utils/create-rule.js";
import { getExport } from "../utils/exports.js";
import { routeParameterNames } from "../utils/route-config.js";
import { getRouteModuleExports } from "../utils/route-module.js";
import { getSettings } from "../utils/settings.js";

type Options = [
  {
    routePath?: string | string[];
    parentPaths?: string[];
  }?,
];

function patternProperty(
  property: TSESTree.ObjectPatternProperty,
): { name: string; value: TSESTree.Node } | undefined {
  const name = propertyName(property.key);
  if (!name) return undefined;
  return { name, value: property.value as TSESTree.Node };
}

interface DestructuredParam {
  node: TSESTree.Node;
  name: string;
  property: TSESTree.ObjectPatternProperty;
}

function collectParamsBindings(parameter: TSESTree.Parameter): {
  paramsNames: Set<string>;
  argsNames: Set<string>;
  destructured: DestructuredParam[];
} {
  const paramsNames = new Set<string>();
  const argsNames = new Set<string>();
  const destructured: DestructuredParam[] = [];
  if (parameter.type === "Identifier") {
    argsNames.add(parameter.name);
    return { paramsNames, argsNames, destructured };
  }
  if (parameter.type !== "ObjectPattern") {
    return { paramsNames, argsNames, destructured };
  }
  for (const item of parameter.properties) {
    if (item.type !== "Property") continue;
    const entry = patternProperty(item);
    if (!entry || entry.name !== "params") continue;
    if (entry.value.type === "Identifier") {
      paramsNames.add(entry.value.name);
    } else if (entry.value.type === "ObjectPattern") {
      for (const nested of entry.value.properties) {
        if (nested.type !== "Property") continue;
        const nestedName = propertyName(nested.key);
        if (nestedName) {
          destructured.push({ node: nested.key, name: nestedName, property: nested });
        }
      }
    }
  }
  return { paramsNames, argsNames, destructured };
}

function declaredParameterNames(paths: string[]): Set<string> {
  return new Set(paths.flatMap((path) => routeParameterNames(path)));
}

export default createRule<Options, "invalidRouteParam" | "replaceParam">({
  name: "valid-route-params",
  meta: {
    type: "problem",
    hasSuggestions: true,
    docs: {
      description:
        "require direct route-parameter reads in loaders and actions to match a configured route path",
      recommended: false,
    },
    schema: [
      {
        type: "object",
        properties: {
          routePath: {
            anyOf: [
              { type: "string" },
              {
                type: "array",
                items: { type: "string" },
                minItems: 1,
                uniqueItems: true,
              },
            ],
          },
          parentPaths: { type: "array", items: { type: "string" }, uniqueItems: true },
        },
        additionalProperties: false,
      },
    ],
    messages: {
      invalidRouteParam:
        "Parameter '{{name}}' is read from this route module, but the configured route path declares {{declared}}. Check the path spelling or use the parameter from the matching parent route.",
      replaceParam: "Replace parameter '{{name}}' with '{{candidate}}'.",
    },
  },
  defaultOptions: [{}],
  create(context) {
    return {
      Program(program: TSESTree.Program) {
        const routeExports = getRouteModuleExports(context, program);
        if (!routeExports) return;
        const options = context.options[0] ?? {};
        const configured = options.routePath ?? getSettings(context).routePaths;
        const routePaths = Array.isArray(configured) ? configured : [configured];
        if (routePaths.length === 0) return;
        const declared = declaredParameterNames([
          ...routePaths,
          ...(options.parentPaths ?? []),
        ]);
        const candidates = [...declared].filter((name) => name !== "*");
        const declaredText =
          [...declared].map((name) => `'${name}'`).join(", ") || "none";

        for (const handlerName of ["loader", "action", "clientLoader", "clientAction"]) {
          const info = getExport(routeExports, handlerName);
          if (!info) continue;
          const fn = functionFromDeclaration(
            info.declaration ?? findLocalDeclaration(program, info.localName),
          );
          if (!fn || fn.params.length === 0) continue;
          const bindings = collectParamsBindings(fn.params[0]!);
          const reported = new Set<string>();
          const reportName = (
            name: string,
            node: TSESTree.Node,
            property?: TSESTree.ObjectPatternProperty,
          ): void => {
            if (declared.has(name) || name === "*") return;
            const key = `${name}:${node.range?.[0] ?? node.loc.start.line}`;
            if (reported.has(key)) return;
            reported.add(key);

            const candidate = closestMatch(name, candidates);
            let suggest: TSESLint.ReportSuggestionArray<"replaceParam"> | undefined;
            if (candidate) {
              if (property) {
                if (property.shorthand && property.value.type === "Identifier") {
                  suggest = [
                    {
                      messageId: "replaceParam",
                      data: { name, candidate },
                      fix: (fixer) =>
                        fixer.replaceText(property, `${candidate}: ${name}`),
                    },
                  ];
                } else if (!property.computed) {
                  const replacement =
                    property.key.type === "Literal"
                      ? `${property.key.raw[0] ?? '"'}${candidate}${property.key.raw[0] ?? '"'}`
                      : candidate;
                  suggest = [
                    {
                      messageId: "replaceParam",
                      data: { name, candidate },
                      fix: (fixer) => fixer.replaceText(property.key, replacement),
                    },
                  ];
                }
              } else {
                suggest = [
                  {
                    messageId: "replaceParam",
                    data: { name, candidate },
                    fix: (fixer) => fixer.replaceText(node, candidate),
                  },
                ];
              }
            }

            context.report({
              node,
              messageId: "invalidRouteParam",
              data: { name, declared: declaredText },
              suggest,
            });
          };

          for (const item of bindings.destructured) {
            reportName(item.name, item.node, item.property);
          }
          walkFunctionBody(fn.body, (node) => {
            if (node.type !== "MemberExpression" || node.computed) return;
            const name = propertyName(node.property);
            if (!name) return;
            const object = node.object;
            if (object.type === "Identifier" && bindings.paramsNames.has(object.name)) {
              reportName(name, node.property);
              return;
            }
            if (
              object.type === "MemberExpression" &&
              !object.computed &&
              object.object.type === "Identifier" &&
              bindings.argsNames.has(object.object.name) &&
              propertyName(object.property) === "params"
            ) {
              reportName(name, node.property);
            }
          });
        }
      },
    };
  },
});
