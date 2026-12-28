import rule from "../../src/rules/prefer-link-for-internal-navigation.js";
import { ruleTester } from "../rule-tester.js";

ruleTester.run("prefer-link-for-internal-navigation", rule, {
  valid: [
    {
      filename: "app/routes/home.tsx",
      code: `export default function Home() { return <a href="https://example.com" />; }`,
    },
  ],
  invalid: [
    {
      filename: "app/routes/home.tsx",
      code: `export default function Home() { return <a href="/settings" />; }`,
      errors: [{ messageId: "internalAnchor", suggestions: [] }],
    },
    {
      filename: "app/routes/home.tsx",
      code: `import { Link } from "react-router"; export default function Home() { return <a href="/settings">Settings</a>; }`,
      errors: [
        {
          messageId: "internalAnchor",
          suggestions: [
            {
              messageId: "replaceWithLink",
              output: `import { Link } from "react-router"; export default function Home() { return <Link to="/settings">Settings</Link>; }`,
            },
          ],
        },
      ],
    },
    {
      filename: "app/routes/home.tsx",
      code: `import { data, } from "react-router"; export default function Home() { return <a href="/settings" />; }`,
      errors: [
        {
          messageId: "internalAnchor",
          suggestions: [
            {
              messageId: "replaceWithLink",
              output: `import { Link, data, } from "react-router"; export default function Home() { return <Link to="/settings" />; }`,
            },
          ],
        },
      ],
    },
    {
      filename: "app/routes/home.tsx",
      code: `import { Link } from "other-ui"; export default function Home() { return <a href="/settings">Settings</a>; }`,
      errors: [{ messageId: "internalAnchor", suggestions: [] }],
    },
  ],
});
