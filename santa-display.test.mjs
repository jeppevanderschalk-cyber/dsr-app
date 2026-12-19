import test from "node:test";
import assert from "node:assert/strict";
import { getSantaDisplayRanking, getSantaIpadData, getLatestSantaScore } from "./santa-display.mjs";
import { SANTA_COMPETITION_ID, createSantaDraft } from "./santa-course.mjs";

const shooter = (id, extra = {}) => ({ id, name: id, active: true, competitionClass: "A", competitionDiscipline: "Pistool", ...extra });
const score = (id, shooterId, extra = {}) => ({ id, shooterId, competitionId: SANTA_COMPETITION_ID, stageId: "santa-run-2026", createdAt: "2026-12-19T10:00:00Z", updatedAt: "2026-12-19T10:00:00Z", status: "normal", time: 100, santaInput: { hits: { baubles: 2, sleigh: 5, advent: 5, tree: 5, ladder: 0, cds: 5, chimney: 5, rest: 5 }, ladderCompleted: "yes", giftsPlaced: "yes" }, ...extra });
const state = (scores, shooters = [shooter("a"), shooter("b")], extra = {}) => ({ scores, shooters, santaQueue: [], deletedIds: [], ...extra });

test("voltooide Santa Run levert zeven stages en dezelfde score op voor alle schermen", () => {
  const data = state([score("first", "a")]);
  const [item] = getSantaDisplayRanking(data);
  assert.equal(item.completedStages, 7);
  assert.equal(item.totalStages, 7);
  assert.equal(item.overallScore, 600);
  assert.equal(item.stageResults.length, 7);
  assert.equal(item.stageResults[0].time, 0);
  assert.equal(item.totalDynamicTime, 100);
  assert.equal(item.position, 1);
  const ipad = getSantaIpadData(data);
  assert.equal(ipad.entry.result, item.overallScore);
  assert.equal(ipad.calc.stages.length, 7);
  assert.equal(getSantaDisplayRanking(data, { completeOnly: true }).length, 1);
});

test("losse stage 1 blijft een wachtrij-item en wordt geen afgeronde ronde", () => {
  const data = state([], undefined, { santaQueue: [{ id: "q", shooterId: "a", hits: 1, createdAt: "2026-12-19", updatedAt: "2026-12-19" }] });
  const item = getSantaDisplayRanking(data).find((item) => item.shooter.id === "a");
  assert.equal(item.completedStages, 1);
  assert.equal(item.precisionContribution, 50);
  assert.equal(item.overallScore, 0);
  assert.equal(item.position, 0);
  assert.equal(getLatestSantaScore(data), null);
  assert.equal(getSantaIpadData(data), null);
  assert.equal(getSantaDisplayRanking(data, { completeOnly: true }).length, 0);
});

test("nieuwste afgeronde ronde is zichtbaar, oefenen verandert de wedstrijdscore niet", () => {
  const practice = score("practice", "a", { createdAt: "2026-12-19T11:00:00Z", updatedAt: "2026-12-19T11:00:00Z", time: 10 });
  const data = state([score("first", "a"), practice]);
  assert.equal(getLatestSantaScore(data).id, "practice");
  assert.equal(getLatestSantaScore(data, "first").id, "first");
  const ipad = getSantaIpadData(data);
  assert.equal(ipad.practice, true);
  assert.equal(ipad.calc.time, 10);
  assert.equal(ipad.entry.calc.time, 100);
  assert.equal(getSantaDisplayRanking(data)[0].extraRoundsCount, 1);
});

test("andere wedstrijden worden nooit als een Santa Run-afronding getoond", () => {
  const data = state([score("old", "a", { competitionId: "internal-competition-v1", stageId: "stage-long" })]);
  assert.equal(getLatestSantaScore(data), null);
  assert.equal(getSantaIpadData(data), null);
  assert.equal(getSantaDisplayRanking(data).every((item) => item.completedStages === 0), true);
});

test("klasse, discipline, optic en gedeelde plaatsen volgen dezelfde wedstrijdregistratie", () => {
  const data = state([score("a", "a"), score("b", "b"), score("c", "c", { santaClassification: { discipline: "Geweer", competitionClass: "B", optic: true } })], [shooter("a"), shooter("b"), shooter("c")]);
  const pistol = getSantaDisplayRanking(data, { discipline: "Pistool", level: "A" });
  assert.deepEqual(pistol.map((item) => item.position), [1, 1]);
  const [rifle] = getSantaDisplayRanking(data, { discipline: "Geweer", level: "B" });
  assert.equal(rifle.opticPenalty, 7.5);
  assert.equal(rifle.overallScore, 555);
  assert.equal(getSantaIpadData(data, "c").topThree.length, 1);
});

test("DQ geeft nul, zeven afgehandelde stages en geen podiumplaats", () => {
  const data = state([score("dq", "a", { status: "dq", time: 0, santaInput: createSantaDraft("a") })]);
  const item = getSantaDisplayRanking(data).find((item) => item.shooter.id === "a");
  assert.equal(item.overallScore, 0);
  assert.equal(item.completedStages, 7);
  assert.equal(item.position, 0);
  assert.equal(getSantaIpadData(data).topThree.length, 0);
});
