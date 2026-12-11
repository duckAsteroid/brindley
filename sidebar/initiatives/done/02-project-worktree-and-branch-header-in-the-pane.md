---
type: feature
status: done
updated: 2026-12-11
docs_impact:
  - sidebar/README.md
---
# Project, worktree and branch header in the pane

## Goal

Show the project name, and under it the worktree or branch, at the top of the initiatives pane, so a person running several Claude Code windows can tell at a glance which project and checkout each one is working in.

## Dependencies

_None._

## Design

### Intent

A person runs several Claude Code windows at once, often on the same repository
in different worktrees. The pane beside each chat should say which project and
which checkout that window is in.

### Goals, non-goals, anti-goals

- Goal: project name, then worktree or branch, at the top of the pane, in every
  state the pane draws (loading, no collections, list, detail).
- Non-goal: changing the pane's frame title (`Initiatives`).
- Anti-goal: the header must never hold up or break the initiatives list; any
  failure to detect the working copy degrades to the folder name.

### Approaches

- **`$.vcs.detect({ path: <session cwd> })` (chosen).** One call gives `root`,
  `mainRoot` and `branch` (and `revision` for a detached HEAD), worktree-aware.
  Marked experimental in the engine types; if it rejects or returns null, the
  header falls back to the session root's folder name.
- `git` through `$.process.run`: works, but two commands and output parsing.
- Brindley's `snapshot.checkout`: no branch, and names the worktree, not the
  project.

### Design

```
claudecode-brindley-sidebar
feature-x · fix-title-bar
────────────────────────────────────────
3 active, 12 draft · 4 deferred, 31 done
```

- **Line 1, bold:** the project name, the last path segment of
  `mainRoot ?? root`.
- **Line 2, dim:**
  - In a worktree (`root` differs from `mainRoot`): the worktree's folder name,
    then ` · <branch>`; shown once when they are equal.
  - Otherwise the branch.
  - No branch (detached HEAD): the revision cut to 7 characters.
  - Nothing known: the line is left out.
- **Rule:** a dim `─` line the pane's width under the header separates it
  from the initiatives; no header, no rule.
- **Outside a repository** (detect returns null or rejects): line 1 is the last
  segment of `$.session.root()`, and there is no line 2.
- **Width:** each line is cut with the existing `truncate` to the body width.
- **Refresh:** detected again at each load (boot, the 5 s timer, after
  Brindley tool calls), alongside the Brindley load but independent of it, and
  published to its own `$.state` atom, so a branch switch shows up.
- **Pure parts** (header from a working copy, its two lines) live in a new
  `hooks/lib/header.ts` with tests; the pane draws them above every view.

### Left to the builder

Where exactly the detect call is wired (its own function next to `loadNow`),
and the atom's shape tag.

## Implementation plan

