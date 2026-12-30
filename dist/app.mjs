import { SimulationRunner } from "./simulation-runner.mjs";
import {
  biomassComparison,
  chartAxis,
  describeDay,
  seasonLabel,
} from "./presentation.mjs";
import { seasonCsv } from "./export.mjs";
import { DIALOG_CONTENT } from "./dialog-content.mjs";
import {
  DEFAULTS,
  PRESETS,
  normalize,
  DAYS,
  treatmentDays,
  PARAMETER_LIMITS,
  GROWTH_MODELS,
} from "./model.mjs";
import { OceanScene } from "./scene.mjs";
const $ = (id) => document.getElementById(id);
const ADVANCED_FIELDS = [
  "growth",
  "fish",
  "weight",
  "method",
  "efficacy",
  "pressure",
];
const numberFormatter = new Intl.NumberFormat("en-GB");
let parameters = { ...DEFAULTS },
  selectedPreset = "response",
  day = 0,
  playbackFrame = null,
  speed = 30,
  lastPlaybackTime = 0,
  pendingDays = 0,
  metric = "B",
  showLice = false,
  data = null;
const chart = $("chart");
const scene = new OceanScene($("ocean"));
const simulation = new SimulationRunner((result) => {
  data = result;
  $("download").disabled = false;
  document.querySelector(".main-lab").setAttribute("aria-busy", "false");
  renderResults();
});
function run() {
  parameters = normalize(parameters);
  syncControls();
  $("download").disabled = true;
  document.querySelector(".main-lab").setAttribute("aria-busy", "true");
  $("status").textContent = "Recalculating the scenario.";
  simulation.request(parameters);
}
function renderResults() {
  renderMarkers();
  renderChart();
  renderTakeaway();
  $("status").textContent =
    "Scenario recalculated. All results are illustrative.";
}
function syncControls() {
  for (const k of ["warming", "seedDay", "treatmentDay"])
    $(k).value = parameters[k];
  $("feed").value = Math.round(parameters.feed * 100);
  for (const k of ["infestation", "treatment", "repeat"])
    $(k).checked = parameters[k];
  $("warming-value").textContent =
    parameters.warming === 0
      ? "Seasonal"
      : `${parameters.warming > 0 ? "+" : ""}${parameters.warming.toFixed(1)}°C`;
  for (const field of document.querySelectorAll(
    ".season-settings input[type=range]",
  )) {
    const fraction =
      (field.valueAsNumber - Number(field.min)) /
      (Number(field.max) - Number(field.min));
    field.style.setProperty("--played", `${100 * fraction}%`);
  }
  $("feed-value").textContent = `${Math.round(parameters.feed * 100)}%`;
  for (const k of ["seedDay", "treatmentDay"])
    $(k + "-value").textContent = `Day ${parameters[k]}`;
  $("lice-settings").hidden = !parameters.infestation;
  $("treatment-settings").hidden = !parameters.treatment;
  const preset = PRESETS[selectedPreset];
  const unchanged = Object.entries(preset.values).every(
    ([key, value]) => parameters[key] === value,
  );
  document.querySelectorAll("[data-preset]").forEach((button) => {
    const on = unchanged && button.dataset.preset === selectedPreset;
    button.classList.toggle("active", on);
    button.setAttribute("aria-pressed", String(on));
  });
  $("scene-title").textContent = unchanged
    ? preset.name
    : "Your own experiment";
  const reset = $("reset-settings");
  reset.title = `Reset to “${preset.name}”`;
  reset.setAttribute("aria-label", reset.title);
}
function choosePreset(key) {
  selectedPreset = key;
  parameters = { ...PRESETS[key].values };
  day = 0;
  pause();
  run();
}
document
  .querySelectorAll("[data-preset]")
  .forEach((button) =>
    button.addEventListener("click", () => choosePreset(button.dataset.preset)),
  );
for (const k of ["warming", "seedDay", "treatmentDay"])
  $(k).addEventListener("input", (e) => {
    parameters[k] = Number(e.target.value);
    run();
  });
$("feed").addEventListener("input", (e) => {
  parameters.feed = Number(e.target.value) / 100;
  run();
});
for (const k of ["infestation", "treatment", "repeat"])
  $(k).addEventListener("change", (e) => {
    parameters[k] = e.target.checked;
    run();
  });
