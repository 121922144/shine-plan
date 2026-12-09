import type { StarJarState } from './starJarState'
export type StarJarRemote = { state: StarJarState | null; revision: number | null; backedUpAt: number | null }
export type StarJarLocal = { state: StarJarState; baseRevision: number | null; baseSerialized: string | null }
export const serializeStarJars = (state: StarJarState) => JSON.stringify(state)
export const hasStarJarData = (state: StarJarState) => state.jars.length > 0 || state.records.length > 0 || Object.keys(state.tasks).length > 0
// A missing local baseline is not permission to overwrite a populated cloud account.
export function decideStarJarSync(local: StarJarLocal, remote: StarJarRemote): 'push' | 'pull' | 'equal' | 'conflict' {
  if (remote.state === null) return local.baseRevision === null ? 'push' : 'conflict'
  const current = serializeStarJars(local.state), cloud = serializeStarJars(remote.state)
  if (current === cloud) return 'equal'
  if (local.baseRevision === null) return hasStarJarData(local.state) ? 'conflict' : 'pull'
  if (current === local.baseSerialized) return 'pull'
  if (cloud === local.baseSerialized && local.baseRevision === remote.revision) return 'push'
  return 'conflict'
}