_Built in dcsmiff/claudecode-brindley-sidebar (there cbs#3) before the sidebar moved here; paths below are relative to `sidebar/`. Moving to this repo also moved the sidebar's CI to Claude Code 2.1.345, which has `$.vcs`._

# Project header Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The pane opens with the project name, and under it the worktree or branch.

**Architecture:** A pure `headerOf` derives two lines from `$.vcs.detect`'s working copy. `register.tsx` detects at every load, separately from the Brindley load, and stores the result in a new `$.state` atom. `renderPane` draws the header above every state.

**Tech Stack:** TypeScript/TSX Claude Code mod; tests run under `claude plugin test .` (`claude-code/testing`).

**Spec:** this initiative, `## Design`.

## Global Constraints

- Line 1 is bold and line 2 is dim. Each is cut with `truncate(text, columns)` from `hooks/lib/text.ts` to `Math.max(8, bodyColumns)`.
- The separator is ` · ` (a middle dot with a space either side), the same one the counts line uses.
- A detached HEAD shows `revision` cut to 7 characters.
- Detection must never stop or delay the Brindley load from being published.

## Review Focus

- `mainRoot` is null (unknown): the header uses `root` and treats the checkout as the main one. Test in Task 1.
- Paths ending in `/`: the folder name is still the last non-empty segment. Test in Task 1.
- `$.vcs.detect` rejects (the experimental API changed, or the files are on another machine): the header falls back to the folder name and the list still loads. Test in Task 3.
- The worktree folder name equals the branch name (the default for `claude --worktree`): the name is shown once. Test in Task 1.
- No collections in the repo: the header is still drawn above the reason. Test in Task 2.

---

### Task 1: Header derivation

**Files:**
- Create: `hooks/lib/header.ts`
- Test: `test/header.test.ts`

**Interfaces:**
- Produces: `export type Header = { project: string; place: string | null }`. Add it to `types/index.d.ts` next to `Load` and re-export or import it from there.
- Produces: `export function headerOf(copy: { root: string; mainRoot: string | null; branch: string | null; revision: string | null } | null, fallbackRoot: string): Header`

- [ ] **Step 1: Write the failing tests** in `test/header.test.ts` (`import { expect, test } from 'claude-code/testing'`):
  - `main checkout shows the branch`: `headerOf({root:'/d/proj', mainRoot:'/d/proj', branch:'main', revision:'abc1234def'}, '/x')` → `{project:'proj', place:'main'}`
  - `worktree shows worktree · branch`: root `/d/proj/.claude/worktrees/feat-a`, mainRoot `/d/proj`, branch `fix-title` → `{project:'proj', place:'feat-a · fix-title'}`
  - `worktree named as its branch shows it once`: the worktree folder `feat-a` on branch `feat-a` → place `'feat-a'`
  - `detached HEAD shows the short revision`: branch null, revision `abc1234def` → place `'abc1234'`
  - `worktree on a detached HEAD`: → place `'feat-a · abc1234'`
  - `null mainRoot is the main checkout`: root `/d/proj`, mainRoot null, branch `main` → `{project:'proj', place:'main'}`
  - `no branch or revision leaves place null`
  - `trailing slashes are ignored`: root `/d/proj/` → project `'proj'`
  - `no working copy uses the fallback root`: `headerOf(null, '/d/plain/')` → `{project:'plain', place:null}`
- [ ] **Step 2: Run** `claude plugin test .`. Expected: header tests FAIL (module missing).
- [ ] **Step 3: Implement** `headerOf` plus a private `folderName(path)` (the last non-empty `/` segment, or the path itself if there are none).
- [ ] **Step 4: Run** `claude plugin test .`. Expected: all PASS.
- [ ] **Step 5: Commit** `git add hooks/lib/header.ts test/header.test.ts types/index.d.ts && git commit -m "Header lines from the working copy"`

### Task 2: The pane draws the header

**Files:**
- Modify: `hooks/lib/pane.tsx` (`PaneState`, `renderPane`)
- Modify: `hooks/register.tsx` (only the `state` object in the `ui.render` hook: add `header: await read($, headerAtom)`, and declare `headerAtom` next to the other atoms: `atom({ plugin: 'brindley-sidebar', key: 'header' } as const, null as Header | null, { shape: 'header-1' })`)
- Test: `test/pane.test.tsx`

**Interfaces:**
- Consumes: `Header` (Task 1)
- Produces: `PaneState = { load; view; expanded; header: Header | null }`; the `headerAtom` const in `register.tsx` (Task 3 writes it)

- [ ] **Step 1: Write the failing tests** in `test/pane.test.tsx`. Add `header: 'header-1'` to `SHAPES` and `header?: Header | null` to `Seeds`.
  - `the header heads the list`: seed `load: ok()` and `header: {project:'proj', place:'feat-a · main'}`. The first two `Text`s are `'proj'` (`props.bold === true`) and `'feat-a · main'` (`props.dimColor === true`), and the counts line is still found.
  - `the header heads the detail view`: seed a detail view as in the existing detail test, plus a header. The texts include `'proj'`, which comes before `'at#2 Blocked thing'`.
  - `the header heads the no-collections reason`: texts equal `['proj', 'No Brindley collections in this repository']` when place is null (no second line).
  - `the header heads loading`: `load: null`, so the texts are `['proj', 'feat-a · main', 'Loading initiatives…']`.
  - `a long project name is cut`: `bodyColumns: 12` and project `'x'.repeat(30)`. The first Text ends with `…` and is at most 12 characters.
  - Existing tests leave `header` unseeded (null), which draws no header. They must still pass unchanged.
- [ ] **Step 2: Run** `claude plugin test .`. Expected: the new tests FAIL.
- [ ] **Step 3: Implement.** In `renderPane`, build the header lines once (null header → none). Wrap each of the four current returns in `<Box flexDirection="column">{headerLines}{body}</Box>`; with no header, return the body as it is today. A small helper inside `pane.tsx` is enough.
- [ ] **Step 4: Run** `claude plugin test .`. Expected: all PASS.
- [ ] **Step 5: Commit** `git add hooks/lib/pane.tsx hooks/register.tsx test/pane.test.tsx && git commit -m "Pane draws the project header"`

### Task 3: Detect at each load, plus the README

**Files:**
- Modify: `hooks/register.tsx`
- Modify: `README.md` (a short paragraph and the example block at the top)
- Test: `test/register.test.tsx`

**Interfaces:**
- Consumes: `headerOf` (Task 1), `headerAtom` (Task 2)
- Produces: `async function detectHeader($: EngineInterface): Promise<void>` in `register.tsx`

- [ ] **Step 1: Write the failing tests** in `test/register.test.tsx`. Add to `world()` a `vcs: null as unknown` field (with a `failVcs` flag) and a handler `on('vcs.detect', () => w.failVcs ? { deny: 'no' } : { value: w.vcs })`. If the kit spells a rejection differently, follow how `mcp.call` denies in this file.
  - `the header shows project and branch after session start`: `w.vcs = {vcs:'git', root:'/d/proj', mainRoot:'/d/proj', branch:'main', revision:'r', defaultBranch:'main', remote:null}`. Start, mount, and the first Texts are `'proj'` and `'main'`.
  - `a branch switch shows within one refresh`: change `w.vcs.branch` to `'next'`, call `w.clock.advance(5000)`, and the Text `'next'` is found.
  - `detection failing falls back to the session folder and the list still loads`: `w.failVcs = true`. The first Text is the session root's folder name (`'r'` for cwd `/r`; if the kit's `session.root` differs, assert on what `$.session.root()` returns there), and the counts line `'3 active, 0 draft · 0 deferred, 0 done'` is found.
