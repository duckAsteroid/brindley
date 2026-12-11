// The pane's header: the project, then the worktree or branch.

import type { Header } from '../../types'

/** What the header reads of `$.vcs.detect`'s working copy. */
export type WorkingCopy = { root: string; mainRoot: string | null; branch: string | null; revision: string | null }

const folderName = (path: string): string => path.split(/[\\/]/).filter(Boolean).at(-1) ?? path

/**
 * The project is the main checkout's folder, so every worktree of a repository
 * shares it. The place is the branch, or the short revision on a detached
 * HEAD, after the worktree's folder when not in the main checkout.
 */
export function headerOf(copy: WorkingCopy | null, fallbackRoot: string): Header {
  if (copy === null) return { project: folderName(fallbackRoot), place: null }
  const main = copy.mainRoot ?? copy.root
  const at = copy.branch ?? copy.revision?.slice(0, 7) ?? null
  const trim = (path: string) => path.replace(/[\\/]+$/, '')
  const worktree = trim(copy.root) === trim(main) ? null : folderName(copy.root)
  const parts = worktree === null || worktree === at ? [at] : [worktree, at]
  const place = parts.filter((p): p is string => p !== null && p !== '').join(' · ')
  return { project: folderName(main), place: place === '' ? null : place }
}
