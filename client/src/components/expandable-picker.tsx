"use client";

import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import {
  type FocusEvent,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { cn } from "@/lib/utils";

type PickerOption = {
  value: string;
  label: string;
  children: ReactNode;
  onSelect: () => void;
};

/**
 * Expands the current choice into a row of options with unique values.
 * Each option supplies non-interactive content reused in the trigger and its
 * own action, called when selected or reactivated. The caller controls the
 * selected value.
 */
export default function ExpandablePicker({
  label,
  value,
  options,
  pending = false,
  className,
}: {
  label: string;
  value: string;
  options: readonly PickerOption[];
  pending?: boolean;
  className?: string;
}) {
  const [expanded, setExpandedState] = useState(false);
  const groupId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const selectedRadioRef = useRef<HTMLSpanElement>(null);
  const expandedRef = useRef(false);
  const collapseAfterSelectionRef = useRef(false);
  const suppressTriggerFocusRef = useRef(false);

  const selected =
    options.find((option) => option.value === value) ?? options[0];

  function setExpanded(nextExpanded: boolean) {
    expandedRef.current = nextExpanded;
    setExpandedState(nextExpanded);
  }

  function expandAndFocus() {
    setExpanded(true);

    requestAnimationFrame(() => {
      if (expandedRef.current) selectedRadioRef.current?.focus();
    });
  }

  function collapse({ restoreFocus = false } = {}) {
    if (!expandedRef.current) return;

    setExpanded(false);

    if (restoreFocus) {
      requestAnimationFrame(() => {
        const trigger = triggerRef.current;
        if (
          expandedRef.current ||
          !trigger ||
          trigger === document.activeElement
        )
          return;

        suppressTriggerFocusRef.current = true;
        trigger.focus();
      });
    }
  }

  useEffect(() => {
    if (!expanded) return;

    const closeOnOutsidePointer = (event: globalThis.PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setExpanded(false);
    };

    document.addEventListener("pointerdown", closeOnOutsidePointer);
    return () =>
      document.removeEventListener("pointerdown", closeOnOutsidePointer);
  }, [expanded]);

  function handlePointerEnter(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType === "mouse") setExpanded(true);
  }

  function handlePointerLeave(event: PointerEvent<HTMLDivElement>) {
    if (
      event.pointerType === "mouse" &&
      !rootRef.current?.contains(document.activeElement)
    ) {
      collapse();
    }
  }

  function handleBlur(event: FocusEvent<HTMLDivElement>) {
    if (!event.currentTarget.contains(event.relatedTarget)) collapse();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    collapseAfterSelectionRef.current = false;

    if (event.key === "Escape" && expandedRef.current) {
      event.preventDefault();
      event.stopPropagation();
      collapse({ restoreFocus: true });
    }
  }

  if (!selected) return null;

  return (
    <div
      ref={rootRef}
      style={
        expanded
          ? { width: `calc(${options.length * 9} * var(--spacing))` }
          : undefined
      }
      className={cn(
        "relative h-9 w-9 shrink-0 overflow-hidden rounded-full align-middle",
        "ring-1 ring-transparent transition-[width,background-color,box-shadow] duration-200 ease-out",
        "motion-reduce:transition-none",
        expanded
          ? "bg-card/95 shadow-sm ring-black/10 dark:bg-card/95 dark:ring-white/10"
          : "bg-transparent hover:bg-muted dark:hover:bg-card/15",
        pending && "opacity-70",
        className,
      )}
      aria-busy={pending}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      onBlur={handleBlur}
      onKeyDown={handleKeyDown}
    >
      <button
        ref={triggerRef}
        type="button"
        aria-controls={groupId}
        aria-expanded={expanded}
        aria-label={`${label}: ${selected.label}`}
        tabIndex={expanded ? -1 : 0}
        className={cn(
          "absolute inset-0 z-10 flex size-9 items-center justify-center rounded-full",
          "text-foreground transition-opacity duration-150 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
          "dark:text-foreground dark:focus-visible:ring-ring motion-reduce:transition-none",
          expanded ? "pointer-events-none opacity-0" : "opacity-100",
        )}
        onFocus={() => {
          if (suppressTriggerFocusRef.current) {
            suppressTriggerFocusRef.current = false;
            return;
          }

          expandAndFocus();
        }}
        onClick={expandAndFocus}
      >
        {selected.children}
      </button>

      <RadioGroup
        id={groupId}
        value={selected.value}
        onValueChange={(nextValue) =>
          options.find((option) => option.value === nextValue)?.onSelect()
        }
        inert={!expanded}
        aria-label={label}
        aria-hidden={!expanded}
        className={cn(
          "absolute inset-0 flex transition-[opacity,transform] duration-200 ease-out",
          "motion-reduce:transition-none",
          expanded
            ? "translate-x-0 opacity-100"
            : "pointer-events-none -translate-x-2 opacity-0",
        )}
        onPointerDown={(event) => {
          collapseAfterSelectionRef.current = event.pointerType !== "mouse";
        }}
      >
        {options.map((option) => (
          <Radio.Root
            ref={option === selected ? selectedRadioRef : undefined}
            key={option.value}
            value={option.value}
            aria-label={option.label}
            title={option.label}
            className={cn(
              "group flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-foreground",
              "transition-colors duration-150 hover:bg-accent hover:text-accent-foreground focus:outline-hidden focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
              "data-checked:bg-primary data-checked:text-primary-foreground",
              "dark:text-muted-foreground dark:hover:bg-card/10 dark:hover:text-white",
              "dark:data-checked:bg-primary dark:data-checked:text-primary-foreground dark:focus-visible:ring-ring",
              "motion-reduce:transition-none",
            )}
            onClick={() => {
              if (option === selected) option.onSelect();

              if (collapseAfterSelectionRef.current) {
                collapseAfterSelectionRef.current = false;
                collapse({ restoreFocus: true });
              }
            }}
          >
            {option.children}
          </Radio.Root>
        ))}
      </RadioGroup>
    </div>
  );
}
