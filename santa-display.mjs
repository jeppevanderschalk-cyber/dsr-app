import { SANTA_COMPETITION_ID, SANTA_STAGES, SANTA_OPTIC_PERCENT, calculateSantaScore, getSantaRanking, getSantaClassification, getSantaQueue } from "./santa-course.mjs?v=169";

const santaScores = (state) => state.scores.filter((score) => score.competitionId === SANTA_COMPETITION_ID);

export function getLatestSantaScore(state, scoreId = "") {
  const scores = santaScores(state).filter((score) => state.shooters.some((shooter) => shooter.id === score.shooterId));
  if (scoreId) return scores.find((score) => score.id === scoreId) || null;
  return scores.slice().sort((a, b) => String(b.updatedAt || b.createdAt).localeCompare(String(a.updatedAt || a.createdAt)) || String(b.id).localeCompare(String(a.id)))[0] || null;
}

// Alle schermen gebruiken dezelfde wedstrijdronde, klasse en puntentelling.
export function getSantaDisplayRanking(state, { discipline = "all", level = "all", completeOnly = false } = {}) {
  const scores = santaScores(state);
  const entries = new Map(getSantaRanking(scores, state.shooters).flatMap((group) => group.entries).map((entry) => [entry.shooter.id, entry]));
  const queue = getSantaQueue(state.santaQueue || [], state.deletedIds || [], scores);
  return state.shooters.filter((shooter) => shooter.active || entries.has(shooter.id)).map((person) => {
    const entry = entries.get(person.id);
    const waiting = queue.find((row) => row.shooterId === person.id);
    const classification = entry?.classification || waiting?.classification || getSantaClassification(person);
    const shooter = { ...person, optic: classification.optic };
    const calc = entry?.calc;
    const precision = calc?.precisionNet ?? (waiting ? waiting.hits * 50 : 0);
    const completedStages = entry ? 7 : waiting ? 1 : 0;
    const rounds = scores.filter((score) => score.shooterId === person.id);
    const stageResults = SANTA_STAGES.map((stage, index) => {
      const completed = Boolean(entry || (index === 0 && waiting));
      const points = calc?.stages[index].net ?? (index === 0 ? precision : 0);
      return {
        stage: { ...stage, maxPoints: stage.maximum, scoringType: index === 0 ? "precision" : "hitfactor", santa: true },
        score: completed ? { ...(entry?.score || {}), net: points, time: index === 0 ? 0 : calc?.time || 0 } : null,
        extraRounds: [], completed, points, percentage: points / stage.maximum * 100, precisionPercentage: points / stage.maximum * 100, speedPercentage: 0, time: index === 0 ? 0 : calc?.time || 0,
        contribution: index === 0 ? precision : calc?.dynamicNet > 0 ? entry.dynamicContribution * points / calc.dynamicNet : 0,
      };
    });
    return {
      shooter, discipline: classification.discipline, competitionClass: classification.competitionClass,
      caliber: person.caliber || (person.rimfire ? ".22" : "9mm"),
      precisionRaw: precision, precisionMaximum: 100, precisionPercentage: precision,
      precisionContribution: precision, dynamicContribution: entry?.dynamicContribution || 0,
      dynamicPercentage: (entry?.dynamicContribution || 0) / 5,
      baseOverallScore: entry?.baseResult || 0, overallScore: entry?.result || 0, hitfactor: entry?.result || 0,
      opticPenalty: classification.optic ? SANTA_OPTIC_PERCENT : 0,
      points: calc?.net ?? precision, time: calc?.time || 0, totalDynamicTime: calc?.time || 0,
      entries: entry ? 1 : 0, completedStages, totalStages: 7,
      status: entry ? entry.score.status === "dq" ? "DQ" : entry.score.status === "ended" ? "Einde wedstrijd" : "Compleet" : waiting ? "Wacht op lange baan" : "Voorlopig",
      stageResults, position: entry?.position || 0, extraRoundsCount: Math.max(0, rounds.length - 1),
      hypotheticalOverallScore: entry?.result || 0, santa: true,
    };
  }).filter((item) => (discipline === "all" || item.discipline === discipline) && (level === "all" || item.competitionClass === level) && (!completeOnly || item.completedStages === 7))
    .sort((a, b) => Number(a.status === "DQ") - Number(b.status === "DQ") || Number(b.completedStages === 7) - Number(a.completedStages === 7) || b.overallScore - a.overallScore || a.shooter.name.localeCompare(b.shooter.name, "nl"));
}

export function getSantaIpadData(state, scoreId = "") {
  const score = getLatestSantaScore(state, scoreId);
  if (!score) return null;
  const group = getSantaRanking(state.scores, state.shooters).find((group) => group.entries.some((entry) => entry.shooter.id === score.shooterId));
  const entry = group?.entries.find((entry) => entry.shooter.id === score.shooterId);
  if (!entry) return null;
  return {
    score, shooter: entry.shooter, classification: entry.classification, label: group.label,
    calc: calculateSantaScore({ ...score.santaInput, time: score.time, status: score.status || "normal" }),
    entry, practice: score.id !== entry.score.id,
    topThree: group.entries.filter((entry) => entry.score.status !== "dq").slice(0, 3),
  };
}