$("toggle-settings").addEventListener("click", () => {
  const open = $("toggle-settings").getAttribute("aria-expanded") !== "true";
  $("toggle-settings").setAttribute("aria-expanded", String(open));
  $("toggle-settings").querySelector("span").textContent = open ? "−" : "+";
  $("season-settings").classList.toggle("expanded", open);
});
$("reset-settings").addEventListener("click", () =>
  choosePreset(selectedPreset),
);
function pause() {
  if (playbackFrame !== null) cancelAnimationFrame(playbackFrame);
  playbackFrame = null;
  $("play").classList.remove("playing");
  $("play-label").textContent = day >= DAYS ? "Replay" : "Play season";
  $("play").setAttribute(
    "aria-label",
    day >= DAYS ? "Replay the season" : "Play the season",
  );
}
$("play").addEventListener("click", () => {
  if (playbackFrame !== null) pause();
  else {
    if (day >= DAYS) {
      day = 0;
      renderDay();
    }
    pendingDays = 0;
    lastPlaybackTime = performance.now();
    playbackFrame = requestAnimationFrame(tick);
    $("play").classList.add("playing");
    $("play-label").textContent = "Pause";
    $("play").setAttribute("aria-label", "Pause the season");
  }
});
$("rewind").addEventListener("click", () => seekTo(0));
$("speed").addEventListener("change", (e) => (speed = Number(e.target.value)));
$("time").addEventListener("input", (e) => seekTo(Number(e.target.value)));
$("jump-end").addEventListener("click", () => {
  seekTo(DAYS);
  $("day-number").scrollIntoView({
    behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "instant"
      : "smooth",
    block: "center",
  });
});
$("show-lice").addEventListener("click", () => {
  showLice = !showLice;
  $("parasite-note").hidden = !showLice;
  $("show-lice").setAttribute("aria-pressed", String(showLice));
  $("show-lice").querySelector("span").textContent = showLice
    ? "Hide lice"
    : "Show lice";
  renderDay();
});
$("motion").addEventListener("click", () => {
  scene.setMotionPaused(!scene.motionPaused);
  const label = scene.motionPaused
    ? "Resume fish animation"
    : "Pause fish animation";
  $("motion").setAttribute("aria-label", label);
  $("motion").title = label;
  $("motion").classList.toggle("paused", scene.motionPaused);
});
function tick(now) {
  playbackFrame = requestAnimationFrame(tick);
  if (!data || document.hidden) {
    lastPlaybackTime = now;
    return;
  }
  pendingDays += Math.min((now - lastPlaybackTime) / 1000, 0.1) * speed;
  lastPlaybackTime = now;
  if (pendingDays >= 1) {
    day = Math.min(DAYS, day + Math.floor(pendingDays));
    pendingDays %= 1;
    renderDay();
    if (day === DAYS) pause();
  }
}
const comparisons = ["main", "untreated", "clean"].map((series) => [
  series,
  $("compare-" + series),
]);
function metricValue(x) {
  switch (metric) {
    case "B":
      return x.toFixed(1) + " t";
    case "W":
      return x.toFixed(2) + " kg";
    case "N":
      return x.toFixed(1) + "%";
    case "lice":
      return x.toFixed(2) + " per fish";
  }
}
function renderDay() {
  if (!data) return;
  const record = data.main[day];
  $("time").value = day;
  $("day-number").textContent = day;
  $("temperature").textContent = record.T.toFixed(1);
  const season = seasonLabel(day);
  $("season-name").textContent =
    day === DAYS ? "Complete" : season[0] + season.slice(1).toLowerCase();
  $("time").setAttribute("aria-valuetext", `Day ${day} of ${DAYS}`);
  $("time").style.setProperty("--played", `${(100 * day) / DAYS}%`);
  $("comparison-day").textContent = `Day ${day}`;
  for (const [series, node] of comparisons) {
    const next = metricValue(value(data[series][day]));
    if (node.textContent !== next) node.textContent = next;
  }
  $("fish-count").textContent = numberFormatter.format(Math.round(record.N));
  $("survival").textContent =
    `${((100 * record.N) / data.p.fish).toFixed(1)}% survival`;
  $("fish-weight").innerHTML = `${(record.W / 1000).toFixed(2)} <i>kg</i>`;
  $("biomass").innerHTML = `${record.B.toFixed(1)} <i>t</i>`;
  $("lice-count").textContent = record.lice.toFixed(2);
  $("scene-caption").textContent = describeDay(
    record,
    data.untreated[day],
    data.p,
  );
  scene.initialFish = data.p.fish;
  scene.update(record, showLice);
  const line = $("cursor-line");
  if (line) {
    const x = chartX(day);
    line.setAttribute("x1", x);
    line.setAttribute("x2", x);
    $("cursor-dot").setAttribute("cx", x);
    $("cursor-dot").setAttribute("cy", chartY(value(record)));
  }
}
function renderMarkers() {
  const events = treatmentDays(data.p).map((day) => ({
    day,
    label: "Intervention",
    type: "treatment",
  }));
  if (data.p.infestation)
    events.push({
      day: data.p.seedDay,
      label: "Sea lice arrive",
      type: "arrival",
    });
  events.sort((a, b) => a.day - b.day);
  $("event-markers").innerHTML = events
    .map(
      ({ day, type }) =>
        `<span class="event-marker ${type}" style="left:${(100 * day) / DAYS}%"></span>`,
    )
    .join("");
  $("event-links").innerHTML = events.length
    ? events
        .map(
          ({ day, label, type }) =>
            `<button type="button" class="${type}" data-jump="${day}"><i></i>${label} · Day ${day}</button>`,
        )
        .join("")
    : "<span>No scheduled events this season</span>";
}
function seekTo(target) {
  day = Math.max(0, Math.min(DAYS, Math.round(target)));
  pause();
  renderDay();
}
$("event-links").addEventListener("click", (event) => {
  const button = event.target.closest("[data-jump]");
  if (button) seekTo(Number(button.dataset.jump));
});

