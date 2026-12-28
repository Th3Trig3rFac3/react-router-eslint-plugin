# prefer-link-for-internal-navigation

Require a React Router `Link` instead of a plain anchor for literal internal
URLs in recognized route modules. Full document anchors remain appropriate for
downloads, external targets, `target`, or `reloadDocument` use cases.

```tsx
<Link to="/settings">Settings</Link>
```

The rule has no automatic `--fix` because replacing an anchor can change
accessibility or download behavior. It provides an editor suggestion to convert
`<a>` to `<Link to="...">` when `Link` is already imported from `react-router`
or `react-router-dom` (or can be added to an existing value import from one of
those packages) without shadowing a local `Link` binding. Use `allow` for
intentional full-document links.

The rule checks root-relative URLs beginning with `/`, excluding `//` and
`/#`; it does not resolve those URLs against the route graph or infer resource
routes. Add resource paths to `allow` (which supports `*`) or use an explicit
download/document-navigation attribute. Relative and computed URLs are skipped.

## Configuration and references

Presets: `strict` (`warn`), `all` (`warn`). Provides an editor suggestion when
`Link` can be used or imported cleanly. See the
[preset activation and shared settings reference](../../README.md) for required
options and analysis limits.

Framework reference: [React Router documentation](https://reactrouter.com/api/components/Link).
