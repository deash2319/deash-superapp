# ADR-0006: Radix primitives and Sonner for the shared UI
Date: 2026-12-12 · Status: proposed

Context: The design system needs an accessible sheet and toasts. shadcn/ui is the chosen component style.

Options:
- A) Write focus trapping, dismissal and announcements ourselves.
- B) `radix-ui` (dialog, slot) and `sonner`, the libraries shadcn/ui builds on.
- C) Also add `vaul` for drag-to-close sheets.

Decision: B. The components in `src/lib/ui` are written by hand in shadcn style, with const arrow functions. Sheets close by button or by tapping outside; revisit C if dragging is missed.

Consequences: Two more dependencies. `shadcn add` output needs converting to our style before use.
