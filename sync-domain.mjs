import { isSantaRevisionConfirmed } from "./santa-score-edit.mjs?v=171";
export function getMissingScoreIds(localState, remoteState) {
  const remoteIds = new Set((remoteState?.scores || []).map((score) => String(score?.id || "")).filter(Boolean));
  return (localState?.scores || [])
    .map((score) => String(score?.id || ""))
    .filter((id) => id && !remoteIds.has(id));
}

export function isScoreStateConfirmed(localState, remoteState, expectedScoreIds = []) {
  if (getMissingScoreIds(localState, remoteState).length || !isSantaQueueConfirmed(localState, remoteState)) return false;
  const remoteIds = new Set((remoteState?.scores || []).map((score) => String(score?.id || "")).filter(Boolean));
  if ((localState.scores || []).some((score) => !isSantaRevisionConfirmed(score, remoteState.scores?.find((remote) => remote.id === score.id)))) return false;
  return expectedScoreIds.every((id) => {
    const local = localState.scores?.find((score) => score.id === id);
    const remote = remoteState.scores?.find((score) => score.id === id);
    return remoteIds.has(String(id)) && isSantaRevisionConfirmed(local, remote);
  });
}

// Controleer ook een correctie met hetzelfde id en een gelijktijdige afronding.
export function isSantaQueueConfirmed(local, remote) {
  const waiting = new Map((remote.santaQueue || []).map((row) => [row.id, row]));
  const closed = new Set((remote.deletedIds || []).map((row) => row.id));
  for (const score of remote.scores || []) if (score.santaQueueId) closed.add(score.santaQueueId);
  for (const row of local.santaQueue || []) {
    const other = waiting.get(row.id);
    if (!closed.has(row.id) && (!other || other.updatedAt < row.updatedAt ||
      (other.updatedAt === row.updatedAt && other.hits !== row.hits))) return false;
  }
  return !(local.deletedIds || []).some((row) => waiting.has(row.id));
}
