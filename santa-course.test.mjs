import test from "node:test";
import assert from "node:assert/strict";
import { SANTA_STAGES, getSantaQueue, prepareSantaShort, checkSantaHandoff, SANTA_COMPETITION_ID, createSantaDraft, calculateSantaScore, getSantaRanking, getSantaClassification } from "./santa-course.mjs";

const full = (overrides = {}) => ({ ...createSantaDraft("a"), hits: { baubles: 2, sleigh: 5, advent: 5, tree: 5, ladder: 0, cds: 5, chimney: 5, rest: 5 }, ladderCompleted: "yes", giftsPlaced: "yes", time: "100", ...overrides });
const shooter = (id, extra = {}) => ({ id, name: id, competitionClass: "A", competitionDiscipline: "Geweer", ...extra });
const record = (id, shooterId, draft = full(), extra = {}) => ({ id, shooterId, competitionId: SANTA_COMPETITION_ID, santaInput: draft, time: draft.time, status: draft.status, createdAt: "2026-12-10T12:00:00Z", ...extra });

test("zeven stages hebben samen 600 punten; stage 1 valt buiten Comstock", () => {
  assert.equal(SANTA_STAGES.length, 7);
  assert.equal(SANTA_STAGES.reduce((sum, stage) => sum + stage.maximum, 0), 600);
  const calc = calculateSantaScore(full());
  assert.equal(calc.net, 600);
  assert.equal(calc.precisionNet, 100);
  assert.equal(calc.dynamicNet, 500);
  assert.equal(calc.result, 500);
  const slow = calculateSantaScore(full({ time: "200" }));
  assert.equal(slow.precisionNet, 100);
  assert.equal(slow.result, 250);
});

test("lege stage is geen nul; ongeldige aantallen, keuzes en tijden worden geweigerd", () => {
  assert.throws(() => calculateSantaScore(createSantaDraft()), /Vul het aantal/);
  for (const stage of SANTA_STAGES) for (const hits of ["", -1, 0.5, stage.max + 1, NaN, Infinity]) {
    assert.throws(() => calculateSantaScore(full({ hits: { ...full().hits, [stage.id]: hits } })));
  }
  for (const time of ["", "0", "-1", "300,01", "nee", Infinity]) assert.throws(() => calculateSantaScore(full({ time })), /looptijd/);
  assert.equal(calculateSantaScore(full({ time: "125,50" })).time, 125.5);
  assert.equal(calculateSantaScore(full({ time: "300" })).time, 300);
  assert.throws(() => calculateSantaScore(full({ status: "unknown" })), /status/);
});

test("stage 4 telt 0 t/m 5 boomtreffers van 20 punten en vereist expliciete invoer", () => {
  assert.equal(createSantaDraft().hits.tree, "");
  const withTree = (tree) => full({ hits: { ...full().hits, tree } });
  for (let hits = 0; hits <= 5; hits++) {
    const calc = calculateSantaScore(withTree(String(hits)));
    assert.equal(calc.stages[3].treeHits, hits);
    assert.equal(calc.stages[3].net, hits * 20);
    assert.equal(calc.dynamicNet, 400 + hits * 20);
    assert.equal(calc.net, 500 + hits * 20);
  }
  for (const input of ["", " ", null, undefined, -1, 0.5, 6, NaN, Infinity]) {
    assert.throws(() => calculateSantaScore(withTree(input)), /kerstboom/);
  }
  assert.throws(() => calculateSantaScore(full({ ladderCompleted: "no" })), /uitgevoerde/);
  assert.equal(calculateSantaScore({ ...withTree(0), ladderCompleted: "no" }).dynamicNet, 400);
});

test("oude rondes behouden hun ladderpunten zonder fictieve boomtreffers in het klassement", () => {
  const old = full();
  delete old.hits.tree;
  old.hits.ladder = 2;
  const current = full({ hits: { ...full().hits, tree: 3, ladder: 1 } });
  const [group] = getSantaRanking([record("a", "a", old), record("b", "b", current)], [shooter("a"), shooter("b")]);
  assert.equal(group.entries[0].calc.stages[3].treeHits, null);
  assert.equal(group.entries[0].calc.stages[3].net, 50);
  assert.equal(group.entries[1].calc.stages[3].net, 35);
  assert.equal(group.bestHitfactor, 4.5);
});

