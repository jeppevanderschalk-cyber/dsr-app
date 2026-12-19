import { getSantaScoreVersion } from "./santa-score-edit.mjs?v=170";
import { SANTA_STAGES, SANTA_TREE, calculateSantaStage, SANTA_RULES, SANTA_OPTIC_PERCENT, SANTA_COMPETITION_ID, createSantaDraft, calculateSantaScore, getSantaRanking, getSantaClassification, getSantaQueue } from "./santa-course.mjs?v=170";
import { CHRISTMAS_COMPETITION_ID } from "./christmas-course.mjs";
const escape = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
const number = (value, digits = 0) => Number(value || 0).toLocaleString("nl-NL", { minimumFractionDigits: digits, maximumFractionDigits: digits });

const hitInput = (stage) => `<div class="long-stage-line"><label for="santa-${stage.id}">${escape(stage.targetLabel)}<small>0 t/m ${stage.max} · vul ook 0 in</small></label><button class="long-stage-step" type="button" data-santa-step="${stage.id}" data-delta="-1" aria-label="${escape(stage.targetLabel)} verlagen">−</button><input id="santa-${stage.id}" type="number" min="0" max="${stage.max}" step="1" inputmode="numeric" required data-santa-hits="${stage.id}" placeholder="—" /><button class="long-stage-step" type="button" data-santa-step="${stage.id}" data-delta="1" aria-label="${escape(stage.targetLabel)} verhogen">+</button></div>`;

const opticPercent = number(SANTA_OPTIC_PERCENT, 1);
const sightLabel = ({ optic }) => optic ? `Optiek · −${opticPercent}% op de eindscore` : "Keep en korrel · geen aftrek";
const sightRules = `Per discipline (Pistool of Geweer) en klasse (A, B of C) is er één gezamenlijk klassement. Met keep en korrel geldt geen aftrek. Bij een red dot, holografisch vizier of vergrotende optiek gaat er ${opticPercent}% van de gewogen eindscore af, inclusief stage 1.`;

function rankingRow({ score, shooter, classification, calc, baseResult, result, dynamicContribution, position }) {
  const dq = score.status === "dq";
  const ended = score.status === "ended";
  const correction = classification.optic
    ? `Optiek −${opticPercent}% · ${number(baseResult - result, 2)} pt aftrek`
    : sightLabel(classification);
  const details = dq || ended
    ? (dq ? "Gediskwalificeerd" : "Einde wedstrijd")
    : `Stage 1 (${number(calc.precisionNet)}) + ${number(dynamicContribution, 2)} = ${number(baseResult, 2)}&nbsp;pt<br>${correction}`;
  return `<div><span>${position ?? "—"}</span><strong>${escape(shooter.name)}</strong>
    <b>${dq ? "DQ" : `${number(result, 2)} pt`}</b>
    <small>${details}<br>Dynamisch · ${number(calc.dynamicNet)}/500 in ${number(calc.time, 2)} sec</small></div>`;
}

const rankingMarkup = (groups) => groups.length ? groups.map((group) => `<h4>${escape(group.label)}</h4><div class="christmas-ranking">${group.entries.map(rankingRow).join("")}</div>`).join("") : `<div class="empty">Nog geen Santa Run-scores in dit klassement.</div>`;

