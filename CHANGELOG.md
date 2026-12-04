# Changelog

All notable changes to this project are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project aims to follow [Semantic Versioning](https://semver.org/).

## [Unreleased]

Everything below has landed on `main` but hasn't been tagged yet. Cutting it as `v1.0.0` would give users a stable starting point.

### Added
- **Vetted action catalog** (`Scripts/lib/actions/`): reusable, tested building blocks for comps, layers, effects, properties, markers, rendering, scenes and utilities, indexed in `index.json` and organized as two tiers (blocks and compounds).
- **Actions runner panel** (`Scripts/panel/actions_runner_panel.jsx`) for trying any action in the catalog from inside After Effects.
- **Verified enum maps for 216 effects (497 dropdowns)**, extracted automatically with AE 26.0's `propertyParameters` API, plus one-pass calibration tooling and verified global enum maps from AE 26.3.
- **Expression reference corpus** (`Scripts/verified/expressions/`) with probe-based verification: 64 expressions verified and 0 failed on AE 26.3.
- **Verified few-shot examples** for common ExtendScript patterns (effect manipulation, expressions on properties, temporal ease, text layer creation, trim paths).
- **Gotchas docs** covering normalized-fraction values, Glow Threshold ranges, async `saveFrameToPng` writes, ease arity, sibling-reference invalidation and CC Star Burst.
- **Image-swap and data-timing** recipe functions promoted into the action catalog.
- **Claude skills** for installing the starter, installing examples, adding a UI panel and installing the actions runner.
- **GitHub bug report and feature request issue templates.**
- Gitleaks secret-scanning workflow.

### Changed
- AI agents now read `AGENTS.md` directly; the `CLAUDE.md` and `GEMINI.md` symlinks are gone.
- Expression verification uses native camera and light expression hosts.
- Docs clarify that keyframe timing is absolute.
- README, Quick Start and "Your First Automation" walkthrough rewritten for clarity, with new screenshots and a screen recording.

### Fixed
- `result-writer` resolves `Scripts/runs/` from its own path instead of the caller's.
- Star trim animation sets the star type before touching inner properties.
- Enum extractor skips effects that open dialogs.

### Removed
- Archived `stock_ticker` demo (superseded by `examples/ticker-data`).
- The AI chat plugin, which now lives in its own repo: [boo13/ae-ai-chat](https://github.com/boo13/ae-ai-chat).

### Security
- Patched dependencies matched by the 2026-10-22 security audit (#15).
