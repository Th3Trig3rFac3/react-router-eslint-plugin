import type { TSESLint, TSESTree } from "@typescript-eslint/utils";

import { propertyName, walkNode } from "../utils/ast.js";
import { createRule } from "../utils/create-rule.js";

export interface DeprecatedApi {
  name: string;
  package?: string;
  replacement?: string;
}

type Options = [
  {
    apis?: DeprecatedApi[];
    allow?: string[];
  }?,
];

// Keep this table deliberately small. Entries are APIs with a documented
// migration path; additions should be made alongside a React Router release
// review rather than inferred from naming conventions.
const DEFAULT_APIS: DeprecatedApi[] = [
  { name: "json", package: "react-router", replacement: "data" },
  { name: "json", package: "react-router-dom", replacement: "data" },
];

const IDENTIFIER_PATTERN = /^[A-Za-z_$][A-Za-z0-9_$]*$/u;

function packageMatches(actual: string, expected: string | undefined): boolean {
  return expected === undefined
    ? /^react-router(?:$|-|\/)/u.test(actual)
    : actual === expected;
}

function findModuleVariable(
  scope: TSESLint.Scope.Scope,
  name: string,
): TSESLint.Scope.Variable | undefined {
  const direct = scope.set.get(name);
  if (direct) return direct;
  const moduleScope = scope.childScopes.find((child) => child.type === "module");
  return moduleScope?.set.get(name);
}

function isSafeToRenameReference(
  ref: TSESLint.Scope.Reference,
  replacement: string,
): boolean {
  if (!ref.isReadOnly()) return false;
  const identifier = ref.identifier;
  const parent = identifier.parent;
  if (parent?.type === "Property" && parent.shorthand && parent.value === identifier) {
    return false;
  }
  if (parent?.type === "ExportSpecifier") return false;
  // Avoid colliding with an existing binding in the reference's scope chain.
  let current: TSESLint.Scope.Scope | null = ref.from;
  while (current) {
    if (current.set.has(replacement)) return false;
    current = current.upper;
  }
  return true;
}

export default createRule<
  Options,
  "deprecatedApi" | "replaceNamespaceMember" | "aliasImport" | "renameImport"
>({
  name: "no-deprecated-react-router-api",
  meta: {
    type: "suggestion",
    hasSuggestions: true,
    docs: {
      description:
        "disallow React Router APIs listed in the maintained deprecation table and suggest their replacement",
      recommended: false,
    },
    schema: [
      {
        type: "object",
        properties: {
          apis: {
            type: "array",
            items: {
              type: "object",
              properties: {
                name: { type: "string" },
                package: { type: "string" },
                replacement: { type: "string" },
              },
              required: ["name"],
              additionalProperties: false,
            },
          },
          allow: { type: "array", items: { type: "string" }, uniqueItems: true },
        },
        additionalProperties: false,
      },
    ],
    messages: {
      deprecatedApi:
        "{{name}} from {{source}} is deprecated{{replacement}}. Use the documented replacement or update the React Router compatibility policy.",
      replaceNamespaceMember: "Replace '{{name}}' with '{{replacement}}'.",
      aliasImport: "Alias '{{replacement}}' as '{{name}}' to avoid updating call sites.",
      renameImport:
        "Replace '{{name}}' with '{{replacement}}' in this import and its references.",
    },
  },
  defaultOptions: [{}],
  create(context) {
    return {
      Program(program: TSESTree.Program) {
        const options = context.options[0] ?? {};
        const apis = [...DEFAULT_APIS, ...(options.apis ?? [])];
        const namespaces = new Map<string, string>();
        const topLevelScope = context.sourceCode.getScope(program);

        for (const statement of program.body) {
          if (statement.type !== "ImportDeclaration") continue;
          const source = statement.source.value;
          for (const specifier of statement.specifiers) {
            if (specifier.type === "ImportNamespaceSpecifier") {
              namespaces.set(specifier.local.name, source);
              continue;
            }
            if (specifier.type !== "ImportSpecifier") continue;
            const imported = propertyName(specifier.imported);
            if (!imported) continue;
            const entry = apis.find(
              (api) =>
                api.name === imported &&
                packageMatches(source, api.package) &&
                !options.allow?.includes(imported),
            );
            if (!entry) continue;

            const suggest: TSESLint.ReportSuggestionArray<
              "aliasImport" | "renameImport"
            > = [];
            const replacement = entry.replacement;
            if (
              replacement &&
              IDENTIFIER_PATTERN.test(replacement) &&
              statement.importKind !== "type" &&
              specifier.importKind !== "type" &&
              specifier.local.name === imported &&
              !findModuleVariable(topLevelScope, replacement)
            ) {
              suggest.push({
                messageId: "aliasImport",
                data: { name: imported, replacement },
                fix: (fixer) =>
                  fixer.replaceText(specifier, `${replacement} as ${imported}`),
              });
              const localVar = findModuleVariable(topLevelScope, imported);
              if (
                localVar &&
                localVar.references.length > 0 &&
                localVar.references.every((ref) =>
                  isSafeToRenameReference(ref, replacement),
                )
              ) {
                const refs = localVar.references;
                suggest.push({
                  messageId: "renameImport",
                  data: { name: imported, replacement },
                  fix: (fixer) => [
                    fixer.replaceText(specifier, replacement),
                    ...refs.map((ref) => fixer.replaceText(ref.identifier, replacement)),
                  ],
                });
              }
            }

            context.report({
              node: specifier,
              messageId: "deprecatedApi",
              data: {
                name: imported,
                source,
                replacement: replacement ? `; use ${replacement} instead` : "",
              },
              suggest: suggest.length > 0 ? suggest : undefined,
            });
          }
        }

        walkNode(program, (node) => {
          if (
            node.type !== "MemberExpression" ||
            node.computed ||
            node.object.type !== "Identifier"
          ) {
            return;
          }
          const source = namespaces.get(node.object.name);
          const name = propertyName(node.property);
          if (!source || !name) return;
          const entry = apis.find(
            (api) =>
              api.name === name &&
              packageMatches(source, api.package) &&
              !options.allow?.includes(name),
          );
          if (!entry) return;
          const replacement = entry.replacement;
          const suggest:
            TSESLint.ReportSuggestionArray<"replaceNamespaceMember"> | undefined =
            replacement && IDENTIFIER_PATTERN.test(replacement)
              ? [
                  {
                    messageId: "replaceNamespaceMember",
                    data: { name, replacement },
                    fix: (fixer) => fixer.replaceText(node.property, replacement),
                  },
                ]
              : undefined;
          context.report({
            node,
            messageId: "deprecatedApi",
            data: {
              name,
              source,
              replacement: replacement ? `; use ${replacement} instead` : "",
            },
            suggest,
          });
        });
      },
    };
  },
});