export function createSantaEntry(host, actions) {
  let draft = createSantaDraft();
  let recordFilter = "";
  const laneKey = "santa-run-lane";
  let lane = sessionStorage.getItem(laneKey) || "short";
  if (!["short", "long", "full"].includes(lane)) lane = "short";
  let shortEdit = null;
  let shortShooter = "";
  let shortHits = "";
  const firstStage = SANTA_STAGES[0];
  const shortPoints = (hits) => hits * firstStage.value;
  let signed = false, drawing = false, saving = false, visible = false;
  const $ = (selector) => host.querySelector(selector);
  host.innerHTML = `
    <div class="christmas-heading"><img src="svbb-competition-christmas-logo-v2.png" alt="SVBB Santa Run" width="100" height="82" /><div><span class="christmas-kicker">Interne competitie · 7 stages</span><h3>Santa Run</h3><p>Stage 1 rustig. Daarna de cadeaus op tijd bezorgen.</p></div></div>
    <p class="internal-help" data-santa-sync-status role="status" aria-live="polite"></p>
    <p class="internal-help">Alleen de eerste volledige ronde telt. De schutter tekent na stage 7 voor beide banen.</p>
    <a class="mini-action christmas-parcours-link" href="santa-run-2026-parcours.pdf" target="_blank" rel="noopener">Bekijk het parcours (PDF)</a>
    <p data-santa-edit-access><button class="mini-action" type="button" data-santa-jump-records>Opgeslagen scores wijzigen</button></p>
    <details class="christmas-rules"><summary>Puntentelling en klassementen · adviesregeling</summary>
      <p><strong>Stage 1: maximaal 100 punten, zonder tijd.</strong> Deze punten worden nooit door een tijd gedeeld.</p>
      <p><strong>Stages 2 t/m 7: maximaal 500 punten, één gezamenlijke looptijd.</strong> Start bij stage 2, stop bij het laatste schot van stage 7. Maximaal 300 seconden; bij het tijdsignaal stopt de ronde en noteer je 300 seconden en de behaalde treffers.</p>
      <p>Rekenwijze: <strong>stage 1 + 500 × (eigen dynamische punten/seconde ÷ beste dynamische punten/seconde in hetzelfde klassement)</strong>. Maximum 600 punten. De beste hitfactor wordt bepaald vóór de optiekaftrek.</p>
      <p><strong>Viziering</strong> · ${sightRules} Zet voor alle drie de soorten optiek ‘Optic schutter’ aan in het profiel.</p>
      <p>De PDF noemt één Comstock-score voor het hele parcours. Deze adviesregeling splitst de rustige stage daarvan af. De dynamische Comstock-score (punten van stage 2 t/m 7 ÷ looptijd) × 100 blijft ter controle zichtbaar.</p>
      <p><strong>Voorgestelde uitwerking:</strong> stage 1: 50 per bal; stage 2 en 5: 10 per doel; stage 3: 20 per geldige treffer, maximaal 5; stage 4: 5 schoten, 20 per treffer op de kerstboom, −25 per geraakte kerstbal, minimaal 0; stage 6: 20 per kaars plus 50 voor de cadeaus; stage 7: 10 per duif, maximaal 5. Bij stage 3 telt een feestdag alleen eenmaal; de briefing bepaalt de vijf geldige doelen. Geen extra misserstraf: een gemist doel levert 0 op.</p>
      <p>Deze uitwerking voor stage 3 en de kaarsen moet vóór de wedstrijd in de briefing vaststaan. De regeling geldt voor alle nieuwe Santa Run-scores en is niet tijdens de wedstrijd aanpasbaar. Een klassement met één deelnemer krijgt de volle dynamische bijdrage bij een positieve hitfactor. Scores blijven voorlopig zolang deelnemers nog moeten schieten. Exact gelijke eindscores delen een plaats. DQ en einde wedstrijd: 0 punten; DQ krijgt geen plaats.</p>
    </details>
    <div data-santa-trainer hidden>
      <div class="score-mode-tabs santa-lanes" role="group" aria-label="Kies je baan">
        <button type="button" data-lane="short">Korte baan<small>Stage 1</small></button>
        <button type="button" data-lane="long">Lange baan<small>Stages 2–7</small></button>
        <button type="button" data-lane="full">Hele ronde<small>Stages 1–7</small></button>
      </div>
      <form class="score-form santa-short long-stage-card" data-santa-short hidden>
        <label><span>Schutter op de korte baan</span><select data-short-shooter required></select></label>
        <p data-short-info class="internal-help"></p>
        <fieldset><legend>Stage 1 · Geraakte kerstballen</legend>
          <div class="santa-hit-options">${[0, 1, 2].map((hits) => `<button type="button" data-short-hits="${hits}" aria-pressed="false">${hits}<small>${shortPoints(hits)} pt</small></button>`).join("")}</div>
        </fieldset>
        <p class="duplicate-score-warning-pink" data-short-practice hidden>De eerste ronde is al opgeslagen. Dit wordt een oefenronde.</p>
        <div class="christmas-form-actions"><button type="button" class="mini-action" data-short-cancel hidden>Annuleren</button><button type="submit" class="primary-action" data-save-short disabled>Stage 1 opslaan</button></div>
      </form>
      <section data-santa-waiting class="santa-waiting" hidden>
        <div class="santa-queue-header"><h4>Wachtrij lange baan <span data-wait-count></span></h4>
          <button type="button" class="mini-action" data-refresh-queue>Vernieuwen</button>
        </div>
        <p class="internal-help" data-queue-help></p>
        <div data-queue-list></div>
      </section>
      <section class="long-stage-card santa-selected" data-santa-selected hidden>
        <div><small>Op de lange baan</small><strong data-selected-name></strong><span data-selected-score></span></div>
        <button class="mini-action" type="button" data-back-queue>Andere schutter</button>
      </section>
      <p class="internal-help" role="status" data-queue-notice hidden></p>
    </div>
    <form class="score-form christmas-form" data-christmas-form hidden>
      <label><span>Schutter</span><select data-christmas-shooter required></select></label>
      <p class="internal-help" data-santa-classification></p><p class="duplicate-score-warning-pink" data-christmas-duplicate hidden></p>
      <div class="christmas-stages">${SANTA_STAGES.map((stage, index) => `<section class="long-stage-card christmas-stage${stage.penalty ? " christmas-stage-penalty" : ""}"><div class="christmas-stage-heading"><span class="christmas-stage-number">${index + 1}</span><div><h4>${escape(stage.label)}</h4><p>${escape(stage.description)}</p><small>${index === 0 ? "Zonder tijd · " : "Binnen de gezamenlijke looptijd · "}max. ${stage.maximum} pt</small></div><strong data-santa-total="${stage.id}">—</strong></div>
        ${stage.id === "ladder" ? `<label class="santa-choice"><span>Ladderstage uitgevoerd?</span><select required data-santa-choice="ladderCompleted"><option value="">Kies ja of nee</option><option value="yes">Ja</option><option value="no">Nee · 0 punten</option></select></label>
        ${hitInput(SANTA_TREE)}
        <small data-santa-old-ladder hidden>Bij deze ronde blijft de oorspronkelijke laddertelling behouden. Je hoeft geen boomtreffers achteraf in te vullen.</small>` : ""}
        ${hitInput(stage)}
        ${stage.id === "chimney" ? `<label class="santa-choice"><span>Cadeaus in de schoorsteen geplaatst?</span><select required data-santa-choice="giftsPlaced"><option value="">Kies ja of nee</option><option value="yes">Ja · +50 punten</option><option value="no">Nee · +0 punten</option></select></label>` : ""}
      </section>`).join("")}</div>
      <div class="field-grid"><label><span>Looptijd alleen stage 2 t/m 7 (seconden)</span><input type="text" inputmode="decimal" placeholder="Bijvoorbeeld 125,50 · max. 300" data-christmas-time required /><small>Stage 1 nooit meetellen. Eén doorlopende tijd voor stage 2 t/m 7.</small></label><label><span>Status</span><select data-christmas-status><option value="normal">Normaal</option><option value="ended">Einde wedstrijd · 0 punten</option><option value="dq">DQ · 0 punten</option></select></label><label><span>Opmerkingen</span><input type="text" maxlength="500" placeholder="Optioneel" data-christmas-notes /></label></div>
      <section class="long-course-total-card christmas-total" aria-label="Santa Run score"><span>Behaalde parcours­punten · maximaal 600</span><strong data-christmas-result>—</strong><small data-christmas-breakdown></small><small>De app berekent de gewogen eindscore in het klassement.</small><small data-santa-sight></small></section>
      <p class="internal-help" data-christmas-error role="status"></p>
      <section class="signature-panel"><div class="signature-heading"><div><strong>Akkoord schutter</strong><small data-christmas-signature-status>Laat de schutter tekenen voor akkoord van score en tijd.</small></div><button class="mini-action" type="button" data-christmas-clear-signature>Wissen</button></div><canvas class="christmas-signature" aria-label="Handtekening Santa Run score akkoord"></canvas></section>
      <p class="edit-score-notice" data-christmas-edit-notice hidden>Je wijzigt deze bestaande ronde. De vorige versie en de andere rondes blijven bewaard. Laat de schutter opnieuw tekenen.</p>
      <div class="christmas-form-actions"><button class="mini-action" type="button" data-christmas-reset>Invoer wissen</button><button class="mini-action" type="button" data-santa-cancel-edit hidden>Wijzigen annuleren</button><button class="primary-action" type="submit" data-christmas-save>Santa Run opslaan</button></div>
    </form>
    <section class="christmas-results" aria-label="Santa Run klassementen"><h3>Santa Run klassementen</h3><p class="muted">Eerste ronde per schutter · apart per discipline en klasse · voorlopig tot iedereen heeft geschoten.</p><div data-christmas-ranking></div><h3 data-santa-records-title>Opgeslagen Santa Run-rondes</h3><label data-santa-filter-field><span>Zoek een schutter</span><input type="search" data-santa-record-filter placeholder="Naam van de schutter" /></label><div data-christmas-results></div><details data-santa-legacy hidden><summary>Eerdere Christmas editie · ander parcours</summary><p>Deze scores horen bij het eerdere parcours en tellen niet mee voor deze Santa Run.</p><div data-santa-legacy-results></div></details></section>`;
  const canvas = $("canvas");
  const clearSignature = () => {
    canvas.getContext("2d").clearRect(0, 0, canvas.width, canvas.height);
    signed = false;
    drawing = false;
    $("[data-christmas-signature-status]").textContent = "Laat de schutter tekenen voor akkoord van score en tijd.";
    canvas.closest(".signature-panel").classList.remove("is-signed");
  };
  function resizeSignature() {
    if (!visible || !actions.canEdit()) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width) return;
    const ratio = Math.max(1, window.devicePixelRatio || 1);
    const width = Math.round(rect.width * ratio);
    const height = Math.round(rect.height * ratio);
    if (canvas.width === width && canvas.height === height) return;
    // Een formaatwijziging mag de reeds getekende handtekening niet wissen.
    const copy = document.createElement("canvas");
    copy.width = canvas.width;
    copy.height = canvas.height;
    if (signed) copy.getContext("2d").drawImage(canvas, 0, 0);
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (signed) context.drawImage(copy, 0, 0, width, height);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.lineWidth = 3;
    context.lineCap = "round";
    context.lineJoin = "round";
    context.strokeStyle = "#f5c518";
  }

  function reset(shooterId = "") {
    shortEdit = null;
    shortShooter = "";
    shortHits = "";
    draft = createSantaDraft(shooterId);
    clearSignature(); refreshDraft(); updateTotals();
  }
  function refreshDraft() {
    $("[data-christmas-shooter]").value = draft.shooterId;
    for (const input of host.querySelectorAll("[data-santa-hits]")) input.value = draft.hits[input.dataset.santaHits] ?? "";
    for (const input of host.querySelectorAll("[data-santa-choice]")) input.value = draft[input.dataset.santaChoice];
    $("[data-christmas-time]").value = draft.time;
    $("[data-christmas-notes]").value = draft.notes;
    $("[data-christmas-status]").value = draft.status;
    $("[data-christmas-edit-notice]").hidden = !draft.editScoreId;
    $("[data-santa-cancel-edit]").hidden = !draft.editScoreId;
    $("[data-christmas-save]").textContent = draft.editScoreId ? "Wijziging opslaan" : "Santa Run opslaan";
  }
  function updateTotals() {
    const blocked = draft.status !== "normal";
    for (const input of host.querySelectorAll("[data-santa-hits], [data-santa-choice], [data-christmas-time]")) input.required = !blocked;
    for (const stage of SANTA_STAGES) {
      const total = $(`[data-santa-total="${stage.id}"]`);
      try {
        total.textContent = `${calculateSantaStage(stage, draft).net} pt`;
      } catch {
        total.textContent = "—";
      }
    }
    try {
      const calc = calculateSantaScore(draft);
      $("[data-christmas-result]").textContent = `${number(calc.net)} pt`;
      $("[data-christmas-breakdown]").textContent = `Stage 1: ${number(calc.precisionNet)}/100 · Stage 2–7: ${number(calc.dynamicNet)}/500 · ${number(calc.time, 2)} sec · Comstock dynamisch: ${number(calc.result, 3)}`;
      $("[data-christmas-error]").textContent = "";
    } catch (error) {
      $("[data-christmas-result]").textContent = "—";
      $("[data-christmas-breakdown]").textContent = "Vul alle stages en de looptijd in voor een complete score.";
      $("[data-christmas-error]").textContent = error.message;
    }
    const state = actions.getState();
    const shooter = state.shooters.find((person) => person.id === draft.shooterId);
    const existing = state.scores.find((score) => score.id === draft.editScoreId);
    const oldLadder = Boolean(existing && !Object.hasOwn(draft.hits, "tree"));
    $("[data-santa-old-ladder]").hidden = !oldLadder;
    const tree = $("[data-santa-hits=\"tree\"]");
    for (const control of tree.closest(".long-stage-line").querySelectorAll("input,button")) control.disabled = oldLadder;
    tree.required = !oldLadder && !blocked;
    const waiting = state.santaQueue?.find((row) => row.id === draft.queueId);
    const c = existing?.santaClassification || waiting?.classification || getSantaClassification(shooter);
    $("[data-santa-classification]").textContent = shooter ? `${c.discipline} · Klasse ${c.competitionClass} · ${sightLabel(c)}` : "";
    $("[data-santa-sight]").textContent = shooter && !blocked ? sightLabel(c) : "";
    const rounds = state.scores.filter((score) => score.competitionId === SANTA_COMPETITION_ID && score.shooterId === draft.shooterId);
    $("[data-christmas-duplicate]").hidden = !rounds.length || Boolean(draft.editScoreId);
    $("[data-christmas-duplicate]").textContent = `Er zijn al ${rounds.length} Santa Run-rondes. Een nieuwe ronde is een oefenronde; de eerste blijft tellen.`;
  }
  function renderResults(state, canEdit) {
    const records = state.scores.filter((score) => score.competitionId === SANTA_COMPETITION_ID);
    const groups = getSantaRanking(records, state.shooters);
    const firstIds = new Set(groups.flatMap((group) => group.entries.map(({ score }) => score.id)));
    $("[data-christmas-ranking]").innerHTML = rankingMarkup(groups);
    $("[data-santa-filter-field]").hidden = !canEdit;
    $("[data-santa-edit-access]").hidden = !canEdit;
    const matches = records.filter((score) => (state.shooters.find((person) => person.id === score.shooterId)?.name || "").toLocaleLowerCase("nl").includes(recordFilter.toLocaleLowerCase("nl")));
    $("[data-christmas-results]").innerHTML = matches.slice().sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))).map((score) => {
      const shooter = state.shooters.find((person) => person.id === score.shooterId);
      const calc = calculateSantaScore({ ...score.santaInput, time: score.time, status: score.status || "normal" });
      const classification = score.santaClassification || getSantaClassification(shooter);
      return `<article class="score-progress-card"><header><div><strong>${escape(shooter?.name || "Verwijderde schutter")}</strong><small>${firstIds.has(score.id) ? "Wedstrijdronde" : "Oefenronde"} · ${score.status === "dq" ? "DQ" : score.status === "ended" ? "Einde wedstrijd" : "Normaal"} · ${escape(new Date(score.createdAt).toLocaleString("nl-NL"))}</small></div><strong>${number(calc.net)} / 600 pt</strong></header><p>Parcourspunten · ${classification.optic ? "Optiek" : "Keep en korrel"}</p><p>Stage 1 ${number(calc.precisionNet)} pt · Stage 2–7 ${number(calc.dynamicNet)} pt · ${number(calc.time, 2)} sec · Comstock dynamisch ${number(calc.result, 3)}</p><details><summary>Stages en opmerkingen</summary><p>${SANTA_STAGES.map((stage, index) => {
        const s = calc.stages[index];
        const targets = stage.id === "ladder"
          ? `${s.treeHits === null ? "oude puntentelling" : `${s.treeHits}/5 boomtreffers`} · ${s.hits} ${s.hits === 1 ? "strafbal" : "strafballen"}`
          : `${s.hits} treffers`;
        return `${escape(stage.label)}: ${targets} · ${s.net}/${stage.maximum} pt`;
      }).join("<br>")}</p><p>Ladder uitgevoerd: ${score.santaInput.ladderCompleted === "yes" ? "ja" : "nee"} · Cadeaus geplaatst: ${score.santaInput.giftsPlaced === "yes" ? "ja" : "nee"}</p>${score.notes ? `<p>${escape(score.notes)}</p>` : ""}</details>${score.santaRevisions?.length ? `<details><summary>Vorige versies (${score.santaRevisions.length})</summary>${score.santaRevisions.map((revision) => `<p>${escape(new Date(revision.archivedAt).toLocaleString("nl-NL"))} · ${number(revision.net)} pt · ${number(revision.time, 2)} sec${revision.notes ? ` · ${escape(revision.notes)}` : ""}</p>`).join("")}</details>` : ""}<div class="score-row-actions">${canEdit ? `<button class="mini-action" type="button" data-christmas-edit="${escape(score.id)}">Wijzig</button><button class="mini-action" type="button" data-christmas-delete="${escape(score.id)}">Verwijder</button>` : ""}${score.signatureDataUrl ? `<button class="mini-action" type="button" data-view-signature="${escape(score.id)}">Handtekening</button>` : ""}</div></article>`;
    }).join("");
    const legacy = state.scores.filter((score) => score.competitionId === CHRISTMAS_COMPETITION_ID);
    $("[data-santa-legacy]").hidden = !legacy.length;
    $("[data-santa-legacy-results]").innerHTML = legacy.map((score) => `<p>${escape(state.shooters.find((s) => s.id === score.shooterId)?.name || "Verwijderde schutter")} · ${number(score.net)} netto punten · ${number(score.time, 2)} sec · ${escape(score.status || "normal")}</p>`).join("");
  }
  function notice(message = "") {
    $("[data-queue-notice]").textContent = message;
    $("[data-queue-notice]").hidden = !message;
  }
  function scrollToLane() {
    $("[data-santa-trainer]").scrollIntoView({ block: "start" });
  }
  function canDiscard() {
    const dirty = shortHits !== "" || signed || draft.time || draft.notes || draft.giftsPlaced || draft.status !== "normal" ||
      Object.entries(draft.hits).some(([id, value]) => value !== "" && !(draft.queueId && id === "baubles"));
    return !dirty || window.confirm("Niet-opgeslagen invoer wissen? Opgeslagen scores blijven behouden.");
  }
  function chooseLane(next) {
    lane = next;
    sessionStorage.setItem(laneKey, lane);
    notice();
    reset();
    render(true);
  }
  function refreshQueueStatus() {
    if (!visible || !actions.canEdit()) return;
    const queue = actions.getState().santaQueue;
    for (const label of host.querySelectorAll("[data-shared]")) {
      const row = queue.find((item) => item.id === label.dataset.shared);
      label.hidden = !row || actions.isShared(row);
    }
  }
  function renderShort(state, available) {
    const select = $("[data-short-shooter]");
    const options = '<option value="">Kies een schutter</option>' + available.map((s) => `<option value="${escape(s.id)}">${escape(s.name)}</option>`).join("");
    if (select.innerHTML !== options) select.innerHTML = options;
    select.value = shortShooter;
    select.disabled = Boolean(shortEdit);
    const shooter = state.shooters.find((s) => s.id === shortShooter);
    const c = shortEdit?.classification || getSantaClassification(shooter);
    $("[data-short-info]").textContent = shooter ? `${c.discipline} · Klasse ${c.competitionClass} · ${sightLabel(c)}` : "Na het opslaan verschijnt de schutter op de lange baan.";
    $("[data-short-practice]").hidden = !state.scores.some((score) => score.competitionId === SANTA_COMPETITION_ID && score.shooterId === shortShooter);
    for (const button of host.querySelectorAll("[data-short-hits]")) {
      button.disabled = !shooter;
      button.setAttribute("aria-pressed", String(shortHits === button.dataset.shortHits));
    }
    $("[data-short-cancel]").hidden = !shortEdit;
    $("[data-save-short]").disabled = !shooter || shortHits === "";
    $("[data-save-short]").textContent = shortEdit ? "Stage 1 bijwerken" : "Stage 1 opslaan";
  }
  function renderQueue(state, queue) {
    $("[data-wait-count]").textContent = `(${queue.length})`;
    $("[data-queue-help]").textContent = !queue.length ? "Er wacht nog niemand. De lijst wordt automatisch vernieuwd." :
      lane === "long" ? "Kies wie aan de beurt is. De langst wachtende staat bovenaan." : "Stage 1 is opgeslagen. De schutter blijft hier staan tot de ronde is afgerond.";
    const names = new Map(state.shooters.map((s) => [s.id, s.name]));
    const practice = new Set(state.scores.filter((s) => s.competitionId === SANTA_COMPETITION_ID).map((s) => s.shooterId));
    const html = queue.map((row) => {
      const id = escape(row.id);
      const name = escape(names.get(row.shooterId));
      const time = new Date(row.createdAt).toLocaleTimeString("nl-NL", { hour: "2-digit", minute: "2-digit" });
      return `<div class="santa-row"><div><strong>${name}</strong>
        <small>${time} · Stage 1 · ${shortPoints(row.hits)} pt${practice.has(row.shooterId) ? " · Oefenronde" : ""}</small>
        <small data-shared="${id}" hidden>Alleen lokaal · wacht op bevestiging</small></div>
        ${lane === "long" ? `<button class="primary-action" type="button" data-start-long="${id}" aria-label="Kies ${name}">Kies</button>` :
          `<div class="santa-row-actions"><button type="button" class="mini-action" data-edit-short="${id}" aria-label="Wijzig stage 1 van ${name}">Wijzig</button>
          <button type="button" class="mini-action" data-remove-short="${id}" aria-label="Verwijder ${name} uit de wachtrij">Verwijder</button></div>`}
        </div>`;
    }).join("");
    const list = $("[data-queue-list]");
    if (list.innerHTML !== html) list.innerHTML = html;
    refreshQueueStatus();
  }
  function render(show) {
    visible = show && actions.isInternal(); host.hidden = !visible;
    if (!visible) return;
    const state = actions.getState(), canEdit = actions.canEdit();
    $("[data-santa-trainer]").hidden = !canEdit;
    renderResults(state, canEdit);
    const form = $("[data-christmas-form]");
    if (!canEdit) { form.hidden = true; return; }
    const queue = getSantaQueue(state.santaQueue);
    const waiting = queue.find((item) => item.id === draft.queueId);
    if (draft.queueId && !waiting && !saving) {
      reset();
      notice("Deze ronde is op een ander apparaat afgerond of verwijderd.");
    } else if (waiting && (draft.queueVersion !== waiting.updatedAt || draft.hits.baubles !== String(waiting.hits))) {
      draft.hits.baubles = String(waiting.hits);
      draft.queueVersion = waiting.updatedAt;
      clearSignature(); refreshDraft();
      notice("Stage 1 is bijgewerkt. Controleer het totaal en laat de schutter opnieuw tekenen.");
      actions.toast("Stage 1 is bijgewerkt");
    }
    if (shortEdit && !queue.some((row) => row.id === shortEdit.id && row.updatedAt === shortEdit.updatedAt)) {
      reset(); notice("De wachtrij is gewijzigd. Controleer de schutter opnieuw.");
    }
    const pending = new Set(queue.map((row) => row.shooterId));
    const available = state.shooters.filter((s) => (s.active && !pending.has(s.id)) || s.id === shortEdit?.shooterId);
    if (shortShooter && !available.some((s) => s.id === shortShooter)) reset();
    const shooters = state.shooters.filter((s) => (s.active && !pending.has(s.id)) || s.id === draft.shooterId);
    if (draft.shooterId && !shooters.some((s) => s.id === draft.shooterId)) reset();
    for (const button of host.querySelectorAll("[data-lane]")) {
      const active = lane === button.dataset.lane;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    }
    $("[data-santa-short]").hidden = lane !== "short";
    if (lane === "short") renderShort(state, available);
    $("[data-santa-waiting]").hidden = lane === "full" || Boolean(waiting);
    if (lane !== "full" && !waiting) renderQueue(state, queue);
    $("[data-santa-selected]").hidden = !waiting;
    if (waiting) {
      $("[data-selected-name]").textContent = shooters.find((s) => s.id === waiting.shooterId)?.name || "";
      $("[data-selected-score]").textContent = `Stage 1 · ${waiting.hits}/2 geraakt · ${shortPoints(waiting.hits)} pt`;
    }
    form.hidden = lane !== "full" && !waiting;
    if (form.hidden) return;
    const select = $("[data-christmas-shooter]");
    const options = '<option value="">Kies een schutter</option>' + shooters.map((s) => `<option value="${escape(s.id)}">${escape(s.name)}</option>`).join("");
    if (select.innerHTML !== options) select.innerHTML = options;
    select.value = draft.shooterId;
    select.closest("label").hidden = Boolean(waiting);
    select.disabled = Boolean(waiting || draft.editScoreId);
    const first = $("#santa-baubles").closest(".christmas-stage");
    first.hidden = Boolean(waiting);
    for (const control of first.querySelectorAll("button,input")) control.disabled = Boolean(waiting);
    $("[data-christmas-save]").disabled = saving;
    $("[data-christmas-save]").textContent = draft.editScoreId ? "Wijziging opslaan" : waiting ? "Ronde afronden" : "Santa Run opslaan";
    updateTotals(); requestAnimationFrame(resizeSignature);
  }
  $("[data-santa-short]").addEventListener("submit", (event) => {
    event.preventDefault();
    if (lane !== "short" || !actions.isInternal() || !actions.canEdit() || !shortShooter || shortHits === "") return;
    if (!shortEdit && !$("[data-short-practice]").hidden && !window.confirm("Een oefenronde starten voor deze schutter?")) return;
    try {
      actions.saveShort({ shooterId: shortShooter, hits: shortHits, editId: shortEdit?.id, version: shortEdit?.updatedAt });
      reset(); notice(); render(true);
    } catch (error) { actions.toast(error.message); }
  });
  host.addEventListener("input", (event) => {
    if (!actions.isInternal() || !actions.canEdit() || saving) return;
    const input = event.target;
    if (input.matches("[data-santa-record-filter]")) {
      recordFilter = input.value;
      renderResults(actions.getState(), actions.canEdit());
      return;
    }
    if (input.matches("[data-short-shooter]")) {
      shortShooter = input.value; shortHits = ""; notice(); render(true); return;
    }
    if (input.matches("[data-santa-hits]")) draft.hits[input.dataset.santaHits] = input.value;
    else if (input.matches("[data-santa-choice]")) draft[input.dataset.santaChoice] = input.value;
    else if (input.matches("[data-christmas-time]")) draft.time = input.value;
    else if (input.matches("[data-christmas-status]")) draft.status = input.value;
    else if (input.matches("[data-christmas-notes]")) draft.notes = input.value;
    else if (input.matches("[data-christmas-shooter]")) { reset(input.value); return; }
    else return;
    clearSignature(); updateTotals();
  });
  host.addEventListener("click", (event) => {
    if (!actions.isInternal() || !actions.canEdit() || saving) return;
    const button = event.target.closest("button");
    if (!button) return;
    const data = button.dataset;
    if (data.santaJumpRecords !== undefined) { showRecords(); return; }
    if (data.santaCancelEdit !== undefined) {
      if (canDiscard()) { reset(); render(true); showRecords(); }
      return;
    }
    if (data.lane) {
      if (lane !== data.lane && canDiscard()) chooseLane(data.lane);
      return;
    }
    if (data.shortHits !== undefined) {
      shortHits = data.shortHits; render(true); return;
    }
    if (button.matches("[data-short-cancel]")) { reset(); notice(); render(true); return; }
    if (button.matches("[data-refresh-queue]")) {
      button.disabled = true;
      actions.refresh().finally(() => { button.disabled = false; });
      return;
    }
    if (button.matches("[data-back-queue]")) {
      if (canDiscard()) chooseLane("long");
      return;
    }
    if (data.removeShort) {
      try { actions.removeShort(data.removeShort); } catch (error) { actions.toast(error.message); }
      return;
    }
    if (data.editShort || data.startLong) {
      const row = actions.getState().santaQueue.find((row) => row.id === (data.editShort || data.startLong));
      if (!row || !canDiscard()) return;
      reset(); notice();
      if (data.editShort) {
        shortEdit = row; shortShooter = row.shooterId; shortHits = String(row.hits);
      } else {
        draft.shooterId = row.shooterId;
        draft.queueId = row.id;
        draft.queueVersion = row.updatedAt;
        draft.hits.baubles = String(row.hits);
        refreshDraft();
      }
      render(true); scrollToLane(); return;
    }
    const step = event.target.closest("[data-santa-step]");
    if (step) {
      const id = step.dataset.santaStep;
      const input = $(`[data-santa-hits="${id}"]`);
      draft.hits[id] = String(Math.max(0, Math.min(Number(input.max), (Number(draft.hits[id]) || 0) + Number(step.dataset.delta))));
      input.value = draft.hits[id]; clearSignature(); updateTotals();
    }
    if (event.target.closest("[data-christmas-clear-signature]")) clearSignature();
    if (event.target.closest("[data-christmas-reset]")) {
      if (draft.queueId) {
        const { shooterId, queueId, queueVersion, hits } = draft;
        draft = { ...createSantaDraft(shooterId), queueId, queueVersion };
        draft.hits.baubles = hits.baubles;
        clearSignature(); refreshDraft();
      } else reset();
      render(true); return;
    }
    const edit = event.target.closest("[data-christmas-edit]");
    if (edit) {
      const record = actions.getState().scores.find((s) => s.id === edit.dataset.christmasEdit && s.competitionId === SANTA_COMPETITION_ID);
      if (!record || !canDiscard()) return;
      chooseLane("full");
      draft = { ...createSantaDraft(record.shooterId), ...structuredClone(record.santaInput), hits: { ...record.santaInput.hits }, shooterId: record.shooterId, time: record.time, notes: record.notes || "", status: record.status || "normal", editScoreId: record.id, editVersion: getSantaScoreVersion(record) };
      clearSignature(); refreshDraft(); render(true); $("[data-christmas-form]").scrollIntoView({ behavior: "smooth", block: "start" });
    }
    const remove = event.target.closest("[data-christmas-delete]");
    if (remove && actions.remove(remove.dataset.christmasDelete)) { if (draft.editScoreId === remove.dataset.christmasDelete) reset(); render(true); }
  });
  $("[data-christmas-form]").addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!actions.isInternal() || !actions.canEdit() || saving) return;
    if (lane === "short" || (lane === "long" && !draft.queueId)) return;
    if (!draft.shooterId || !actions.getState().shooters.some((s) => s.id === draft.shooterId)) { actions.toast("Kies een schutter"); return; }
    let calc;
    try { calc = calculateSantaScore(draft); } catch (error) { actions.toast(error.message); return; }
    if (!signed) { actions.toast("Laat de schutter eerst tekenen voor akkoord"); return; }
    if (!draft.queueId && !draft.editScoreId && actions.getState().scores.some((s) => s.competitionId === SANTA_COMPETITION_ID && s.shooterId === draft.shooterId) && !window.confirm("Deze nieuwe ronde wordt een oefenronde. De eerste ronde blijft meetellen. Doorgaan?")) return;
    const signature = document.createElement("canvas"); signature.width = Math.min(800, canvas.width); signature.height = Math.round(canvas.height * signature.width / canvas.width);
    const context = signature.getContext("2d"); context.fillStyle = "#0d0d0f"; context.fillRect(0, 0, signature.width, signature.height); context.drawImage(canvas, 0, 0, signature.width, signature.height);
    const editing = Boolean(draft.editScoreId);
    saving = true; $("[data-christmas-save]").disabled = true;
    try {
      await actions.save({ draft: structuredClone(draft), calc, rules: { ...SANTA_RULES }, signatureDataUrl: signature.toDataURL("image/jpeg", 0.82) });
      reset(); notice(); render(true);
      if (editing) showRecords();
      else if (lane === "long") scrollToLane();
    } catch (error) { actions.toast(error.message || "Santa Run kon niet worden opgeslagen"); }
    finally { saving = false; $("[data-christmas-save]").disabled = false; }
  });
  canvas.addEventListener("pointerdown", (event) => {
    if (!visible || !actions.isInternal() || !actions.canEdit() || saving) return;
    event.preventDefault();
    resizeSignature();
    drawing = true;
    signed = true;
    canvas.setPointerCapture(event.pointerId);
    const rect = canvas.getBoundingClientRect();
    const context = canvas.getContext("2d");
    context.beginPath();
    context.moveTo(event.clientX - rect.left, event.clientY - rect.top);
    context.lineTo(event.clientX - rect.left + 0.1, event.clientY - rect.top + 0.1);
    context.stroke();
    $("[data-christmas-signature-status]").textContent = "Getekend · klaar om op te slaan.";
    canvas.closest(".signature-panel").classList.add("is-signed");
  });
  canvas.addEventListener("pointermove", (event) => {
    if (!drawing) return;
    event.preventDefault();
    const rect = canvas.getBoundingClientRect();
    const context = canvas.getContext("2d");
    context.lineTo(event.clientX - rect.left, event.clientY - rect.top);
    context.stroke();
  });
  for (const type of ["pointerup", "pointercancel"]) canvas.addEventListener(type, () => { drawing = false; });
  window.addEventListener("resize", resizeSignature);
  function showRecords() {
    $("[data-santa-records-title]").scrollIntoView({ block: "start" });
    $("[data-santa-record-filter]").focus({ preventScroll: true });
  }
  function renderStandings(target, { discipline = "all", competitionClass = "all" } = {}) {
    target.hidden = !actions.isInternal();
    if (target.hidden) return;
    const state = actions.getState();
    const groups = getSantaRanking(state.scores, state.shooters).filter(({ entries }) => {
      const c = entries[0].classification;
      return (discipline === "all" || c.discipline === discipline) && (competitionClass === "all" || c.competitionClass === competitionClass);
    });
    target.innerHTML = `<h3>Santa Run · klassementen</h3>${actions.canEdit() ? `<p><button class="mini-action" type="button" data-santa-open-records>Opgeslagen scores wijzigen</button></p>` : ""}<p class="muted">Eerste ronde per schutter · maximaal 600 punten · stage 1 zonder tijd · voorlopig tot iedereen heeft geschoten. De discipline- en klassefilters hierboven gelden ook hier.</p><p class="muted">${sightRules}</p>${rankingMarkup(groups)}`;
  }
  return { render, reset, renderStandings, showRecords, refreshQueueStatus, isSaving: () => saving };
}
