# consistent-route-module-extension

Enforce a deliberate extension style for static route-module paths in a route
config. The rule is opt-in because extension style is a repository preference.

```js
"react-router/consistent-route-module-extension": [
  "warn",
  { mode: "always", extension: ".tsx" },
]
```

`mode: "never"` requires extensionless paths. Dynamic module expressions are
skipped. Safe autofix (`--fix`) strips the extension in `"never"` mode when it
does not become shadowed by another file on disk (or when neither path exists on
disk), and appends the resolved file's extension in `"always"` mode only when
the path lacks a recognized extension and the file on disk satisfies the
configured extension policy.

The rule is listed in `strict` but produces no reports until `mode` is set.
With `mode: "always"` and no `extension`, any extension in
`settings.reactRouter.extensions` is accepted. This rule inspects the current
route-config file only; it does not follow imported fragments.

## Configuration and references

Presets: `strict` (`warn`), `all` (`warn`). Fixable (`--fix`) for unambiguous
string literals verified against disk. See the
[preset activation and shared settings reference](../../README.md) for required
options and analysis limits.

Framework reference: [React Router documentation](https://reactrouter.com/api/framework-conventions/routes.ts).
