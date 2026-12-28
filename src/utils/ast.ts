import type { TSESTree } from "@typescript-eslint/utils";

export type FunctionNode =
  | TSESTree.FunctionDeclaration
  | TSESTree.FunctionExpression
  | TSESTree.ArrowFunctionExpression;

export function unwrap(node: TSESTree.Node): TSESTree.Node {
  if (
    node.type === "TSAsExpression" ||
    node.type === "TSTypeAssertion" ||
    node.type === "TSSatisfiesExpression" ||
    node.type === "TSNonNullExpression" ||
    node.type === "ChainExpression"
  ) {
    return unwrap(node.expression);
  }
  return node;
}

export function staticString(node: TSESTree.Node | undefined): string | undefined {
  if (!node) return undefined;
  const expression = unwrap(node);
  if (expression.type === "Literal" && typeof expression.value === "string") {
    return expression.value;
  }
  if (expression.type === "TemplateLiteral" && expression.expressions.length === 0) {
    return expression.quasis[0]?.value.cooked ?? "";
  }
  return undefined;
}

export function staticBoolean(node: TSESTree.Node | undefined): boolean | undefined {
  if (!node) return undefined;
  const expression = unwrap(node);
  return expression.type === "Literal" && typeof expression.value === "boolean"
    ? expression.value
    : undefined;
}

export function propertyName(node: TSESTree.Node | null | undefined): string | undefined {
  if (!node) return undefined;
  if (node.type === "Identifier") return node.name;
  if (node.type === "Literal" && typeof node.value === "string") return node.value;
  return undefined;
}

export function isFunctionNode(node: TSESTree.Node | undefined): node is FunctionNode {
  return (
    node?.type === "FunctionDeclaration" ||
    node?.type === "FunctionExpression" ||
    node?.type === "ArrowFunctionExpression"
  );
}

export function findLocalDeclaration(
  program: TSESTree.Program,
  localName: string | undefined,
): TSESTree.Node | undefined {
  if (!localName) return undefined;
  for (const statement of program.body) {
    if (
      (statement.type === "FunctionDeclaration" ||
        statement.type === "ClassDeclaration") &&
      statement.id?.name === localName
    ) {
      return statement;
    }
    if (statement.type !== "VariableDeclaration") continue;
    const declaration = statement.declarations.find(
      (item) => item.id.type === "Identifier" && item.id.name === localName,
    );
    if (declaration) return declaration;
  }
  return undefined;
}

export function functionFromDeclaration(
  declaration: TSESTree.Node | undefined,
): FunctionNode | undefined {
  if (!declaration) return undefined;
  const node = unwrap(declaration);
  if (isFunctionNode(node)) return node;
  if (node.type === "VariableDeclarator" && node.init) {
    const initializer = unwrap(node.init);
    if (isFunctionNode(initializer)) return initializer;
  }
  return undefined;
}

export function getProperty(
  object: TSESTree.ObjectExpression,
  name: string,
): TSESTree.ObjectExpressionProperty | undefined {
  return object.properties.find(
    (property): property is TSESTree.ObjectExpressionProperty =>
      property.type === "Property" && propertyName(property.key) === name,
  );
}

function walkChildren(
  node: TSESTree.Node,
  // eslint-disable-next-line no-unused-vars
  visit: (child: TSESTree.Node) => void,
): void {
  for (const [key, value] of Object.entries(node)) {
    if (key === "parent" || key === "loc" || key === "range" || key === "tokens") {
      continue;
    }
    if (!value || value === node) continue;
    if (Array.isArray(value)) {
      for (const child of value) {
        if (child && typeof child === "object" && "type" in child) {
          visit(child as TSESTree.Node);
        }
      }
    } else if (typeof value === "object" && "type" in value) {
      visit(value as TSESTree.Node);
    }
  }
}

/**
 * Walk a node without following the `parent` links added by ESLint parsers.
 * A small local walker keeps file-based rules independent from a particular
 * parser's visitor-key implementation while remaining entirely static.
 */
export function walkNode(
  node: TSESTree.Node,
  // eslint-disable-next-line no-unused-vars
  visitor: (node: TSESTree.Node) => void,
): void {
  visitor(node);
  walkChildren(node, (child) => walkNode(child, visitor));
}

/**
 * Walk a function body without descending into nested function scopes.
 */
export function walkFunctionBody(
  node: TSESTree.Node,
  // eslint-disable-next-line no-unused-vars
  visitor: (node: TSESTree.Node) => void,
): void {
  visitor(node);
  if (isFunctionNode(node)) return;
  walkChildren(node, (child) => walkFunctionBody(child, visitor));
}

