import type { Observation, SymptomKey, VitalKey } from "@/features/clinical";

export type WindowKey = "24h" | "3d" | "7d" | "all";
export const symptomKeys: SymptomKey[] = ["fever", "shortnessOfBreath", "chestPain", "feelingUnwell", "calfPain", "dressingStain"];
export const vitalLabels: Record<VitalKey, [string, string]> = {
  spo2: ["SpO₂", "SpO₂"], temperature: ["Temperature", "Suhu"],
  systolicBp: ["Systolic BP", "TD sistolik"], diastolicBp: ["Diastolic BP", "TD diastolik"],
  heartRate: ["Heart rate", "Kadar nadi"], painNrs: ["Pain", "Kesakitan"], respiratoryRate: ["Respiratory rate", "Kadar pernafasan"],
};
export const symptomLabels: Record<SymptomKey, [string, string]> = {
  fever: ["Reported fever", "Demam dilaporkan"], shortnessOfBreath: ["Shortness of breath", "Sesak nafas"],
  chestPain: ["Chest pain", "Sakit dada"], feelingUnwell: ["Feeling unwell", "Rasa tidak sihat"],
  calfPain: ["Calf pain", "Sakit betis"], dressingStain: ["Staining on dressing", "Kesan pada balutan"],
};
export const chartGroups = [
  { id: "oxygen", label: ["Oxygen saturation", "Ketepuan oksigen"], keys: ["spo2"], unit: "%" },
  { id: "pressure", label: ["Blood pressure", "Tekanan darah"], keys: ["systolicBp", "diastolicBp"], unit: "mmHg" },
  { id: "pulse", label: vitalLabels.heartRate, keys: ["heartRate"], unit: "bpm" },
  { id: "temperature", label: vitalLabels.temperature, keys: ["temperature"], unit: "°C" },
  { id: "pain", label: vitalLabels.painNrs, keys: ["painNrs"], unit: "/10" },
  { id: "breathing", label: vitalLabels.respiratoryRate, keys: ["respiratoryRate"], unit: "/min" },
] as const;

export function observationsInWindow(observations: Observation[], window: WindowKey, nowIso: string) {
  if (window === "all") return observations;
  const end = Date.parse(nowIso);
  const duration = { "24h": 1, "3d": 3, "7d": 7 }[window] * 86_400_000;
  return observations.filter(o => Date.parse(o.measuredAt) >= end - duration && Date.parse(o.measuredAt) <= end);
}

export function chartData(observations: Observation[], keys: readonly VitalKey[]) {
  const points = new Map<number, { time: number } & Partial<Record<VitalKey, number | null>>>();
  for (const observation of observations) {
    for (const key of keys) {
      const measurement = observation.measurements[key];
      const time = Date.parse(measurement?.measuredAt ?? observation.measuredAt);
      const point = points.get(time) ?? { time };
      point[key] = measurement && ["valid", "flagged"].includes(measurement.quality) ? measurement.value : null;
      points.set(time, point);
    }
  }
  return [...points.values()].sort((a, b) => a.time - b.time);
}

export function symptomValue(observation: Observation, key: SymptomKey) {
  return observation.symptoms[key] ?? null;
}
