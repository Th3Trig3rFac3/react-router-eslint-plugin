# no-multiple-middleware-next

Disallow two unconditional `next()` calls in one `middleware` or
`clientMiddleware` function. React Router allows one downstream continuation per
middleware invocation; a second call throws at runtime.

```ts
export const middleware = [
  async ({}, next) => {
    await next();
    await next(); // report
  },
];
```

Branches, loops, callbacks, aliases, and computed calls are skipped when the
execution count is uncertain. The rule has no automatic `--fix` because the
correct ordering and response policy are application-specific, but it offers an
editor suggestion to remove a standalone duplicate `next();` / `await next();`
expression statement.

Inline middleware arrays and locally declared function references are
recognized. Use a targeted ESLint disable for an intentional exception.

## Configuration and references

Presets: `strict` (`error`), `all` (`warn`). Provides an editor suggestion to
remove standalone duplicate `next()` expression statements. See the
[preset activation and shared settings reference](../../README.md) for required
options and analysis limits.

Framework reference: [React Router documentation](https://reactrouter.com/how-to/middleware).
