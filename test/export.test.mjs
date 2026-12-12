import test from "node:test";
import assert from "node:assert/strict";
import { seasonCsv } from "../dist/export.mjs";
import { DEFAULTS, DAYS, calculate } from "../dist/model.mjs";

test("CSV has a single header and a rectangular table of observations and settings", () => {
  const data = calculate({
    fish: 1000,
    weight: 50,
    warming: -3,
    repeat: true,
    growth: "gompertz",
    method: "adult",
  });
  const [header, ...rows] = seasonCsv(data)
    .trimEnd()
    .split("\r\n")
    .map((line) => line.split(","));
  assert.deepEqual(header.slice(0, 9), [
    "day",
    "fish_alive",
    "mean_weight_g",
    "biomass_t",
    "adult_female_lice_per_fish",
    "temperature_c",
    "interventions",
    "biomass_without_intervention_t",
    "biomass_without_parasites_t",
  ]);
  assert.equal(rows.length, DAYS + 1);
  assert.equal(new Set(header).size, header.length);
  rows.forEach((row, i) => {
    assert.equal(row.length, header.length);
    assert.equal(Number(row[0]), i);
    assert.equal(row[3], data.main[i].B.toFixed(4));
    assert.equal(row[6], String(data.main[i].treatments));
    assert.equal(row[7], data.untreated[i].B.toFixed(4));
    assert.equal(row[8], data.clean[i].B.toFixed(4));
    assert.match(row[9], /illustrative and uncalibrated/);
    for (const key of Object.keys(DEFAULTS))
      assert.equal(row[header.indexOf("setting_" + key)], String(data.p[key]));
  });
});
