import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { ESLint } from "eslint";

const cwd = path.resolve(import.meta.dirname, "..");
const eslint = new ESLint({ cwd });
const routeDir = "src/app/sample";
const rule = "flawis/server-route-composition";
const clientImport =
  'import { FormDialog as Dialog } from "@/components/form/form-dialog";';

async function messages(source: string, file = "page.tsx", ruleId = rule) {
  const [result] = await eslint.lintText(source, {
    filePath: path.join(cwd, routeDir, file),
  });
  assert.equal(result.fatalErrorCount, 0, JSON.stringify(result.messages));
  return result.messages
    .filter((message) => message.ruleId === ruleId)
    .map((message) => message.messageId);
}

test("all route entry types require server components, with client error boundaries", async () => {
  const source = '"use client"; export default function Entry() {return null;}';

  for (const file of [
    "page.tsx",
    "layout.tsx",
    "template.tsx",
    "default.tsx",
    "loading.tsx",
    "not-found.tsx",
    "global-not-found.tsx",
    "forbidden.tsx",
    "unauthorized.tsx",
    "@headerActions/page.tsx",
  ]) {
    assert.deepEqual(await messages(source, file), ["directive"], file);
  }

  for (const file of [
    "error.tsx",
    "global-error.tsx",
    "_components/dialog.tsx",
  ]) {
    assert.deepEqual(await messages(source, file), [], file);
  }

  assert.deepEqual(
    await messages("export default () => <p>use client</p>"),
    [],
  );
});

test("route features keep JSX in _components and leave framework entry files available", async () => {
  const view = "export default function Form() {return <><input/></>;}";
  const placementRule = "no-restricted-syntax";

  for (const file of [
    "form.tsx",
    "@headerActions/search.jsx",
    "features/dialog.tsx",
    "icon-picker.tsx",
  ]) {
    assert.equal((await messages(view, file, placementRule)).length, 1, file);
  }

  for (const file of [
    "page.tsx",
    "layout.tsx",
    "error.tsx",
    "global-error.tsx",
    "icon2.tsx",
    "opengraph-image.tsx",
    "route.tsx",
    "_components/form.tsx",
    "@headerActions/_components/search.tsx",
  ]) {
    assert.deepEqual(await messages(view, file, placementRule), [], file);
  }

  assert.deepEqual(
    await messages("export const limit = 10;", "limits.ts", placementRule),
    [],
  );
});

test("a server route cannot delegate its entire screen to a client export", async () => {
  for (const entry of [
    "export default async function Page() {return <Dialog/>;}",
    "const Page = () => <main><><Dialog/></></main>; export default Page;",
    "export default () => ready ? <Dialog/> : null;",
    "export default Dialog;",
    "export {Dialog as default};",
    'export {FormDialog as default} from "@/components/form/form-dialog";',
    'import * as controls from "@/components/form/form-dialog"; export default () => <controls.FormDialog/>;',
  ]) {
    assert.deepEqual(await messages(clientImport + entry), ["screen"], entry);
  }
});

test("a missing page record cannot silently render nothing, while an optional slot can", async () => {
  for (const entry of [
    "export default function Page() { if (!record) return null; return <p>Detail</p>; }",
    "export default () => (null);",
  ]) {
    assert.deepEqual(await messages(entry), ["emptyPage"]);
    assert.deepEqual(await messages(entry, "@headerActions/page.tsx"), []);
  }
});

test("client component detection follows a local barrel", async (t) => {
  const directory = await mkdtemp(path.join(tmpdir(), "flawis-route-rule-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  await writeFile(
    path.join(directory, "screen.tsx"),
    '"use client"; export default function Screen() {return null;} export function LiveButton() {return null;}',
  );
  await writeFile(
    path.join(directory, "index.ts"),
    'export * from "./screen"; export {default as Screen} from "./screen"; export function StaticCard() {return null;}',
  );
  const from = path.relative(
    path.join(cwd, routeDir),
    path.join(directory, "index"),
  );
  assert.deepEqual(
    await messages(
      `import {Screen} from ${JSON.stringify(from)}; export default () => <Screen/>;`,
    ),
    ["screen"],
  );
  assert.deepEqual(
    await messages(
      `import {LiveButton} from ${JSON.stringify(from)}; export default () => <LiveButton/>;`,
    ),
    ["screen"],
  );
  assert.deepEqual(
    await messages(
      `import {StaticCard} from ${JSON.stringify(from)}; export default () => <StaticCard/>;`,
    ),
    [],
  );
});

test("server content, server components and single-control parallel slots are allowed", async () => {
  for (const entry of [
    "export default () => <><h1>Settings</h1><Dialog/></>;",
    "export default () => <Dialog heading={<h1>Settings</h1>}/>;",
    "export default ({children}) => <Dialog>{children}</Dialog>;",
    "export default ({children}) => <Dialog children={children}/>;",
    'import {Card} from "@/components/ui/card"; export default () => <Card/>;',
  ]) {
    assert.deepEqual(await messages(clientImport + entry), [], entry);
  }

  assert.deepEqual(
    await messages(
      clientImport + "export default () => <Dialog/>;",
      "@headerActions/page.tsx",
    ),
    [],
  );
});
