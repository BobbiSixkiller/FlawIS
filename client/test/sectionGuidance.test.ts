import "./helpers/dom";
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { createElement } from "react";
import { act, cleanup, render, waitFor } from "@testing-library/react";
import type { Editor } from "@tiptap/core";
import userEvent from "@testing-library/user-event";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { EditSettings } from "../src/app/[lng]/flawis/conferences/[slug]/review-settings/_components/edit-settings";
import { Environment, initialized } from "./helpers/form-fixtures";

afterEach(cleanup);

test("preparation guidance opens cleanly and editing one section preserves the other", async () => {
  await initialized;
  const user = userEvent.setup();
  const sections = [
    { value: "00000000000000000000000a", label: "Civil law" },
    { value: "00000000000000000000000b", label: "Criminal law" },
  ];
  const router = {
    bfcacheId: "test",
    back() {},
    forward() {},
    refresh() {},
    push() {},
    replace() {},
    prefetch() {},
  };

  const view = render(
    createElement(
      AppRouterContext.Provider,
      { value: router },
      createElement(EditSettings, {
        lng: "en",
        conference: "conference",
        group: "requirements",
        title: "Manuscript preparation guidance by section",
        sections,
        settings: {
          sectionRequirements: {
            [sections[0].value]:
              "<ul><li><strong>Check citations</strong></li></ul>",
          },
        },
      }),
    ),
    { wrapper: Environment },
  );

  const open = view.getByRole("button", {
    name: "Edit Manuscript preparation guidance by section",
  });

  await user.click(open);
  assert.ok(
    (await view.findByRole("textbox", { name: "Civil law" })).querySelector(
      "li strong",
    ),
  );
  await user.click(view.getByRole("button", { name: "Cancel" }));
  await waitFor(() => assert.equal(view.queryByRole("dialog"), null));
  assert.equal(view.queryByRole("alertdialog"), null);
  await user.click(open);
  const field = await view.findByRole("textbox", { name: "Criminal law" });
  const { editor } = field as HTMLElement & { editor: Editor };

  act(() => {
    editor.commands.insertContent("<p>Use <strong>B5</strong></p>");
  });

  assert.equal(
    view.getByRole("textbox", { name: "Civil law" }).textContent,
    "Check citations",
  );
  await user.click(view.getByRole("button", { name: "Cancel" }));
  await user.click(view.getByRole("button", { name: "Keep editing" }));
  assert.equal(
    view.getByRole("textbox", { name: "Criminal law" }).textContent,
    "Use B5",
  );

  act(() => {
    editor.commands.setContent("x".repeat(2001));
  });

  await user.click(view.getByRole("button", { name: "Save changes" }));
  assert.ok(
    await view.findByText("Keep the guidance within 2,000 characters."),
  );
  await waitFor(() => assert.ok(document.activeElement === field));
});
