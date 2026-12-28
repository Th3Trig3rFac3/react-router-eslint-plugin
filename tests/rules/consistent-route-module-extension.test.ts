import { ESLint } from "eslint";
import parser from "@typescript-eslint/parser";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";

import plugin from "../../src/index.js";
import rule from "../../src/rules/consistent-route-module-extension.js";
import { ruleTester } from "../rule-tester.js";

const tempProject = mkdtempSync(path.join(os.tmpdir(), "rr-ext-autofix-"));
mkdirSync(path.join(tempProject, "app", "routes"), { recursive: true });
writeFileSync(
  path.join(tempProject, "app", "routes", "home.tsx"),
  "export default function Home() { return null; }",
);
writeFileSync(
  path.join(tempProject, "app", "routes", "script.ts"),
  "export const loader = () => null;",
);
writeFileSync(
  path.join(tempProject, "app", "routes", "shadow.ts"),
  "export const loader = () => null;",
);
writeFileSync(
  path.join(tempProject, "app", "routes", "shadow.tsx"),
  "export default function Shadow() { return null; }",
);

afterAll(() => {
  rmSync(tempProject, { recursive: true, force: true });
});

async function lintRouteConfig(
  code: string,
  options: { mode: "always" | "never"; extension?: string },
) {
  const eslint = new ESLint({
    cwd: tempProject,
    fix: true,
    overrideConfigFile: true,
    overrideConfig: [
      {
        files: ["**/*.ts"],
        languageOptions: { parser },
        plugins: { "react-router": plugin },
        rules: {
          "react-router/consistent-route-module-extension": ["error", options],
        },
      },
    ],
  });
  const [result] = await eslint.lintText(code, { filePath: "app/routes.ts" });
  return result;
}

ruleTester.run("consistent-route-module-extension", rule, {
  valid: [
    {
      filename: "app/routes.ts",
      code: `import { route } from "@react-router/dev/routes"; export default [route("home", "./home")];`,
      options: [{ mode: "never" }],
    },
  ],
  invalid: [
    {
      filename: "app/routes.ts",
      code: `import { route } from "@react-router/dev/routes"; export default [route("home", "./home")];`,
      options: [{ mode: "always", extension: ".tsx" }],
      errors: [{ messageId: "inconsistentExtension" }],
      output: null,
    },
    {
      filename: "app/routes.ts",
      code: `import { route } from "@react-router/dev/routes"; export default [route("virtual", './virtual.tsx')];`,
      options: [{ mode: "never" }],
      errors: [{ messageId: "inconsistentExtension" }],
      output: `import { route } from "@react-router/dev/routes"; export default [route("virtual", './virtual')];`,
    },
  ],
});

describe("consistent-route-module-extension disk-verified autofixes", () => {
  it("appends the resolved file extension in always mode when matching policy", async () => {
    const withExplicit = await lintRouteConfig(
      `import { route } from "@react-router/dev/routes"; export default [route("home", "./routes/home")];`,
      { mode: "always", extension: ".tsx" },
    );
    expect(withExplicit?.output).toBe(
      `import { route } from "@react-router/dev/routes"; export default [route("home", "./routes/home.tsx")];`,
    );

    const singleQuotes = await lintRouteConfig(
      `import { route } from "@react-router/dev/routes"; export default [route("home", './routes/home')];`,
      { mode: "always" },
    );
    expect(singleQuotes?.output).toBe(
      `import { route } from "@react-router/dev/routes"; export default [route("home", './routes/home.tsx')];`,
    );
  });

  it("skips autofix in always mode when disk file has a different extension than policy", async () => {
    const result = await lintRouteConfig(
      `import { route } from "@react-router/dev/routes"; export default [route("script", "./routes/script.ts")];`,
      { mode: "always", extension: ".tsx" },
    );
    expect(result?.output).toBeUndefined();
    expect(result?.messages).toHaveLength(1);
  });

  it("strips extensions in never mode only when no sibling file shadows resolution", async () => {
    const clean = await lintRouteConfig(
      `import { route } from "@react-router/dev/routes"; export default [route("home", "./routes/home.tsx")];`,
      { mode: "never" },
    );
    expect(clean?.output).toBe(
      `import { route } from "@react-router/dev/routes"; export default [route("home", "./routes/home")];`,
    );

    const shadowed = await lintRouteConfig(
      `import { route } from "@react-router/dev/routes"; export default [route("shadow", "./routes/shadow.tsx")];`,
      { mode: "never" },
    );
    expect(shadowed?.output).toBeUndefined();
    expect(shadowed?.messages).toHaveLength(1);
  });

  it("skips autofix when the module specifier contains a query or hash", async () => {
    const result = await lintRouteConfig(
      `import { route } from "@react-router/dev/routes"; export default [route("query", "./routes/home?raw")];`,
      { mode: "always", extension: ".tsx" },
    );
    expect(result?.output).toBeUndefined();
    expect(result?.messages).toHaveLength(1);
  });
});
