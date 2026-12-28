import type { ESLintUtils, TSESLint } from "@typescript-eslint/utils";

export interface ReactRouterRuleDocs {
  recommended?: boolean | "warn";
  requiresTypeChecking?: boolean;
}

const RULE_DOC_BASE =
  "https://github.com/Th3Trig3rFac3/react-router-eslint-plugin/blob/main/docs/rules/";

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function cloneValue<T>(value: T): T {
  if (Array.isArray(value)) return value.map((item) => cloneValue(item)) as T;
  if (isPlainObject(value)) {
    const copy: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      copy[key] = cloneValue(entry);
    }
    return copy as T;
  }
  return value;
}

function applyDefaultOptions<TOptions extends readonly unknown[]>(
  defaultOptions: readonly unknown[],
  userOptions: readonly unknown[],
): TOptions {
  if (defaultOptions.length === 0) return userOptions as TOptions;
  return defaultOptions.map((fallback, index) => {
    const provided = userOptions[index];
    if (provided === undefined) return cloneValue(fallback);
    if (isPlainObject(fallback) && isPlainObject(provided)) {
      return { ...cloneValue(fallback), ...provided };
    }
    return provided;
  }) as unknown as TOptions;
}

export function createRule<
  TOptions extends readonly unknown[],
  TMessageIds extends string,
>({
  create,
  defaultOptions,
  meta,
  name,
}: ESLintUtils.RuleWithMetaAndName<
  TOptions,
  TMessageIds,
  ReactRouterRuleDocs
>): TSESLint.RuleModule<TMessageIds, TOptions, ReactRouterRuleDocs> & { name: string } {
  const fullMeta: TSESLint.RuleMetaData<TMessageIds, ReactRouterRuleDocs, TOptions> = {
    ...meta,
    docs: {
      ...meta.docs,
      url: `${RULE_DOC_BASE}${name}.md`,
    },
  };

  const resolvedDefaultOptions: readonly unknown[] =
    meta.defaultOptions ?? defaultOptions ?? [];

  return {
    name,
    defaultOptions,
    meta: fullMeta,
    create(context) {
      return create(
        context,
        applyDefaultOptions<TOptions>(resolvedDefaultOptions, context.options ?? []),
      );
    },
  };
}
