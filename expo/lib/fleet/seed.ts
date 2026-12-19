import type { DayLog, Delivery, Place, Settings, Station, Vehicle } from "./types";

export const DEPOT_ID = "depot";

export const places: Place[] = [
  { id: DEPOT_ID, name: "Wadi hub", lat: 21.156, lng: 78.985 },
  { id: "sitabuldi", name: "Sitabuldi", lat: 21.143, lng: 79.085 },
  { id: "dharampeth", name: "Dharampeth", lat: 21.142, lng: 79.062 },
  { id: "sadar", name: "Sadar", lat: 21.162, lng: 79.078 },
  { id: "manish", name: "Manish Nagar", lat: 21.093, lng: 79.079 },
  { id: "hingna", name: "Hingna MIDC", lat: 21.109, lng: 78.984 },
  { id: "itwari", name: "Itwari", lat: 21.154, lng: 79.112 },
  { id: "kamptee", name: "Kamptee Road", lat: 21.19, lng: 79.11 },
  { id: "wardha", name: "Wardha Road", lat: 21.092, lng: 79.048 },
  { id: "trimurti", name: "Trimurti Nagar", lat: 21.118, lng: 79.05 },
  { id: "nandanvan", name: "Nandanvan", lat: 21.137, lng: 79.121 },
  { id: "koradi", name: "Koradi Road", lat: 21.214, lng: 79.088 },
  { id: "besa", name: "Besa", lat: 21.076, lng: 79.103 },
];

export const modelSpecs = {
  "Tata Ace EV": { batteryKwh: 21.3, baseKwhPerKm: 0.14, payloadKg: 600, maxChargeKw: 18 },
  "Tata Tigor EV": { batteryKwh: 26, baseKwhPerKm: 0.11, payloadKg: 300, maxChargeKw: 25 },
  "Mahindra Treo Zor": { batteryKwh: 7.4, baseKwhPerKm: 0.06, payloadKg: 550, maxChargeKw: 3 },
} as const;

export type ModelName = keyof typeof modelSpecs;
export const modelNames = Object.keys(modelSpecs) as ModelName[];

function v(
  id: string,
  reg: string,
  model: ModelName,
  soc: number,
  soh: number,
  status: Vehicle["status"],
): Vehicle {
  return { id, reg, model, soc, soh, status, ...modelSpecs[model] };
}

export const seedVehicles: Vehicle[] = [
  v("v1", "MH 31 FC 4821", "Tata Ace EV", 78, 96, "En-route"),
  v("v2", "MH 31 FC 5107", "Tata Ace EV", 41, 91, "Idle"),
  v("v3", "MH 49 BT 2260", "Tata Tigor EV", 64, 94, "En-route"),
  v("v4", "MH 40 CK 7734", "Mahindra Treo Zor", 88, 89, "Idle"),
  v("v5", "MH 40 CK 7812", "Mahindra Treo Zor", 32, 84, "Charging"),
  v("v6", "MH 31 GA 1093", "Tata Ace EV", 23, 78, "Charging"),
];

function d(
  id: string,
  customer: string,
  dropId: string,
  cargoKg: number,
  start: number,
  end: number,
  priority: Delivery["priority"],
): Delivery {
  return {
    id,
    customer,
    pickupId: DEPOT_ID,
    dropId,
    cargoKg,
    windowStart: start * 60,
    windowEnd: end * 60,
    priority,
  };
}

export const seedDeliveries: Delivery[] = [
  d("d1", "Haldiram's outlet", "sitabuldi", 420, 9, 11.5, "High"),
  d("d2", "Apna Bazaar", "dharampeth", 260, 9.5, 12, "Normal"),
  d("d3", "Shree Medicals", "sadar", 90, 9, 10.5, "High"),
  d("d4", "Purti Supermarket", "manish", 510, 11, 14, "Normal"),
  d("d5", "Vidarbha Auto Parts", "hingna", 380, 10, 13, "Normal"),
  d("d6", "Itwari Kirana Traders", "itwari", 540, 13, 16, "High"),
  d("d7", "Saoji Foods", "kamptee", 150, 14, 17, "Low"),
  d("d8", "Orange City Pharma", "wardha", 120, 15, 17.5, "High"),
  d("d9", "Trimurti Stationers", "trimurti", 200, 16, 18.5, "Normal"),
  d("d10", "Nandanvan Dairy", "nandanvan", 330, 17, 19.5, "Normal"),
  d("d11", "Koradi Hardware", "koradi", 470, 16.5, 19.5, "Low"),
];

export const seedStations: Station[] = [
  {
    id: "s-depot",
    name: "Wadi hub bays",
    lat: 21.156,
    lng: 78.985,
    type: "AC Slow",
    powerKw: 7.4,
    slots: 4,
    availableSlots: 3,
    baseTariff: 8.5,
  },
  {
    id: "s-sitabuldi",
    name: "Sitabuldi fast charge",
    lat: 21.146,
    lng: 79.081,
    type: "DC Fast",
    powerKw: 30,
    slots: 2,
    availableSlots: 1,
    baseTariff: 18,
  },
  {
    id: "s-wardha",
    name: "Wardha Road plaza",
    lat: 21.098,
    lng: 79.052,
    type: "DC Fast",
    powerKw: 60,
    slots: 3,
    availableSlots: 2,
    baseTariff: 19.5,
  },
  {
    id: "s-sadar",
    name: "Sadar parking",
    lat: 21.165,
    lng: 79.074,
    type: "AC Slow",
    powerKw: 11,
    slots: 2,
    availableSlots: 2,
    baseTariff: 12,
  },
  {
    id: "s-hingna",
    name: "Hingna MIDC gate",
    lat: 21.112,
    lng: 78.99,
    type: "DC Fast",
    powerKw: 25,
    slots: 2,
    availableSlots: 2,
    baseTariff: 17,
  },
];

export const defaultSettings: Settings = { minSoc: 15, targetSoc: 90, shiftStart: 8 * 60 };

export const seedHistory: DayLog[] = [
  {
    daysAgo: 7,
    km: 268,
    kwh: 33.4,
    peakKwh: 11.2,
    offPeakKwh: 22.2,
    delivered: 12,
    onTime: 11,
    savedInr: 61,
  },
  {
    daysAgo: 6,
    km: 301,
    kwh: 38.9,
    peakKwh: 9.6,
    offPeakKwh: 29.3,
    delivered: 14,
    onTime: 13,
    savedInr: 84,
  },
  {
    daysAgo: 5,
    km: 244,
    kwh: 30.1,
    peakKwh: 4.1,
    offPeakKwh: 26,
    delivered: 11,
    onTime: 11,
    savedInr: 92,
  },
  { daysAgo: 4, km: 0, kwh: 0, peakKwh: 0, offPeakKwh: 0, delivered: 0, onTime: 0, savedInr: 0 },
  {
    daysAgo: 3,
    km: 322,
    kwh: 41.7,
    peakKwh: 6.3,
    offPeakKwh: 35.4,
    delivered: 15,
    onTime: 13,
    savedInr: 118,
  },
  {
    daysAgo: 2,
    km: 287,
    kwh: 36.2,
    peakKwh: 3.8,
    offPeakKwh: 32.4,
    delivered: 13,
    onTime: 13,
    savedInr: 109,
  },
  {
    daysAgo: 1,
    km: 296,
    kwh: 37.5,
    peakKwh: 2.9,
    offPeakKwh: 34.6,
    delivered: 14,
    onTime: 13,
    savedInr: 121,
  },
];
