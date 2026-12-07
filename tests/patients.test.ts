import { describe, expect, it } from "vitest";
import type { Observation } from "../src/features/clinical";
import { chartData, observationsInWindow, symptomValue } from "../src/features/patients/observation-data";

const at = (hr: number) => new Date(Date.UTC(2026, 11, 6, hr)).toISOString();
const sample = (hr: number, value: number | null, quality: "valid" | "missing" | "invalid" = "valid"): Observation => ({
  id: String(hr), episodeId: "ep-test", measuredAt: at(hr), receivedAt: at(hr + 1),
  measurements: { painNrs: { value, unit: "/10", quality, qualityReason: null, measuredAt: at(hr), source: "manual" } },
  symptoms: { fever: false, chestPain: null },
});

describe("patient observations", () => {
  it("anchors windows to the supplied clock and preserves old gaps and exact timestamps", () => {
    const samples = [sample(-26, 1), sample(-24, 0), sample(-9, null, "missing"), sample(-4, 7, "invalid"), sample(-3, 2)];
    const inDay = observationsInWindow(samples, "24h", at(0));
    expect(inDay.map(o => o.id)).toEqual(["-24", "-9", "-4", "-3"]);
    expect(chartData(inDay, ["painNrs"]).map(p => [p.time, p.painNrs])).toEqual([
      [Date.parse(at(-24)), 0], [Date.parse(at(-9)), null], [Date.parse(at(-4)), null], [Date.parse(at(-3)), 2],
    ]);
    expect(observationsInWindow(samples, "all", at(0))).toHaveLength(5);
  });
  it("preserves measurement-specific times and does not turn missing symptoms into no", () => {
    const reading = sample(-9, 0);
    reading.measurements.painNrs!.measuredAt = at(-10);
    expect(chartData([reading], ["painNrs"])[0].time).toBe(Date.parse(at(-10)));
    expect(symptomValue(reading, "fever")).toBe(false);
    expect(symptomValue(reading, "chestPain")).toBeNull();
    expect(symptomValue(reading, "calfPain")).toBeNull();
  });
});