export function collectReturnAndThrowStatements(fn: FunctionNode): {
  returns: TSESTree.ReturnStatement[];
  throws: TSESTree.ThrowStatement[];
} {
  const returns: TSESTree.ReturnStatement[] = [];
  const throws: TSESTree.ThrowStatement[] = [];
  if (fn.body.type !== "BlockStatement") {
    returns.push({
      type: "ReturnStatement",
      argument: fn.body,
      loc: fn.body.loc,
      range: fn.body.range,
    } as TSESTree.ReturnStatement);
    return { returns, throws };
  }
  walkFunctionBody(fn.body, (node) => {
    if (node.type === "ReturnStatement") returns.push(node);
    else if (node.type === "ThrowStatement") throws.push(node);
  });
  return { returns, throws };
}

export function jsxAttribute(
  node: TSESTree.JSXOpeningElement,
  name: string,
): TSESTree.JSXAttribute | undefined {
  return node.attributes.find(
    (attribute): attribute is TSESTree.JSXAttribute =>
      attribute.type === "JSXAttribute" && attribute.name.name === name,
  );
}

export function jsxStringAttribute(
  node: TSESTree.JSXOpeningElement,
  name: string,
): string | undefined {
  const attribute = jsxAttribute(node, name);
  if (!attribute?.value) return undefined;
  if (attribute.value.type === "Literal" && typeof attribute.value.value === "string") {
    return attribute.value.value;
  }
  if (attribute.value.type === "JSXExpressionContainer") {
    return staticString(attribute.value.expression as TSESTree.Node);
  }
  return undefined;
}

export function jsxTagName(node: TSESTree.JSXTagNameExpression): string | undefined {
  if (node.type === "JSXIdentifier") return node.name;
  if (node.type === "JSXMemberExpression") {
    const object = jsxTagName(node.object);
    return object ? `${object}.${node.property.name}` : node.property.name;
  }
  return undefined;
}

export function isTruthyJsxAttribute(
  attribute: TSESTree.JSXAttribute | undefined,
): boolean {
  if (!attribute) return false;
  if (!attribute.value) return true;
  if (attribute.value.type === "Literal") return attribute.value.value === true;
  if (attribute.value.type === "JSXExpressionContainer") {
    const expression = attribute.value.expression;
    return expression.type === "Literal" && expression.value === true;
  }
  return false;
}

function editDistance(source: string, target: string): number {
  const m = source.length;
  const n = target.length;
  if (Math.abs(m - n) > 4) return Math.abs(m - n);
  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    Array.from({ length: n + 1 }, () => 0),
  );
  for (let i = 0; i <= m; i += 1) dp[i]![0] = i;
  for (let j = 0; j <= n; j += 1) dp[0]![j] = j;
  for (let i = 1; i <= m; i += 1) {
    for (let j = 1; j <= n; j += 1) {
      const cost = source[i - 1] === target[j - 1] ? 0 : 1;
      let best = Math.min(
        dp[i - 1]![j]! + 1,
        dp[i]![j - 1]! + 1,
        dp[i - 1]![j - 1]! + cost,
      );
      if (
        i > 1 &&
        j > 1 &&
        source[i - 1] === target[j - 2] &&
        source[i - 2] === target[j - 1]
      ) {
        best = Math.min(best, dp[i - 2]![j - 2]! + 1);
      }
      dp[i]![j] = best;
    }
  }
  return dp[m]![n]!;
}

/**
 * Find the unique closest candidate string for typo suggestions using exact
 * case-insensitive matching first, then bounded Damerau-Levenshtein distance.
 */
export function closestMatch(
  input: string,
  candidates: Iterable<string>,
  maxDistance = 2,
): string | undefined {
  if (input.length < 2) return undefined;
  const lowered = input.toLowerCase();
  const exactCaseMatches: string[] = [];
  let bestCandidate: string | undefined;
  let bestDistance = maxDistance + 1;
  let tied = false;

  for (const candidate of candidates) {
    if (candidate === input) continue;
    const candidateLower = candidate.toLowerCase();
    if (candidateLower === lowered) {
      exactCaseMatches.push(candidate);
      continue;
    }
    const distance = editDistance(lowered, candidateLower);
    if (distance < bestDistance) {
      bestDistance = distance;
      bestCandidate = candidate;
      tied = false;
    } else if (distance === bestDistance && bestDistance <= maxDistance) {
      tied = true;
    }
  }

  if (exactCaseMatches.length === 1) return exactCaseMatches[0];
  if (exactCaseMatches.length > 1) return undefined;
  return !tied && bestDistance <= maxDistance ? bestCandidate : undefined;
}
