import test from "node:test";
import assert from "node:assert/strict";
import {
  biomassComparison,
  chartAxis,
  describeDay,
  seasonLabel,
} from "../dist/presentation.mjs";
import { calculate } from "../dist/model.mjs";

test("small differences stay meaningful instead of rounding to zero tonnes", () => {
  assert.equal(biomassComparison(0), "the same biomass as");
  assert.equal(biomassComparison(-0.001094), "1 kg less than");
  assert.equal(biomassComparison(-0.00015), "under 1 kg less than");
  assert.equal(biomassComparison(0.025), "25 kg more than");
  assert.equal(biomassComparison(6.89), "6.9 tonnes more than");
});

test("each tick states its plotted value on both small and large scales", () => {
  for (const [metric, peak] of [
    ["B", 0.48],
    ["B", 2.5],
    ["B", 2385],
    ["lice", 0],
    ["lice", 0.79],
    ["W", 5.5],
    ["N", 100],
  ]) {
    const { maximum, labels } = chartAxis(metric, peak);
    assert.ok(maximum >= peak);
    assert.equal(new Set(labels).size, 5);
    labels.forEach((text, i) =>
      assert.ok(Math.abs(Number(text) - (maximum * i) / 4) < 1e-9),
    );
  }
  assert.equal(chartAxis("N", 96).maximum, 100);
});

test("a zero-removal intervention does not claim to control lice", () => {
  const result = calculate({ efficacy: 0 });
  const caption = describeDay(
    result.main[110],
    result.untreated[110],
    result.p,
  );
  assert.match(caption, /removes no lice directly/);
});

test("an intervention before infestation does not claim a reduction", () => {
  const result = calculate({ seedDay: 100, treatmentDay: 10 });
  const caption = describeDay(result.main[20], result.untreated[20], result.p);
  assert.doesNotMatch(caption, /lower|reduced/);
});

test("the season is only complete at its endpoint", () => {
  assert.equal(seasonLabel(364), "EARLY SPRING");
  assert.equal(seasonLabel(365), "A SEASON COMPLETE");
});