test("kerstbalstraf blijft in eigen stage en zakt niet onder nul", () => {
  const partial = calculateSantaScore(full({ hits: { ...full().hits, tree: 1, ladder: 1 } }));
  assert.equal(partial.penaltyPoints, 20);
  assert.equal(partial.net, 500);
  assert.equal(calculateSantaScore(full({ hits: { ...full().hits, ladder: 2 } })).dynamicNet, 450);
  const calc = calculateSantaScore(full({ hits: { ...full().hits, ladder: 5 } }));
  assert.equal(calc.stages.find((s) => s.id === "ladder").penalty, 125);
  assert.equal(calc.penaltyPoints, 100);
  assert.equal(calc.rawPoints - calc.penaltyPoints, calc.net);
  assert.equal(calc.dynamicNet, 400);
  assert.equal(calc.net, 500);
  assert.throws(() => calculateSantaScore(full({ ladderCompleted: "no", hits: { ...full().hits, ladder: 1 } })), /uitgevoerde/);
});

test("cadeaubonus is apart van kaarsen; geen kaarsen levert nog wel bonus op", () => {
  assert.equal(calculateSantaScore(full({ giftsPlaced: "no" })).dynamicNet, 450);
  const result = calculateSantaScore(full({ hits: { ...full().hits, chimney: 0 } }));
  assert.equal(result.stages.find((s) => s.id === "chimney").net, 50);
});

test("DQ en einde wedstrijd kunnen met onvolledige invoer en krijgen nul", () => {
  for (const status of ["dq", "ended"]) {
    const result = calculateSantaScore({ ...createSantaDraft(), status });
    assert.equal(result.net, 0);
    assert.equal(result.result, 0);
  }
});

test("eerste ronde telt, ook na wijziging; oefenen en andere competities wijzigen de referentie niet", () => {
  const scores = [record("first", "a", full({ time: "200" }), { updatedAt: "2026-12-12" }), record("practice", "a", full({ time: "1" }), { createdAt: "2026-12-11" }), record("b", "b"), record("other", "a", full({ time: "0.01" }), { competitionId: "internal-christmas-v1" })];
  const [group] = getSantaRanking(scores, [shooter("a"), shooter("b")]);
  assert.equal(group.bestHitfactor, 5);
  assert.deepEqual(group.entries.map((e) => [e.score.id, e.result]), [["b", 600], ["first", 350]]);
});

test("referentie is per discipline én klasse, vastgelegd bij opslag", () => {
  const scores = [record("a", "a", full({ time: "200" })), record("b", "b"), record("c", "c", full({ time: "1" })), record("d", "d", full(), { santaClassification: { discipline: "Geweer", competitionClass: "B", optic: false } })];
  const groups = getSantaRanking(scores, [shooter("a"), shooter("b"), shooter("c", { competitionDiscipline: "Pistool" }), shooter("d")]);
  assert.equal(groups.length, 3);
  assert.equal(groups.find((g) => g.label === "Geweer · Klasse A").entries.find((e) => e.shooter.id === "a").result, 350);
  assert.equal(groups.find((g) => g.label === "Geweer · Klasse B").entries[0].result, 600);
});

test("één klassement met 7,5% aftrek over de hele gewogen eindscore voor optiek", () => {
  const scores = [
    record("jan", "jan", full({ hits: { ...full().hits, advent: 0, tree: 4 } })),
    record("piet", "piet", full({ hits: { ...full().hits, baubles: 1 } })),
    record("kees", "kees", full({ hits: { ...full().hits, tree: 4 } })),
  ];
  const groups = getSantaRanking(scores, [
    shooter("jan", { optic: false }), shooter("piet", { optic: true }), shooter("kees", { optic: true }),
  ]);
  assert.equal(groups.length, 1);
  assert.equal(groups[0].bestHitfactor, 5);
  assert.deepEqual(groups[0].entries.map((e) => [e.position, e.shooter.id, e.baseResult, e.result]), [
    [1, "kees", 580, 536.5],
    [2, "piet", 550, 508.75],
    [3, "jan", 480, 480],
  ]);
});

test("ook een oudere ronde krijgt 7,5% aftrek op basis van de destijds vastgelegde optiek", () => {
  const [group] = getSantaRanking([record("a", "a", full(), { christmasRules: { version: 3, opticMultiplier: 0.85 }, santaClassification: { discipline: "Geweer", competitionClass: "A", optic: true } })], [shooter("a", { optic: false })]);
  assert.equal(group.entries[0].result, 555);
  assert.deepEqual(getSantaClassification({ level: "Gevorderd", discipline: "Rifle", optic: true }), { competitionClass: "B", discipline: "Geweer", optic: true });
});

