# Tasks — DeployKit skeleton engine

- [ ] 1. Scaffold `skel/` layout per structure steering (engine/, ui/, pack-schema.json)
- [ ] 2. Implement the state machine (`engine/machine.js`) with the five states and event set from the design
  - [ ] 2.1 Property-based tests: no path to `scored` except via `answered`/`timeout`; invalid events never corrupt state
- [ ] 3. Implement the clock module (`engine/clock.js`): pause, extend, disable; expiry emits `timeout`
- [ ] 4. Implement scoring (`engine/scoring.js`): XP table, assisted marking at half XP, per-track accuracy
  - [ ] 4.1 Property-based tests: XP never negative; accuracy always in [0, 1]; assisted never counts as unaided
- [ ] 5. Implement the boss gate: hints locked in boss mode at the machine level; ≥80% unaided clears a track; failed attempt requires a review cycle before retry
- [ ] 6. Implement spaced review scheduling and the calibration self-rating prompt (`engine/review.js`)
- [ ] 7. Implement persistence (`engine/store.js`), localStorage namespaced `deploykit.<app>.v1`
- [ ] 8. Write `pack-schema.json` and the pack loader with full validation errors by item id
- [ ] 9. Build the accessible UI components (`ui/challenge.js`, `ui/feedback.js`, `ui/shell.js`) under the accessibility steering file: keyboard-first, focus management on transitions, aria-live feedback, reduced-motion support
  - [ ] 9.1 Keyboard-only walkthrough of a full round recorded here before sign-off
  - [ ] 9.2 Reduced-motion and 200% zoom passes recorded here before sign-off
- [ ] 10. Prove the skeleton: load a throwaway third pack with zero engine edits and complete a round
