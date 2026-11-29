const DIGIT_COLORS: readonly string[] = [
  "#1f2937", // 0 black
  "#78350f", // 1 brown
  "#dc2626", // 2 red
  "#ea580c", // 3 orange
  "#eab308", // 4 yellow
  "#16a34a", // 5 green
  "#2563eb", // 6 blue
  "#7c3aed", // 7 violet
  "#6b7280", // 8 grey
  "#f8fafc", // 9 white
];

const TOLERANCE_COLORS: Record<string, string> = {
  "±1%": "#78350f",
  "±2%": "#dc2626",
  "±5%": "#d4af37",
  "±10%": "#cbd5e1",
};

/**
 * Parses human-friendly resistance labels such as `"220Ω"`, `"4.7kΩ"`, `"10k"`,
 * `"1MΩ"`, or `"47"` into numeric ohms.
 */
export function parseResistanceOhms(label: string | undefined): number {
  if (!label) return 1000;
  const cleaned = label.replace(/Ω|ohm|ohms|\s+/gi, "").trim();
  const match = /^([0-9]+(?:\.[0-9]+)?)([kmg])?$/i.exec(cleaned);
  if (!match) return 1000;

  const base = Number(match[1]);
  if (!Number.isFinite(base) || base <= 0) return 1000;

  const suffix = (match[2] ?? "").toLowerCase();
  if (suffix === "k") return base * 1_000;
  if (suffix === "m") return base * 1_000_000;
  if (suffix === "g") return base * 1_000_000_000;
  return base;
}

/**
 * Computes 4-band EIA axial resistor stripe hex colors for a resistance value.
 */
export function getResistorColorBands(
  resistanceLabel: string | undefined,
  tolerance = "±5%"
): [string, string, string, string] {
  const ohms = parseResistanceOhms(resistanceLabel);
  if (ohms < 1) {
    return [DIGIT_COLORS[1]!, DIGIT_COLORS[0]!, "#d4af37", TOLERANCE_COLORS[tolerance] ?? "#d4af37"];
  }

  let scaled = ohms;
  let multiplier = 0;
  while (scaled >= 100) {
    scaled /= 10;
    multiplier++;
  }
  while (scaled < 10 && multiplier > -2) {
    scaled *= 10;
    multiplier--;
  }

  const rounded = Math.round(scaled);
  const d1 = Math.min(9, Math.max(0, Math.floor(rounded / 10)));
  const d2 = Math.min(9, Math.max(0, rounded % 10));

  let multColor = DIGIT_COLORS[0]!;
  if (multiplier === -1) multColor = "#d4af37"; // gold (x0.1)
  else if (multiplier === -2) multColor = "#cbd5e1"; // silver (x0.01)
  else multColor = DIGIT_COLORS[Math.min(9, Math.max(0, multiplier))] ?? DIGIT_COLORS[0]!;

  return [
    DIGIT_COLORS[d1] ?? "#1f2937",
    DIGIT_COLORS[d2] ?? "#1f2937",
    multColor,
    TOLERANCE_COLORS[tolerance] ?? "#d4af37",
  ];
}
