const SANTA_ID = "internal-santa-run-2026-v2";

export function getSantaScoreVersion(score) {
  return String(score?.santaRevisionId || score?.updatedAt || score?.createdAt || "");
}

export function assertSantaScoreEditable(score, draft, sharedScore = score) {
  if (!score || !sharedScore || score.competitionId !== SANTA_ID || sharedScore.competitionId !== SANTA_ID) {
    throw new Error("Deze opgeslagen ronde is niet meer beschikbaar. Er is niets gewijzigd.");
  }
  if (score.id !== draft.editScoreId || score.shooterId !== draft.shooterId) {
    throw new Error("Een correctie moet bij dezelfde schutter en ronde blijven.");
  }
  if (!draft.editVersion || getSantaScoreVersion(score) !== draft.editVersion || getSantaScoreVersion(sharedScore) !== draft.editVersion) {
    throw new Error("Deze score is intussen op een ander apparaat gewijzigd. Open de ronde opnieuw om de nieuwste versie te controleren. Jouw invoer staat nog in het formulier.");
  }
}

export function getSantaRevisionHistory(score, at) {
  if (!score) return [];
  const previous = structuredClone(score);
  delete previous.santaRevisions;
  previous.archivedAt = at;
  return [...(score.santaRevisions || []), previous];
}

const canonical = (value) => {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === "object") return Object.fromEntries(Object.keys(value).sort().map((key) => [key, canonical(value[key])]));
  return value;
};

// Een bestaand id alleen bewijst niet dat een scorecorrectie is opgeslagen.
export function isSantaRevisionConfirmed(local, remote) {
  if (!local?.santaRevisionId || local.competitionId !== SANTA_ID) return true;
  if (!remote || remote.santaRevisionId !== local.santaRevisionId) return false;
  const fields = ["shooterId", "createdAt", "santaInput", "santaClassification", "time", "status", "notes", "net", "signatureDataUrl", "santaRevisions"];
  return fields.every((key) => JSON.stringify(canonical(local[key])) === JSON.stringify(canonical(remote[key])));
}
