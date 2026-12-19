export type Place = { id: string; name: string; lat: number; lng: number };

export type VehicleStatus = "Idle" | "En-route" | "Charging";

export type Vehicle = {
  id: string;
  reg: string;
  model: string;
  batteryKwh: number;
  /** State of charge, 0-100. */
  soc: number;
  /** State of health, 0-100. */
  soh: number;
  baseKwhPerKm: number;
  payloadKg: number;
  maxChargeKw: number;
  status: VehicleStatus;
};

export type Priority = "High" | "Normal" | "Low";

export type DeliveryStatus = "Pending" | "Assigned" | "In Transit" | "Delivered";

export type Delivery = {
  id: string;
  customer: string;
  pickupId: string;
  dropId: string;
  cargoKg: number;
  /** Minutes after midnight. */
  windowStart: number;
  windowEnd: number;
  priority: Priority;
  status?: DeliveryStatus;
  assignedVehicleId?: string;
};

export type Station = {
  id: string;
  name: string;
  lat: number;
  lng: number;
  type: "DC Fast" | "AC Slow";
  powerKw: number;
  slots: number;
  availableSlots: number;
  /** Rupees per kWh at the normal rate. */
  baseTariff: number;
};

export type Settings = {
  /** Lowest state of charge a vehicle may reach, percent. */
  minSoc: number;
  /** State of charge the overnight charge aims for, percent. */
  targetSoc: number;
  /** Minutes after midnight the shift starts. */
  shiftStart: number;
};

export type PlannedStop = {
  deliveryId: string;
  arriveMin: number;
  km: number;
  energyKwh: number;
  score?: number;
  reason: string;
};

export type Assignment = {
  vehicleId: string;
  stops: PlannedStop[];
  totalKm: number;
  energyKwh: number;
  startSoc: number;
  endSoc: number;
  departMin: number;
  returnMin: number;
  score?: number;
};

export type ChargeSession = {
  vehicleId: string;
  stationId: string;
  connector: number;
  /** Minutes after midnight of the shift day; past 1440 is the next morning. */
  startMin: number;
  endMin: number;
  durationMin?: number;
  fromSoc: number;
  toSoc: number;
  kwh: number;
  cost: number;
  kind: "Top-up" | "Overnight";
  reason: string;
};

export type OptimizationResult = {
  ranAt: number;
  assignments: Assignment[];
  unassigned: { deliveryId: string; reason: string }[];
  charging: ChargeSession[];
  summary: {
    baselineCost: number;
    optimizedCost: number;
    savedInr: number;
    savedPct: number;
    baselinePeakKw: number;
    optimizedPeakKw: number;
    peakReductionPct: number;
    totalKwh: number;
    totalKm: number;
  };
};

export type DayLog = {
  /** Days before today, 1 = yesterday. */
  daysAgo: number;
  km: number;
  kwh: number;
  peakKwh: number;
  offPeakKwh: number;
  delivered: number;
  onTime: number;
  savedInr: number;
};
