import rule from "../../src/rules/no-resource-route-client-navigation.js";
import { ruleTester } from "../rule-tester.js";

ruleTester.run("no-resource-route-client-navigation", rule, {
  valid: [
    {
      filename: "app/routes/home.tsx",
      code: `export default function Home() { return <><Link to="/download" reloadDocument /><a href="/download" /></>; }`,
      options: [{ resourceRoutes: ["/download"] }],
    },
  ],
  invalid: [
    {
      filename: "app/routes/home.tsx",
      code: `export default function Home() { return <Link to="/download" />; }`,
      options: [{ resourceRoutes: ["/download"] }],
      errors: [
        {
          messageId: "clientNavigation",
          suggestions: [
            {
              messageId: "addReloadDocument",
              output: `export default function Home() { return <Link reloadDocument to="/download" />; }`,
            },
          ],
        },
      ],
    },
    {
      filename: "app/routes/home.tsx",
      code: `export default function Home() { return <NavLink to="/download" reloadDocument={false}>Download</NavLink>; }`,
      options: [{ resourceRoutes: ["/download"] }],
      errors: [
        {
          messageId: "clientNavigation",
          suggestions: [
            {
              messageId: "addReloadDocument",
              output: `export default function Home() { return <NavLink to="/download" reloadDocument>Download</NavLink>; }`,
            },
          ],
        },
      ],
    },
    {
      filename: "app/routes/home.tsx",
      code: `export default function Home() { return <Link to="/download" reloadDocument={flag} />; }`,
      options: [{ resourceRoutes: ["/download"] }],
      errors: [{ messageId: "clientNavigation", suggestions: [] }],
    },
    {
      filename: "app/routes/home.tsx",
      code: `export default function Home() { navigate("/download"); }`,
      options: [{ resourceRoutes: ["/download"] }],
      errors: [{ messageId: "clientNavigation", suggestions: [] }],
    },
  ],
});
