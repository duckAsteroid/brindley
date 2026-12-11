import { expect, test } from 'claude-code/testing'

import { headerOf } from '../hooks/lib/header'

const copy = (over: { root?: string; mainRoot?: string | null; branch?: string | null; revision?: string | null }) => ({
  root: '/d/proj',
  mainRoot: '/d/proj',
  branch: 'main',
  revision: 'abc1234def',
  ...over,
})

const WT = '/d/proj/.claude/worktrees/feat-a'

test('main checkout shows the branch', () => {
  expect(headerOf(copy({}), '/x')).toEqual({ project: 'proj', place: 'main' })
})

test('worktree shows worktree · branch', () => {
  expect(headerOf(copy({ root: WT, branch: 'fix-title' }), '/x')).toEqual({ project: 'proj', place: 'feat-a · fix-title' })
})

test('worktree named as its branch shows it once', () => {
  expect(headerOf(copy({ root: WT, branch: 'feat-a' }), '/x').place).toBe('feat-a')
})

test('detached HEAD shows the short revision', () => {
  expect(headerOf(copy({ branch: null }), '/x').place).toBe('abc1234')
})

test('worktree on a detached HEAD shows worktree · revision', () => {
  expect(headerOf(copy({ root: WT, branch: null }), '/x').place).toBe('feat-a · abc1234')
})

test('null mainRoot is the main checkout', () => {
  expect(headerOf(copy({ mainRoot: null }), '/x')).toEqual({ project: 'proj', place: 'main' })
})

test('no branch or revision leaves place null', () => {
  expect(headerOf(copy({ branch: null, revision: null }), '/x').place).toBeNull()
})

test('trailing slashes are ignored', () => {
  expect(headerOf(copy({ root: '/d/proj/', mainRoot: '/d/proj/' }), '/x')).toEqual({ project: 'proj', place: 'main' })
})

test('no working copy uses the fallback root', () => {
  expect(headerOf(null, '/d/plain/')).toEqual({ project: 'plain', place: null })
})

test('Windows paths use the last folder', () => {
  const win = { root: 'C:\\d\\proj\\', mainRoot: 'C:\\d\\proj', branch: 'main', revision: null }
  expect(headerOf(win, 'C:\\x')).toEqual({ project: 'proj', place: 'main' })
  expect(headerOf(null, 'C:\\d\\plain\\')).toEqual({ project: 'plain', place: null })
})