test("gelijke resultaten delen een plaats; DQ en einde tellen niet als beste hitfactor", () => {
  const [group] = getSantaRanking([record("a", "a"), record("b", "b"), record("c", "c", full({ status: "dq", time: "1" })), record("d", "d", full({ status: "ended", time: "1" }))], [shooter("a"), shooter("b"), shooter("c"), shooter("d")]);
  assert.equal(group.bestHitfactor, 5);
  assert.deepEqual(group.entries.map((e) => [e.result, e.position]), [[600, 1], [600, 1], [0, 3], [0, null]]);
});

test("nul dynamische punten veroorzaken geen deling door nul of tijdsbonus", () => {
  const zero = full({ hits: { baubles: 2, sleigh: 0, advent: 0, tree: 0, ladder: 0, cds: 0, chimney: 0, rest: 0 }, ladderCompleted: "no", giftsPlaced: "no" });
  const [group] = getSantaRanking([record("a", "a", zero)], [shooter("a")]);
  assert.equal(group.bestHitfactor, 0);
  assert.equal(group.entries[0].result, 100);
});

test("korte baan bewaart ook nul expliciet, zonder tijd of klassement", () => {
  const state = { shooters: [shooter("a", { active: true, optic: true })], scores: [], santaQueue: [] };
  const submit = (hits) => prepareSantaShort(state, { shooterId: "a", hits }, "open", "2026-12-19T09:00:00Z");
  for (const invalid of ["", null, -1, 0.5, 3]) assert.throws(() => submit(invalid));
  const row = submit("0");
  assert.equal(row.hits, 0);
  assert.equal(row.classification.optic, true);
  state.santaQueue.push(row);
  assert.deepEqual(getSantaRanking(state.scores, state.shooters), []);
  assert.throws(() => submit(1), /al in de wachtrij/);
  assert.throws(() => checkSantaHandoff(state, full()), /lange baan/);
});

test("wachtrij volgt aankomsttijd en blijft gesloten na verwijderen of afronden op een ander apparaat", () => {
  const a = { id: "qa", shooterId: "a", hits: 0, createdAt: "10:00", updatedAt: "10:10" };
  const b = { id: "qb", shooterId: "b", hits: 1, createdAt: "10:01", updatedAt: "10:01" };
  const queue = [b, a, { ...b, hits: 3 }, null];
  assert.deepEqual(getSantaQueue(queue), [a, b]);
  assert.deepEqual(getSantaQueue(queue, [{ id: "qa", at: "10:07" }]), [b]);
  assert.deepEqual(getSantaQueue(queue, [], [{ santaQueueId: "qb" }]), [a]);
  assert.deepEqual(getSantaQueue(undefined), []);
});

test("lange baan controleert schutter en laatste versie van stage 1", () => {
  const state = { shooters: [shooter("a", { active: true })], scores: [], santaQueue: [] };
  const row = prepareSantaShort(state, { shooterId: "a", hits: "2" }, "qa", "10:00");
  state.santaQueue.push(row);
  const draft = full({ queueId: "qa", queueVersion: "10:00" });
  assert.equal(checkSantaHandoff(state, draft), row);
  assert.throws(() => checkSantaHandoff(state, { ...draft, shooterId: "b" }), /wachtrij/);
  assert.throws(() => checkSantaHandoff(state, { ...draft, hits: { baubles: 1 } }), /gewijzigd/);
  state.shooters[0].optic = true;
  const correction = { shooterId: "a", hits: "1", editId: row.id, version: row.updatedAt };
  state.santaQueue = [prepareSantaShort(state, correction, "new", "10:03")];
  const changed = state.santaQueue[0];
  assert.equal(changed.id, row.id);
  assert.equal(changed.createdAt, row.createdAt);
  assert.equal(changed.classification.optic, false);
  assert.throws(() => checkSantaHandoff(state, draft), /gewijzigd/);
  assert.throws(() => prepareSantaShort(state, correction, "new", "10:04"), /gewijzigd/);
  draft.queueVersion = changed.updatedAt;
  draft.hits.baubles = String(changed.hits);
  assert.equal(checkSantaHandoff(state, draft), changed);
  assert.equal(calculateSantaScore(draft).net, 550);
  state.scores.push({ santaQueueId: row.id });
  assert.throws(() => checkSantaHandoff(state, draft), /wachtrij/);
});