// The chart and playback slider refer to the same day. The slider remains
// keyboard-accessible and is the source of the day shown to assistive technology.
function seekOnChart(e) {
  const bounds = chart.getBoundingClientRect();
  if (!bounds.width) return;
  const x = ((e.clientX - bounds.left) * chartWidth) / bounds.width;
  const span = chartX(DAYS) - chartX(0);
  if (span > 0) seekTo((DAYS * (x - chartX(0))) / span);
}
chart.addEventListener("pointerdown", (e) => {
  if (!data || !e.isPrimary || e.button !== 0) return;
  chart.setPointerCapture(e.pointerId);
  if (e.pointerType === "mouse") seekOnChart(e);
});
chart.addEventListener("pointermove", (e) => {
  if (e.isPrimary && chart.hasPointerCapture(e.pointerId) && e.buttons)
    seekOnChart(e);
});
chart.addEventListener("pointerup", (e) => {
  if (e.isPrimary && chart.hasPointerCapture(e.pointerId)) seekOnChart(e);
});
const METRICS = {
  B: { name: "Biomass", unit: "tonnes", band: true },
  lice: { name: "Adult female lice", unit: "per fish", band: true },
  W: { name: "Mean fish weight", unit: "kg" },
  N: { name: "Survival", unit: "% of initial fish" },
};
function value(record) {
  if (metric === "W") return record.W / 1000;
  if (metric === "N") return (record.N / data.p.fish) * 100;
  return record[metric];
}
let yMax = 1,
  chartWidth = 780,
  chartHeight = 260,
  chartScale = 1;
