import { mkdir, writeFile } from "node:fs/promises";

await mkdir("dist/esm", { recursive: true });
await mkdir("dist/cjs", { recursive: true });
await writeFile("dist/esm/package.json", `${JSON.stringify({ type: "module" }, null, 2)}\n`);
await writeFile("dist/cjs/package.json", `${JSON.stringify({ type: "commonjs" }, null, 2)}\n`);
