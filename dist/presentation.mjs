import { DAYS } from "./model.mjs";

export function biomassComparison(tonnes) {
  const magnitude = Math.abs(tonnes);
  if (magnitude < 1e-9) return "the same biomass as";
  const amount =
    magnitude >= 0.1
      ? `${magnitude.toFixed(1)} tonnes`
      : magnitude >= 0.001
        ? `${Math.round(magnitude * 1000)} kg`
        : "under 1 kg";
  return `${amount} ${tonnes > 0 ? "more" : "less"} than`;
}

// Choose a step with two significant digits for small values. Rounding
// each label independently can give multiple grid lines the same label.
export function chartAxis(metric, maximum) {
  if (metric === "N")
    return { maximum: 100, labels: ["0", "25", "50", "75", "100"] };
  const rawStep = Math.max(0.1, maximum * 1.12) / 4;
  const decimals = Math.max(0, 1 - Math.floor(Math.log10(rawStep)));
  const scale = 10 ** decimals;
  const step = Math.ceil(rawStep * scale) / scale;
  return {
    maximum: step * 4,
    labels: Array.from({ length: 5 }, (_, i) => (step * i).toFixed(decimals)),
  };
}

export function seasonLabel(day) {
  if (day === DAYS) return "A SEASON COMPLETE";
  if (day < 60 || day >= 330) return "EARLY SPRING";
  if (day < 150) return "SUMMER";
  if (day < 240) return "AUTUMN";
  return "WINTER";
}

export function describeDay(record, untreatedRecord, parameters) {
  if (record.day === DAYS)
    return "Compare survival, weight and sea lice at the end of the year.";
  if (record.recovery > 0) {
    if (parameters.efficacy === 0)
      return "This intervention removes no lice directly. Fish still face losses and slower growth.";
    return "The model includes a small loss of fish and slower growth during recovery.";
  }
  if (record.treatments > 0 && record.mobile < untreatedRecord.mobile - 1e-9)
    return "There are fewer mobile lice than without intervention. Their numbers can rise again.";
  if (record.lice > 0.35)
    return "More adult females can produce more offspring. Lice can also arrive from outside.";
  if (parameters.infestation && record.day >= parameters.seedDay)
    return "Young lice attach to the salmon and mature. Watch the count of adult females.";
  if (record.day > 10)
    return "Biomass combines the number of surviving salmon with their average weight.";
  return "In this simulation, salmon grow without reproducing. Play the season to see how they change.";
}
