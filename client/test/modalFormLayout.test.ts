import "./helpers/dom";
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { createElement as h } from "react";
import { cleanup, render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "../src/components/ui/dialog";
import {
  ModalBody,
  ModalFooter,
  ModalLayoutContext,
} from "../src/components/form/modal-form-layout";

afterEach(cleanup);

function form(onSubmit: () => void, pending = false) {
  return h(
    "form",
    {
      onSubmit: (event) => {
        event.preventDefault();
        onSubmit();
      },
    },
    h(ModalBody, null, h("input", { "aria-label": "Name" })),
    h(
      ModalFooter,
      { pending },
      h("button", { type: "submit", disabled: pending }, "Save"),
    ),
  );
}

test("Enter submits the native modal form and Cancel only dismisses it", async () => {
  let submissions = 0;
  let dismissals = 0;

  const view = render(
    h(
      Dialog,
      {
        open: true,
        onOpenChange: (open) => {
          if (!open) dismissals++;
        },
      },
      h(
        DialogContent,
        { showCloseButton: false },
        h(DialogTitle, null, "Edit"),
        h(
          ModalLayoutContext.Provider,
          { value: { cancel: "Cancel", close: "Close" } },
          form(() => {
            submissions++;
          }),
        ),
      ),
    ),
  );

  const user = userEvent.setup();
  await user.type(view.getByRole("textbox"), "Example{Enter}");
  assert.equal(submissions, 1);
  const cancel = view.getByRole("button", { name: "Cancel" });
  assert.equal(
    cancel.parentElement,
    view.getByRole("button", { name: "Save" }).parentElement,
  );
  await user.click(cancel);
  assert.equal(submissions, 1);
  assert.equal(dismissals, 1);
});

test("standalone forms and required workflows expose only their own actions", async () => {
  const view = render(form(() => {}));

  assert.deepEqual(
    view.getAllByRole("button").map((button) => button.textContent),
    ["Save"],
  );

  assert.equal(view.container.querySelector('[data-slot="dialog-body"]'), null);

  view.rerender(
    h(
      ModalLayoutContext.Provider,
      { value: { close: "Close" } },
      form(() => {}, true),
    ),
  );

  assert.deepEqual(
    view.getAllByRole("button").map((button) => button.textContent),
    ["Save"],
  );

  assert.ok(view.container.querySelector('[data-slot="dialog-body"]'));
  assert.equal((view.getByRole("button") as HTMLButtonElement).disabled, true);
});
