---
inclusion: always
---

# Accessibility steering — DeployKit (WCAG 2.2 AA is the floor, not the goal)

Every file generated or edited in this repo — engine, UI components, both apps, every skin — must satisfy these rules. They are part of the skeleton's contract: an app built on DeployKit is accessible out of the box because the skeleton refuses to be otherwise.

## Non-negotiables
1. **Keyboard first.** Every interactive element is reachable and operable by keyboard alone, in a logical order. No keyboard traps. Custom widgets follow the WAI-ARIA Authoring Practices patterns (roving tabindex where the pattern calls for it).
2. **Visible focus.** Focus is never suppressed. Every skin must render a focus indicator with at least 3:1 contrast against adjacent colors; `outline: none` without a replacement is a defect.
3. **Focus management on state change.** When the challenge state changes (new challenge, feedback shown, round complete), focus moves deliberately to the new heading or feedback region — never left on a removed element, never dumped to the top of the page without intent.
4. **Live feedback.** Score, correctness, and timer warnings are announced through a polite `aria-live` region. Correctness is never conveyed by color alone — always icon + text.
5. **Reduced motion.** All animation respects `prefers-reduced-motion`: transitions become instant or fade-only. No parallax, no auto-playing motion, nothing that flashes more than three times per second (WCAG 2.3.1).
6. **Timing is adjustable (WCAG 2.2.1).** Challenge timers can be paused, extended, or turned off entirely in settings. A timed-out answer is recorded as unanswered, never as a trick failure. Boss rounds keep their unaided rule (no hints) but never their timer as a barrier: the timer is pressure, not a gate.
7. **Contrast and targets.** Text and UI contrast meet WCAG 2.2 AA (4.5:1 text, 3:1 large text and UI components). Pointer targets are at least 24×24 CSS px (WCAG 2.5.8 AA); aim for 44px in skins.
8. **Code is readable.** Code snippets are real text (never images), with horizontal scroll rather than truncation, a mono font stack, and syntax coloring that meets contrast minimums in both light and dark skins. Line numbers are aria-hidden decoration.
9. **Names and labels.** Every control has an accessible name. Icon buttons are labeled. Form inputs (including the calibration self-rating) use real `<label>` elements and grouped radio semantics.
10. **Structure.** One `<h1>` per view, headings in order, landmarks (`main`, `nav`) present, page `<title>` updates on view change. Skip link is the first focusable element.

## Test hooks (enforced by `.kiro/hooks/accessibility-check.kiro.hook`)
- On any edit under `skel/ui/` or `apps/*/index.html`: check for `outline:none` without replacement, click handlers on non-interactive elements, images without `alt`, and timer code that bypasses the engine clock.
- Before any app is called done: full keyboard-only walkthrough of one complete round, a reduced-motion pass, and a 200% zoom pass are recorded in the app's tasks file.
