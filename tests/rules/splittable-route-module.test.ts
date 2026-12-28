import rule from "../../src/rules/splittable-route-module.js";
import { ruleTester } from "../rule-tester.js";

ruleTester.run("splittable-route-module", rule, {
  valid: [
    {
      filename: "app/routes/client.tsx",
      code: `const value = 1; export const clientLoader = () => value;`,
    },
  ],
  invalid: [
    {
      filename: "app/routes/client.tsx",
      code: `let requestCount = 0; export const clientLoader = () => ++requestCount;`,
      errors: [{ messageId: "unsplittableState", data: { name: "requestCount" } }],
      output: null,
    },
    {
      filename: "app/routes/client.tsx",
      code: `let label = "ok"; export const clientLoader = () => label;`,
      errors: [{ messageId: "unsplittableState", data: { name: "label" } }],
      output: `const label = "ok"; export const clientLoader = () => label;`,
    },
    {
      filename: "app/routes/client.tsx",
      code: `let a = 1, b = 2; export const clientLoader = () => a + b;`,
      errors: [
        { messageId: "unsplittableState", data: { name: "a" } },
        { messageId: "unsplittableState", data: { name: "b" } },
      ],
      output: `const a = 1, b = 2; export const clientLoader = () => a + b;`,
    },
    {
      filename: "app/routes/client.tsx",
      code: `let a = 1, b = 2; b = 3; export const clientLoader = () => a;`,
      errors: [{ messageId: "unsplittableState", data: { name: "a" } }],
      output: null,
    },
    {
      filename: "app/routes/client.tsx",
      code: `let uninit; export const clientLoader = () => uninit;`,
      errors: [{ messageId: "unsplittableState", data: { name: "uninit" } }],
      output: null,
    },
    {
      filename: "app/routes/client.tsx",
      code: `var legacy = 1; export const clientLoader = () => legacy;`,
      errors: [{ messageId: "unsplittableState", data: { name: "legacy" } }],
      output: null,
    },
  ],
});
