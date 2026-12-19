// Santa Run uit document9.pdf. Eigen versie: eerdere kerstscores blijven intact.
export const SANTA_COMPETITION_ID = "internal-santa-run-2026-v2";
export const SANTA_OPTIC_PERCENT = 7.5;
export const SANTA_RULES = Object.freeze({ version: 4, scoring: "split-comstock", precisionMaximum: 100, dynamicMaximum: 500, timeLimit: 300, opticMultiplier: 1 - SANTA_OPTIC_PERCENT / 100 });
export const SANTA_TREE = Object.freeze({ id: "tree", targetLabel: "Treffers op de kerstboom", max: 5, value: 20 });
export const SANTA_STAGES = Object.freeze([
  { id: "baubles", label: "Stage 1 · Scherven brengen geluk", description: "Staand · dubbelloops jachtgeweer · 2 kerstballen · 50 punten per geraakte bal. Rustig, zonder tijdsdruk; buiten de looptijd.", targetLabel: "Geraakte kerstballen", max: 2, maximum: 100, value: 50 },
  { id: "sleigh", label: "Stage 2 · Arreslee", description: "Zittend vanuit de arreslee met geweer PCC · 5 schoten op 5 kerstballen · 10 punten per treffer.", targetLabel: "Geraakte kerstballen", max: 5, maximum: 50, value: 10 },
  { id: "advent", label: "Stage 3 · Adventskalender", description: "Staand · wapen ligt klaar met 2 magazijnen · 5 schoten op de feestdagen van de kalender · voorstel: 20 punten per geldige treffer.", targetLabel: "Geldige treffers op feestdagen", max: 5, maximum: 100, value: 20 },
  { id: "ladder", label: "Stage 4 · Ladder", description: "Ladder · voet(en) op de bovenste trede · 5 schoten op de kerstboom · +20 punten per treffer · −25 per geraakte kerstbal · minimaal 0 punten.", targetLabel: "Geraakte kerstballen (straf)", max: 5, maximum: 100, penalty: true },
  { id: "cds", label: "Stage 5 · Foute kerst Hits", description: "Houding vrij · beschiet de 5 kerst-cd’s · 10 punten per geraakte cd.", targetLabel: "Geraakte kerst-cd’s", max: 5, maximum: 50, value: 10 },
  { id: "chimney", label: "Stage 6 · Schoorsteen", description: "Houding vrij · plaats de cadeaus in de schoorsteen: +50 punten · schiet de 5 kaarsen omver · voorstel: 20 punten per kaars.", targetLabel: "Omgeschoten kaarsen", max: 5, maximum: 150, value: 20 },
  { id: "rest", label: "Stage 7 · Uitrusten", description: "Liggend · 10 punten per kleiduif · maximaal 5 duiven. Laatste schot is einde tijd.", targetLabel: "Geraakte kleiduiven", max: 5, maximum: 50, value: 10 },
]);

export function createSantaDraft(shooterId = "") {
  return { shooterId, hits: Object.fromEntries([...SANTA_STAGES, SANTA_TREE].map(({ id }) => [id, ""])), ladderCompleted: "", giftsPlaced: "", time: "", notes: "", editScoreId: "", status: "normal" };
}

