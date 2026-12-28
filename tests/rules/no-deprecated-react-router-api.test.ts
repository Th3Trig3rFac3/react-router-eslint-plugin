import rule from "../../src/rules/no-deprecated-react-router-api.js";
import { ruleTester } from "../rule-tester.js";

ruleTester.run("no-deprecated-react-router-api", rule, {
  valid: [
    {
      filename: "app/routes/data.ts",
      code: `import { data } from "react-router"; export const loader = () => data({ ok: true });`,
    },
  ],
  invalid: [
    {
      filename: "app/routes/data.ts",
      code: `import { json } from "react-router"; export const loader = () => json({ ok: true });`,
      errors: [
        {
          messageId: "deprecatedApi",
          suggestions: [
            {
              messageId: "aliasImport",
              data: { name: "json", replacement: "data" },
              output: `import { data as json } from "react-router"; export const loader = () => json({ ok: true });`,
            },
            {
              messageId: "renameImport",
              data: { name: "json", replacement: "data" },
              output: `import { data } from "react-router"; export const loader = () => data({ ok: true });`,
            },
          ],
        },
      ],
    },
    {
      filename: "app/routes/data.ts",
      code: `import { json } from "react-router";`,
      errors: [
        {
          messageId: "deprecatedApi",
          suggestions: [
            {
              messageId: "aliasImport",
              data: { name: "json", replacement: "data" },
              output: `import { data as json } from "react-router";`,
            },
          ],
        },
      ],
    },
    {
      filename: "app/routes/data.ts",
      code: `import { json } from "react-router"; const data = 1; export const loader = () => json({ data });`,
      errors: [{ messageId: "deprecatedApi", suggestions: [] }],
    },
    {
      filename: "app/routes/data.ts",
      code: `import * as RR from "react-router"; export const loader = () => RR.json({ ok: true });`,
      errors: [
        {
          messageId: "deprecatedApi",
          suggestions: [
            {
              messageId: "replaceNamespaceMember",
              data: { name: "json", replacement: "data" },
              output: `import * as RR from "react-router"; export const loader = () => RR.data({ ok: true });`,
            },
          ],
        },
      ],
    },
  ],
});
