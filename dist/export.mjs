import { DEFAULTS } from "./model.mjs";

// Keep the original result columns in order. Settings travel with each
// observation, so filtering or combining seasons keeps their provenance.
const observations = [
  "day",
  "fish_alive",
  "mean_weight_g",
  "biomass_t",
  "adult_female_lice_per_fish",
  "temperature_c",
  "interventions",
  "biomass_without_intervention_t",
  "biomass_without_parasites_t",
];
const settings = Object.keys(DEFAULTS);

export function seasonCsv({ main, untreated, clean, p }) {
  const header = [
    ...observations,
    "model",
    ...settings.map((key) => "setting_" + key),
  ];
  // Only normalized numbers, booleans and fixed enum names are exported.
  const metadata = [
    "Fjord v0.1 (illustrative and uncalibrated)",
    ...settings.map((key) => p[key]),
  ];
  const rows = main.map((record, i) =>
    [
      record.day,
      record.N.toFixed(2),
      record.W.toFixed(3),
      record.B.toFixed(4),
      record.lice.toFixed(5),
      record.T.toFixed(2),
      record.treatments,
      untreated[i].B.toFixed(4),
      clean[i].B.toFixed(4),
      ...metadata,
    ].join(","),
  );
  return [header.join(","), ...rows].join("\r\n") + "\r\n";
}
