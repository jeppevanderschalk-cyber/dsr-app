import test from "node:test";
import assert from "node:assert/strict";
import { getMissingScoreIds, isScoreStateConfirmed } from "./sync-domain.mjs";

test("bevestigt pas wanneer alle lokale scores in de cloud staan", () => {
  const local = { scores: [{ id: "a" }, { id: "b" }] };
  assert.equal(isScoreStateConfirmed(local, { scores: [{ id: "a" }] }), false);
  assert.equal(isScoreStateConfirmed(local, { scores: [{ id: "a" }, { id: "b" }] }), true);
});

test("controleert de specifiek zojuist opgeslagen score", () => {
  const state = { scores: [{ id: "a" }] };
  assert.equal(isScoreStateConfirmed(state, state, ["a"]), true);
  assert.equal(isScoreStateConfirmed(state, state, ["nieuw"]), false);
});

test("rapporteert ontbrekende score-id's", () => {
  assert.deepEqual(getMissingScoreIds({ scores: [{ id: "a" }, { id: "b" }] }, { scores: [{ id: "b" }] }), ["a"]);
});

test("bevestigt de korte baan pas na teruglezen van de juiste score of de afgeronde ronde", () => {
  const row = { id: "q", updatedAt: "10:00", hits: 1 };
  const state = { santaQueue: [row] };
  assert.equal(isScoreStateConfirmed(state, {}), false);
  assert.equal(isScoreStateConfirmed(state, { santaQueue: [{ ...row, updatedAt: "09:59" }] }), false);
  assert.equal(isScoreStateConfirmed(state, { santaQueue: [{ ...row, hits: 2 }] }), false);
  assert.equal(isScoreStateConfirmed(state, state), true);
  assert.equal(isScoreStateConfirmed(state, { scores: [{ santaQueueId: "q" }] }), true);
  assert.equal(isScoreStateConfirmed(state, { deletedIds: [{ id: "q" }] }), true);
  assert.equal(isScoreStateConfirmed({ deletedIds: [{ id: "q" }] }, state), false);
});