function chartX(day) {
  return 60 * chartScale + (day / DAYS) * (chartWidth - 100 * chartScale);
}
function chartY(value) {
  return (
    chartHeight -
    50 * chartScale -
    (value / yMax) * (chartHeight - 90 * chartScale)
  );
}
function renderChart() {
  if (!data) return;
  chartWidth = Math.max(200, chart.clientWidth);
  chartHeight = chart.clientHeight;
  chartScale =
    parseFloat(getComputedStyle(document.documentElement).fontSize) / 16;
  let max = 0;
  for (const series of [data.main, data.untreated, data.clean]) {
    for (const record of series) max = Math.max(max, value(record));
  }
  const bandOn = METRICS[metric].band && $("show-band").checked;
  if (bandOn)
    max = Math.max(
      max,
      ...data.band.map((b) => (metric === "B" ? b.Bmax : b.Lmax)),
    );
  const axis = chartAxis(metric, max);
  yMax = axis.maximum;
  const path = (rows) =>
    rows
      .map(
        (record, i) =>
          `${i ? "L" : "M"}${chartX(record.day).toFixed(2)},${chartY(value(record)).toFixed(2)}`,
      )
      .join("");
  let svg = `<svg viewBox="0 0 ${chartWidth} ${chartHeight}" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg"><title>${METRICS[metric].name}: simulated full-season comparisons</title><text x="0" y="${18 * chartScale}" fill="var(--muted)" font-size="${14 * chartScale}" font-family="sans-serif">${METRICS[metric].unit}</text>`;
  for (let i = 0; i <= 4; i++) {
    const val = (yMax * i) / 4,
      y = chartY(val);
    const label = axis.labels[i];
    svg += `<line x1="${60 * chartScale}" y1="${y}" x2="${chartWidth - 40 * chartScale}" y2="${y}" stroke="var(--line)" stroke-width="1"/><text x="${50 * chartScale}" y="${y + 4 * chartScale}" text-anchor="end" fill="var(--muted)" font-size="${14 * chartScale}" font-family="sans-serif">${label}</text>`;
  }
  const compactTicks = chartWidth / chartScale < 350;
  let tickDays = [0, 90, 180, 270, DAYS];
  if (compactTicks) tickDays = [0, DAYS];
  else if (chartWidth / chartScale < 600) tickDays = [0, 180, DAYS];
  for (const tickDay of tickDays) {
    let label = `Day ${tickDay}`;
    if (compactTicks) label = tickDay === 0 ? "Start" : "End";
    svg += `<text x="${chartX(tickDay)}" y="${chartHeight - 15 * chartScale}" text-anchor="middle" fill="var(--muted)" font-size="${14 * chartScale}" font-family="sans-serif">${label}</text>`;
  }
  if (bandOn) {
    const bounds = data.band;
    const coords = bounds
      .map(
        (record, i) =>
          `${chartX(record.day)},${chartY(metric === "B" ? record.Bmax : record.Lmax)}`,
      )
      .concat(
        [...bounds]
          .reverse()
          .map(
            (record) =>
              `${chartX(record.day)},${chartY(metric === "B" ? record.Bmin : record.Lmin)}`,
          ),
      );
    svg += `<polygon points="${coords.join(" ")}" fill="var(--chart-band)"/>`;
  }
  for (const [rows, color, dash] of [
    [data.clean, "var(--chart-clean)", "2 5"],
    [data.untreated, "var(--chart-untreated)", "6 5"],
    [data.main, "var(--chart-main)", ""],
  ])
    svg += `<path d="${path(rows)}" fill="none" stroke="${color}" stroke-width="${dash ? 1.8 : 2.8}" stroke-dasharray="${dash}" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`;
  svg += `<line id="cursor-line" x1="${chartX(0)}" y1="${30 * chartScale}" x2="${chartX(0)}" y2="${chartHeight - 46 * chartScale}" stroke="var(--chart-main)" stroke-opacity=".45" stroke-dasharray="3 4"/><circle id="cursor-dot" cx="${chartX(0)}" cy="${chartY(0)}" r="4" fill="var(--chart-main)" stroke="var(--paper)" stroke-width="2"/></svg>`;
  chart.innerHTML = svg;
  chart.setAttribute(
    "aria-label",
    `${METRICS[metric].name}, full-season simulated comparison. Your scenario ends at ${value(data.main.at(-1)).toFixed(2)} ${METRICS[metric].unit}. Without intervention, ${value(data.untreated.at(-1)).toFixed(2)}. Without parasites or intervention, ${value(data.clean.at(-1)).toFixed(2)}.`,
  );
  $("band-control").hidden = !METRICS[metric].band;
  $("band-note").hidden = !bandOn;
  renderDay();
}
document.querySelectorAll("[data-metric]").forEach((button) =>
  button.addEventListener("click", () => {
    metric = button.dataset.metric;
    document.querySelectorAll("[data-metric]").forEach((x) => {
      x.classList.toggle("active", x === button);
      x.setAttribute("aria-pressed", String(x === button));
    });
    renderChart();
  }),
);
$("show-band").addEventListener("change", renderChart);
new ResizeObserver(() => {
  if (
    Math.abs(chart.clientWidth - chartWidth) > 1 ||
    Math.abs(chart.clientHeight - chartHeight) > 1
  )
    renderChart();
}).observe(chart);
function renderTakeaway() {
  const scenarioEnd = data.main.at(-1),
    untreatedEnd = data.untreated.at(-1),
    parasiteFreeEnd = data.clean.at(-1),
    biomassDifference = scenarioEnd.B - untreatedEnd.B;
  if (!data.p.infestation && !data.p.treatment) {
    $("takeaway-title").textContent =
      "Growth and survival tell different stories.";
    $("takeaway-text").textContent =
      `In this model, ${numberFormatter.format(Math.round(scenarioEnd.N))} fish remain and average ${(scenarioEnd.W / 1000).toFixed(2)} kg each. Together they make ${scenarioEnd.B.toFixed(1)} tonnes of biomass.`;
  } else if (!data.p.treatment) {
    $("takeaway-title").textContent =
      "A small parasite can change the whole season.";
    $("takeaway-text").textContent =
      `This scenario ends with ${scenarioEnd.lice.toFixed(2)} adult female lice per fish and ${biomassComparison(scenarioEnd.B - parasiteFreeEnd.B)} the parasite-free reference. Try adding an intervention and compare.`;
  } else {
    $("takeaway-title").textContent =
      biomassDifference >= 0
        ? "A response changes the trajectory."
        : "An intervention also carries a cost.";
    $("takeaway-text").textContent =
      `Your ${scenarioEnd.treatments === 1 ? "intervention leads" : scenarioEnd.treatments + " interventions lead"} to ${biomassComparison(biomassDifference)} the same conditions without intervention. ${numberFormatter.format(Math.round(scenarioEnd.N))} fish remain. These differences depend on the assumed effects.`;
  }
}
$("download").addEventListener("click", () => {
  if (!data || $("download").disabled) return;
  const url = URL.createObjectURL(
    new Blob([seasonCsv(data)], {
      type: "text/csv;charset=utf-8",
    }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = "fjord-illustrative-season.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  $("status").textContent = "Illustrative scenario exported as CSV.";
});
let lastFocus;
function openDialog(name) {
  pause();
  lastFocus = document.activeElement;
  if (name === "advanced") {
    $("dialog-content").innerHTML =
      `<h2>A little more control.</h2><p>All values describe an illustrative cohort. They are not calibrated farm parameters.</p><div class="dialog-controls"><label>Growth model<select id="adv-growth"></select></label><label>Initial number of fish<input id="adv-fish" type="number" min="1000" max="200000" step="1000"></label><label>Initial mean weight (grams)<input id="adv-weight" type="number" min="50" max="500" step="10"></label><label>Intervention profile<select id="adv-method"><option value="broad">Broad pulse — affects all attached stages</option><option value="adult">Adult-focused pulse — more young stages survive</option></select></label><label class="range-label" for="adv-efficacy">Assumed adult-stage removal<output id="adv-efficacy-value"></output></label><input id="adv-efficacy" type="range" min="0" max="100" step="5"><label class="range-label" for="adv-pressure">Outside infestation pressure<output id="adv-pressure-value"></output></label><input id="adv-pressure" type="range" min="0" max="2" step="0.1"></div><p style="margin-top:20px">Interventions also have a small illustrative fish loss and temporary growth cost. The two simple curve models do not directly respond to temperature; their parasites still do.</p><button id="apply-advanced" class="play-button">Apply & explore →</button>`;
    $("adv-growth").innerHTML = Object.entries(GROWTH_MODELS)
      .map(([value, label]) => `<option value="${value}">${label}</option>`)
      .join("");
    for (const key of ["fish", "weight", "efficacy", "pressure"]) {
      const [minimum, maximum] = PARAMETER_LIMITS[key];
      $("adv-" + key).min = minimum;
      $("adv-" + key).max = maximum;
    }
    for (const key of ADVANCED_FIELDS) $("adv-" + key).value = parameters[key];
    function labels() {
      $("adv-efficacy-value").textContent = $("adv-efficacy").value + "%";
      $("adv-pressure-value").textContent =
        Number($("adv-pressure").value).toFixed(1) + "×";
    }
    labels();
    $("adv-efficacy").oninput = labels;
    $("adv-pressure").oninput = labels;
    $("apply-advanced").onclick = () => {
      for (const key of ["fish", "weight"]) {
        const input = $("adv-" + key);
        input.required = true;
        if (!input.reportValidity()) return;
      }
      for (const key of ADVANCED_FIELDS)
        parameters[key] = ["growth", "method"].includes(key)
          ? $("adv-" + key).value
          : Number($("adv-" + key).value);
      closeDialog();
      run();
    };
  } else
    $("dialog-content").innerHTML =
      DIALOG_CONTENT[name] || DIALOG_CONTENT.guide;
  $("dialog-content").querySelector("h2").id = "dialog-title";
  if (!$("info-dialog").open) $("info-dialog").showModal();
  $("info-dialog").scrollTop = 0;
  $("close-dialog").focus();
}
function closeDialog() {
  $("info-dialog").close();
}
document
  .querySelectorAll("[data-dialog]")
  .forEach((button) =>
    button.addEventListener("click", () => openDialog(button.dataset.dialog)),
  );
$("close-dialog").addEventListener("click", closeDialog);
$("info-dialog").addEventListener("click", (e) => {
  if (e.target === $("info-dialog")) {
    const bounds = $("info-dialog").getBoundingClientRect();
    if (
      e.clientX < bounds.left ||
      e.clientX > bounds.right ||
      e.clientY < bounds.top ||
      e.clientY > bounds.bottom
    )
      closeDialog();
  }
});
$("info-dialog").addEventListener("close", () => lastFocus?.focus());
run();