- [ ] **Step 2: Run** `claude plugin test .`. Expected: the new tests FAIL.
- [ ] **Step 3: Implement** `detectHeader`:
  - Read `root = await $.session.root()`.
  - `copy = await $.vcs.detect({ path: root })` inside try/catch; on any error, copy is null.
  - `await update($, headerAtom, () => headerOf(copy, root))`.
  - Call it from `loadNow` as `void detectHeader($)` before awaiting `loadSnapshot`, so it runs beside the load and never delays it. Also catch at the call site so a rejection can't go unhandled.
- [ ] **Step 4: Run** `claude plugin test .`. Expected: all PASS, including every earlier test.
- [ ] **Step 5: README.** Put the two header lines at the top of the example block, and add one bullet before **Counts**: "**Header.** The project (the main repository's folder), then the worktree and branch, so each window says where it is." Then commit with `git add hooks/register.tsx test/register.test.tsx README.md && git commit -m "Detect the working copy at each load"`.

## Open questions

_None._

## Acceptance criteria

- [x] The pane's first line is the project name, bold, in the loading, no-collections, list and detail states.
- [x] In a git worktree, line 1 is the main repository's folder name and line 2 is `<worktree> · <branch>` (once when equal).
- [x] In the main checkout, line 2 is the branch; on a detached HEAD, the short revision.
- [x] Outside a repository, or when detection fails, line 1 is the session root's folder name and line 2 is absent; the rest of the pane is unaffected.
- [x] Switching branch shows in the header within one refresh.
- [x] Lines are truncated to the pane width.
- [x] README describes the header.
- [x] Tests cover the header derivation and its rendering in each view.