export function calculateSantaStage(stage, draft, blocked = false) {
  const count = ({ id, max, targetLabel }) => {
    const input = draft.hits?.[id];
    if (input == null || String(input).trim() === "") {
      if (blocked) return 0;
      throw new Error(`Vul het aantal in bij ${stage.label} · ${targetLabel} (ook 0)`);
    }
    const hits = Number(input);
    if (!Number.isSafeInteger(hits) || hits < 0 || hits > max) throw new Error(`Ongeldig aantal bij ${stage.label} · ${targetLabel}: 0 t/m ${max}`);
    return hits;
  };
  const choice = (value, label) => {
    if (blocked && (value === "" || value == null)) return false;
    if (!["yes", "no"].includes(value)) throw new Error(`Kies ja of nee bij ${label}`);
    return value === "yes";
  };
  const hits = count(stage);
  if (stage.id === "ladder") {
    const completed = choice(draft.ladderCompleted, "ladder uitgevoerd");
    // In oudere rondes telde alleen de uitvoering. hits.ladder blijft het aantal strafballen.
    const treeHits = draft.hits && !Object.hasOwn(draft.hits, "tree") ? null : count(SANTA_TREE);
    if (!completed && (hits > 0 || treeHits > 0)) throw new Error("Laddertreffers vereisen een uitgevoerde ladderstage");
    const raw = treeHits === null ? (completed ? stage.maximum : 0) : treeHits * SANTA_TREE.value;
    const penalty = hits * 25;
    return { id: stage.id, hits, treeHits, raw, penalty, net: Math.max(0, raw - penalty), maximum: stage.maximum };
  }
  const giftsPlaced = stage.id === "chimney" && choice(draft.giftsPlaced, "cadeaus geplaatst");
  const raw = hits * stage.value + (giftsPlaced ? 50 : 0);
  return { id: stage.id, hits, raw, penalty: 0, net: raw, maximum: stage.maximum };
}

export function calculateSantaScore(draft) {
  if (!["normal", "ended", "dq"].includes(draft.status)) throw new Error("Kies een geldige status");
  const blocked = draft.status !== "normal";
  const stages = SANTA_STAGES.map((stage) => calculateSantaStage(stage, draft, blocked));
  const time = Number(String(draft.time ?? "").replace(",", "."));
  if (!Number.isFinite(time) || time < 0 || time > SANTA_RULES.timeLimit || (!blocked && time <= 0)) throw new Error("Vul de looptijd van stage 2 t/m 7 in: meer dan 0 en maximaal 300 seconden");
  const precisionNet = blocked ? 0 : stages[0].net;
  const dynamicNet = blocked ? 0 : stages.slice(1).reduce((sum, stage) => sum + stage.net, 0);
  const rawPoints = stages.reduce((sum, stage) => sum + stage.raw, 0);
  // De aftrek stopt bij nul per stage; een vijfde strafbal raakt geen andere stage.
  const penaltyPoints = stages.reduce((sum, stage) => sum + Math.min(stage.raw, stage.penalty), 0);
  const hitfactor = time > 0 ? dynamicNet / time : 0;
  return { stages, rawPoints, penaltyPoints, net: precisionNet + dynamicNet, precisionNet, dynamicNet, time, hitfactor, result: hitfactor * 100 };
}

export function getSantaClassification(shooter) {
  const rawClass = shooter?.competitionClass || shooter?.level;
  const competitionClass = ["A", "Wedstrijdschutter", "Open", "EPP wedstrijd", "Wedstrijdploeg dinsdagen", "IPSC/DSR wedstrijd schutter"].includes(rawClass) ? "A" : ["B", "Gevorderd", "Gevorderde schutter"].includes(rawClass) ? "B" : "C";
  const discipline = ["Rifle", "Geweer"].includes(shooter?.competitionDiscipline || shooter?.discipline) ? "Geweer" : "Pistool";
  return { competitionClass, discipline, optic: Boolean(shooter?.optic) };
}

