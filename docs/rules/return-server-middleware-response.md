# return-server-middleware-response

Warn when server `middleware` calls `next()` and reaches the end of an obvious
straight-line path without returning the downstream response. Dropping that
response can lose status, headers, or body changes made by later handlers.

```ts
export const middleware = [
  async ({}, next) => {
    await next();
    // report: return the response or an intentional replacement
  },
];
```

`return await next()`, returning a saved response, and client middleware are
not reported. Only direct top-level calls and variable initializers are
tracked. A top-level return of any non-`undefined` expression suppresses the
report; the rule does not prove that expression is a `Response` or analyze all
branches. Conditional returns do not necessarily suppress a report for a
top-level call.

Use a targeted ESLint disable for an intentional exception.

## Configuration and references

Presets: `strict` (`warn`), `all` (`warn`). Provides an editor suggestion to
`return` a final standalone `next()` / `await next()` call or a uniquely
captured `const response = await next()` variable. See the
[preset activation and shared settings reference](../../README.md) for required
options and analysis limits.

Framework reference: [React Router documentation](https://reactrouter.com/how-to/middleware).
