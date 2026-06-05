import { useEffect, useRef, type HTMLAttributes, type KeyboardEvent, type ReactNode } from "react";

const FOCUSABLE = [
  "button:not([disabled])",
  "input:not([disabled])",
  "textarea:not([disabled])",
  "select:not([disabled])",
  "a[href]",
  "[tabindex]:not([tabindex='-1'])",
].join(",");

type Props = HTMLAttributes<HTMLDivElement> & {
  children: ReactNode;
  onEscape?: () => void;
};

export default function FocusScope({ children, onEscape, onKeyDown, ...props }: Props) {
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const root = rootRef.current;
    window.setTimeout(() => {
      const autofocus = root?.querySelector<HTMLElement>("[autofocus]");
      const first = root?.querySelector<HTMLElement>(FOCUSABLE);
      (autofocus ?? first)?.focus();
    }, 0);

    return () => {
      if (previous && document.contains(previous)) previous.focus();
    };
  }, []);

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape" || event.key === "Tab") {
      event.stopPropagation();
    }

    onKeyDown?.(event);
    if (event.defaultPrevented) return;

    if (event.key === "Escape" && onEscape) {
      event.preventDefault();
      event.stopPropagation();
      onEscape();
      return;
    }

    if (event.key !== "Tab") return;
    const focusable = Array.from(rootRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])
      .filter((node) => node.offsetParent !== null || node === document.activeElement);
    if (focusable.length === 0) {
      event.preventDefault();
      return;
    }

    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  return (
    <div ref={rootRef} onKeyDown={handleKeyDown} {...props}>
      {children}
    </div>
  );
}