export function getSantaRanking(scores, shooters) {
  const first = new Map();
  scores.filter((score) => score.competitionId === SANTA_COMPETITION_ID).slice()
    .sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)) || String(a.id).localeCompare(String(b.id)))
    .forEach((score) => { if (!first.has(score.shooterId)) first.set(score.shooterId, score); });
  const groups = new Map();
  for (const score of first.values()) {
    const shooter = shooters.find((person) => person.id === score.shooterId);
    if (!shooter) continue;
    const classification = score.santaClassification || getSantaClassification(shooter);
    const key = `${classification.discipline} · Klasse ${classification.competitionClass}`;
    if (!groups.has(key)) groups.set(key, []);
    // Recalculate from recorded input rather than trusting cached totals.
    const calc = calculateSantaScore({ ...score.santaInput, time: score.time, status: score.status || "normal" });
    groups.get(key).push({ score, shooter, classification, calc });
  }
  return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b, "nl")).map(([label, entries]) => {
    const bestHitfactor = Math.max(0, ...entries.filter(({ score }) => (score.status || "normal") === "normal").map(({ calc }) => calc.hitfactor));
    for (const entry of entries) {
      const { calc, classification, score } = entry;
      const normal = (score.status || "normal") === "normal";
      entry.dynamicContribution = normal && bestHitfactor > 0 ? 500 * calc.hitfactor / bestHitfactor : 0;
      entry.baseResult = normal ? calc.precisionNet + entry.dynamicContribution : 0;
      entry.result = entry.baseResult * (classification.optic ? SANTA_RULES.opticMultiplier : 1);
    }
    entries.sort((a, b) => Number(a.score.status === "dq") - Number(b.score.status === "dq") || b.result - a.result || a.shooter.name.localeCompare(b.shooter.name, "nl"));
    let position = 0;
    entries.forEach((entry, index) => {
      const previous = entries[index - 1];
      if (!previous || Math.abs(previous.result - entry.result) > 1e-9 || (previous.score.status === "dq") !== (entry.score.status === "dq")) position = index + 1;
      entry.position = entry.score.status === "dq" ? null : position;
    });
    return { label, bestHitfactor, entries };
  });
}

// De wachtrij staat los van scores. Een afgeronde of geschrapte inschrijving mag
// ook bij een afwijkende apparaatklok niet terugkomen uit een oude kopie.
export function getSantaQueue(entries, deletedIds = [], scores = []) {
  const closed = new Set(deletedIds.map((item) => item.id));
  for (const score of scores) if (score.santaQueueId) closed.add(score.santaQueueId);
  return (Array.isArray(entries) ? entries : [])
    .filter((item) => item?.id && item.shooterId && item.createdAt && item.updatedAt &&
      !closed.has(item.id) && Number.isInteger(item.hits) && item.hits >= 0 && item.hits <= SANTA_STAGES[0].max)
    .sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)) || String(a.id).localeCompare(String(b.id)));
}

export function prepareSantaShort(state, { shooterId, hits, editId, version }, id, now) {
  const shooter = state.shooters.find((s) => s.id === shooterId);
  const existing = state.santaQueue.find((row) => row.id === editId);
  if (!shooter || (!shooter.active && !existing)) throw new Error("Kies een actieve schutter");
  if (editId && (!existing || existing.shooterId !== shooterId || existing.updatedAt !== version)) {
    throw new Error("De wachtrij is gewijzigd. Controleer de schutter opnieuw.");
  }
  if (state.santaQueue.some((row) => row.shooterId === shooterId && row.id !== editId)) {
    throw new Error("Deze schutter staat al in de wachtrij");
  }
  const stage = calculateSantaStage(SANTA_STAGES[0], { hits: { baubles: hits } });
  return {
    id: existing?.id || id, shooterId, hits: stage.hits,
    classification: existing?.classification || getSantaClassification(shooter),
    createdAt: existing?.createdAt || now, updatedAt: now,
  };
}

export function checkSantaHandoff(state, draft) {
  if (draft.editScoreId) return null;
  const waiting = state.santaQueue.filter((row) => row.shooterId === draft.shooterId);
  if (!draft.queueId) {
    if (waiting.length) throw new Error("Stage 1 is al opgeslagen. Kies de schutter op de lange baan.");
    return null;
  }
  const item = waiting.find((row) => row.id === draft.queueId);
  if (!item || state.scores.some((score) => score.santaQueueId === item.id)) {
    throw new Error("Deze ronde staat niet meer in de wachtrij.");
  }
  if (draft.queueVersion !== item.updatedAt || String(draft.hits.baubles) !== String(item.hits)) {
    throw new Error("Stage 1 is gewijzigd. Controleer de score en laat opnieuw tekenen.");
  }
  return item;
}
