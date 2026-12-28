import type { TSESLint, TSESTree } from "@typescript-eslint/utils";

import { jsxAttribute, jsxStringAttribute } from "../utils/ast.js";
import { createRule } from "../utils/create-rule.js";
import { getRouteModuleExports } from "../utils/route-module.js";

type Options = [
  {
    allow?: string[];
  }?,
];

function isInternalHref(href: string): boolean {
  return href.startsWith("/") && !href.startsWith("//") && !href.startsWith("/#");
}

function matchesAllow(href: string, pattern: string): boolean {
  const escaped = pattern.replace(/[.+^${}()|[\]\\]/gu, "\\$&").replaceAll("*", ".*");
  return new RegExp(`^${escaped}$`, "u").test(href);
}

interface LinkImportInfo {
  imported: boolean;
  shadowed: boolean;
  insertBeforeSpecifier?: TSESTree.ImportSpecifier;
}

function analyzeLinkBinding(program: TSESTree.Program): LinkImportInfo {
  let imported = false;
  let shadowed = false;
  let insertBeforeSpecifier: TSESTree.ImportSpecifier | undefined;

  for (const statement of program.body) {
    if (statement.type === "ImportDeclaration") {
      const source = statement.source.value;
      const isRouterPackage = source === "react-router" || source === "react-router-dom";
      for (const specifier of statement.specifiers) {
        if (specifier.local.name === "Link") {
          if (
            isRouterPackage &&
            statement.importKind !== "type" &&
            !(specifier.type === "ImportSpecifier" && specifier.importKind === "type")
          ) {
            imported = true;
          } else {
            shadowed = true;
          }
        }
      }
      if (!insertBeforeSpecifier && isRouterPackage && statement.importKind !== "type") {
        insertBeforeSpecifier = statement.specifiers.find(
          (specifier): specifier is TSESTree.ImportSpecifier =>
            specifier.type === "ImportSpecifier",
        );
      }
      continue;
    }

    const declaration =
      statement.type === "ExportNamedDeclaration" ? statement.declaration : statement;
    if (
      (declaration?.type === "FunctionDeclaration" ||
        declaration?.type === "ClassDeclaration") &&
      declaration.id?.name === "Link"
    ) {
      shadowed = true;
    } else if (declaration?.type === "VariableDeclaration") {
      if (
        declaration.declarations.some(
          (item) => item.id.type === "Identifier" && item.id.name === "Link",
        )
      ) {
        shadowed = true;
      }
    }
  }

  return { imported, shadowed, insertBeforeSpecifier };
}

export default createRule<Options, "internalAnchor" | "replaceWithLink">({
  name: "prefer-link-for-internal-navigation",
  meta: {
    type: "suggestion",
    hasSuggestions: true,
    docs: {
      description:
        "require React Router links instead of plain anchors for internal application navigation",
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
      internalAnchor:
        "Use a React Router Link for internal navigation to '{{href}}', or keep this anchor only when a full document request is intentional.",
      replaceWithLink: "Replace <a> with React Router <Link>.",
    },
  },
  defaultOptions: [{}],
  create(context) {
    const options = context.options[0] ?? {};
    const allowed = options.allow ?? [];
    let linkInfo: LinkImportInfo | undefined;

    return {
      JSXOpeningElement(node: TSESTree.JSXOpeningElement) {
        const program = context.sourceCode.ast;
        if (!getRouteModuleExports(context, program)) return;
        if (node.name.type !== "JSXIdentifier" || node.name.name !== "a") return;
        if (
          jsxAttribute(node, "target") ||
          jsxAttribute(node, "download") ||
          jsxAttribute(node, "reloadDocument")
        ) {
          return;
        }
        const hrefAttr = jsxAttribute(node, "href");
        const href = jsxStringAttribute(node, "href");
        if (!hrefAttr || !href || !isInternalHref(href)) return;
        if (allowed.some((pattern) => matchesAllow(href, pattern))) return;

        linkInfo ??= analyzeLinkBinding(program);
        const canSuggest =
          !jsxAttribute(node, "to") &&
          !linkInfo.shadowed &&
          (linkInfo.imported || Boolean(linkInfo.insertBeforeSpecifier));
        const info = linkInfo;
        const closingElement =
          node.parent?.type === "JSXElement" ? node.parent.closingElement : null;

        const suggest: TSESLint.ReportSuggestionArray<"replaceWithLink"> | undefined =
          canSuggest
            ? [
                {
                  messageId: "replaceWithLink",
                  fix(fixer) {
                    const fixes: TSESLint.RuleFix[] = [
                      fixer.replaceText(node.name, "Link"),
                      fixer.replaceText(hrefAttr.name, "to"),
                    ];
                    if (closingElement) {
                      fixes.push(fixer.replaceText(closingElement.name, "Link"));
                    }
                    if (!info.imported && info.insertBeforeSpecifier) {
                      fixes.push(
                        fixer.insertTextBefore(info.insertBeforeSpecifier, "Link, "),
                      );
                    }
                    return fixes;
                  },
                },
              ]
            : undefined;

        context.report({ node, messageId: "internalAnchor", data: { href }, suggest });
      },
    };
  },
});
