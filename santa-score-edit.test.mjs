import test from "node:test";
import assert from "node:assert/strict";
import { getSantaScoreVersion, assertSantaScoreEditable, getSantaRevisionHistory, isSantaRevisionConfirmed } from "./santa-score-edit.mjs";
import { isScoreStateConfirmed } from "./sync-domain.mjs";

const original = { id: "first", shooterId: "a", competitionId: "internal-santa-run-2026-v2", createdAt: "2026-12-19T10:00:00Z", updatedAt: "2026-12-19T10:00:00Z", santaInput: { hits: { baubles: 1, tree: 5 } }, net: 550, time: 100, signatureDataUrl: "original-signature", notes: "eerste ronde" };
const draft = { editScoreId: "first", shooterId: "a", editVersion: getSantaScoreVersion(original) };

test("bestaande ronde wordt alleen bij dezelfde schutter en laatste versie bewerkt", () => {
  assert.doesNotThrow(() => assertSantaScoreEditable(original, draft, structuredClone(original)));
  assert.throws(() => assertSantaScoreEditable(original, { ...draft, shooterId: "b" }), /dezelfde schutter/);
  assert.throws(() => assertSantaScoreEditable(null, draft), /niet meer beschikbaar/);
  assert.throws(() => assertSantaScoreEditable(original, draft, null), /niet meer beschikbaar/);
  assert.throws(() => assertSantaScoreEditable({ ...original, updatedAt: "later" }, draft), /ander apparaat/);
  assert.throws(() => assertSantaScoreEditable(original, draft, { ...original, santaRevisionId: "other-device" }), /ander apparaat/);
});

test("historie bewaart alle oorspronkelijke velden en de handtekening zonder recursieve duplicatie", () => {
  const history = getSantaRevisionHistory(original, "2026-12-19T11:00:00Z");
  assert.equal(history.length, 1);
  assert.deepEqual(history[0], { ...original, archivedAt: "2026-12-19T11:00:00Z" });
  history[0].santaInput.hits.baubles = 0;
  assert.equal(original.santaInput.hits.baubles, 1);
  const changed = { ...original, santaRevisionId: "v2", santaRevisions: history, time: 120 };
  const next = getSantaRevisionHistory(changed, "2026-12-19T12:00:00Z");
  assert.equal(next.length, 2);
  assert.equal(next[1].time, 120);
  assert.equal(next[1].signatureDataUrl, "original-signature");
  assert.equal(Object.hasOwn(next[1], "santaRevisions"), false);
});

test("cloudbevestiging accepteert geen oude score met hetzelfde id", () => {
  const corrected = { ...original, santaRevisionId: "v2", santaRevisions: getSantaRevisionHistory(original, "now"), time: 120 };
  assert.equal(isSantaRevisionConfirmed(corrected, original), false);
  assert.equal(isScoreStateConfirmed({ scores: [corrected] }, { scores: [original] }), false);
  assert.equal(isScoreStateConfirmed({ scores: [corrected] }, { scores: [original] }, [corrected.id]), false);
  assert.equal(isScoreStateConfirmed({ scores: [corrected] }, { scores: [corrected] }, [corrected.id]), true);
  assert.equal(isSantaRevisionConfirmed(corrected, { ...corrected, time: 100 }), false);
  assert.equal(isSantaRevisionConfirmed(corrected, { ...corrected, santaRevisions: [] }), false);
  assert.equal(isSantaRevisionConfirmed(corrected, { ...corrected, signatureDataUrl: "old" }), false);
});

test("sleutelvolgorde maakt geen verschil en andere competities houden hun bestaande bevestiging", () => {
  const corrected = { ...original, santaRevisionId: "v2", santaInput: { hits: { baubles: 1, tree: 5 }, giftsPlaced: "yes" } };
  const otherOrder = { ...corrected, santaInput: { giftsPlaced: "yes", hits: { tree: 5, baubles: 1 } } };
  assert.equal(isSantaRevisionConfirmed(corrected, otherOrder), true);
  const regular = { id: "regular", competitionId: "aps", santaRevisionId: "unrelated" };
  assert.equal(isScoreStateConfirmed({ scores: [regular] }, { scores: [{ id: "regular" }] }, ["regular"]), true);
});
