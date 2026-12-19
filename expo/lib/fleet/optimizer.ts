import { clock, round1 } from "./format";
import type {
  Assignment,
  ChargeSession,
  Delivery,
  OptimizationResult,
  Place,
  PlannedStop,
  Settings,
  Station,
  Vehicle,
} from "./types";

// Time-of-use slabs, as multipliers on a station's normal rate.
export const PEAK = { start: 18 * 60, end: 22 * 60, factor: 1.3 };
export const OFF_PEAK = { start: 22 * 60, end: 6 * 60, factor: 0.75 };

const ROAD_FACTOR = 1.3;
const SPEED_KMH = 24;
const SERVICE_MIN = 8;
/** Extra energy at a full load, as a share of the unladen figure. */
const FULL_LOAD_FACTOR = 0.3;
const PRIORITY_RANK = { High: 0, Normal: 1, Low: 2 } as const;

export type Slab = "Peak" | "Off-peak" | "Normal";

export function slabAt(min: number): Slab {
  const m = ((min % 1440) + 1440) % 1440;
  if (m >= PEAK.start && m < PEAK.end) return "Peak";
  if (m >= OFF_PEAK.start || m < OFF_PEAK.end) return "Off-peak";
  return "Normal";
}

export function tariffAt(base: number, min: number): number {
  const slab = slabAt(min);
  return base * (slab === "Peak" ? PEAK.factor : slab === "Off-peak" ? OFF_PEAK.factor : 1);
}

export function distanceKm(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h)) * ROAD_FACTOR;
}

/** distance_km * base_kwh_per_km * (1 + payload_factor) */
export function tripEnergy(
  km: number,
  baseKwhPerKm: number,
  loadKg: number,
  payloadKg: number,
): number {
  const payloadFactor = payloadKg > 0 ? FULL_LOAD_FACTOR * Math.min(1, loadKg / payloadKg) : 0;
  return km * baseKwhPerKm * (1 + payloadFactor);
}

/** Usable battery energy in kWh, after wear. */
export function usableKwh(v: Vehicle): number {
  return (v.batteryKwh * v.soh) / 100;
}

export function rangeKm(v: Vehicle): number {
  return (usableKwh(v) * v.soc) / 100 / v.baseKwhPerKm;
}

/** Cost of drawing `kw` from `start` for `minutes`, across tariff slabs. */
export function chargeCost(base: number, start: number, minutes: number, kw: number): number {
  let cost = 0;
  let t = start;
  const end = start + minutes;
  while (t < end) {
    const next = Math.min(end, Math.floor(t / 60) * 60 + 60);
    cost += tariffAt(base, t) * kw * ((next - t) / 60);
    t = next;
  }
  return cost;
}

type Booking = { start: number; end: number };

function freeFrom(bookings: Booking[], earliest: number, duration: number): number {
  let start = earliest;
  for (const b of [...bookings].sort((x, y) => x.start - y.start)) {
    if (start + duration <= b.start) break;
    if (start < b.end) start = b.end;
  }
  return start;
}

type Draft = {
  vehicle: Vehicle;
  stops: PlannedStop[];
  at: { lat: number; lng: number };
  time: number;
  energy: number;
  km: number;
};

export type OptimizeInput = {
  vehicles: Vehicle[];
  deliveries: Delivery[];
  stations: Station[];
  places: Place[];
  depot: Place;
  settings: Settings;
  /** When true, only vehicles currently marked Idle are considered for new dispatches. */
  onlyIdle?: boolean;
};

function peakLoad(sessions: { startMin: number; endMin: number; kw: number }[]): number {
  let max = 0;
  for (let t = PEAK.start; t < PEAK.end; t += 5) {
    let kw = 0;
    for (const s of sessions) if (s.startMin <= t && s.endMin > t) kw += s.kw;
    if (kw > max) max = kw;
  }
  return max;
}

export function optimize(input: OptimizeInput): OptimizationResult {
  const { vehicles, deliveries, stations, places, depot, settings, onlyIdle = false } = input;
  const place = (id: string) => places.find((p) => p.id === id) ?? depot;
  const travel = (km: number) => (km / SPEED_KMH) * 60;

  const eligibleVehicles = onlyIdle ? vehicles.filter((v) => v.status === "Idle") : vehicles;
  const drafts: Draft[] = eligibleVehicles.map((vehicle) => ({
    vehicle,
    stops: [],
    at: depot,
    time: settings.shiftStart,
    energy: 0,
    km: 0,
  }));

  const order = [...deliveries].sort(
    (a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] || a.windowEnd - b.windowEnd,
  );
  const unassigned: OptimizationResult["unassigned"] = [];

  // The most a vehicle can spend on the road: a full battery down to the safety floor.
  const ceiling = (v: Vehicle) => (usableKwh(v) * (100 - settings.minSoc)) / 100;
  const onHand = (v: Vehicle) => Math.max(0, (usableKwh(v) * (v.soc - settings.minSoc)) / 100);

  for (const job of order) {
    const pickup = place(job.pickupId);
    const drop = place(job.dropId);
    let best: {
      draft: Draft;
      added: number;
      arrive: number;
      km: number;
      energy: number;
      topUp: boolean;
    } | null = null;
    let fits = 0;
    let tooHeavy = 0;
    let tooLate = 0;
    let tooFar = 0;

    for (const draft of drafts) {
      const v = draft.vehicle;
      if (job.cargoKg > v.payloadKg) {
        tooHeavy++;
        continue;
      }
      const toPickup = distanceKm(draft.at, pickup);
      const loaded = distanceKm(pickup, drop);
      const home = distanceKm(drop, depot);
      const energy =
        tripEnergy(toPickup, v.baseKwhPerKm, 0, v.payloadKg) +
        tripEnergy(loaded, v.baseKwhPerKm, job.cargoKg, v.payloadKg);
      const homeEnergy = tripEnergy(home, v.baseKwhPerKm, 0, v.payloadKg);
      const previousHome = draft.stops.length
        ? tripEnergy(distanceKm(draft.at, depot), v.baseKwhPerKm, 0, v.payloadKg)
        : 0;
      const total = draft.energy + energy + homeEnergy;
      if (total > ceiling(v)) {
        tooFar++;
        continue;
      }
      const arrive = Math.max(
        draft.time + travel(toPickup) + SERVICE_MIN + travel(loaded),
        job.windowStart,
      );
      if (arrive > job.windowEnd) {
        tooLate++;
        continue;
      }
      fits++;
      const topUp = total > onHand(v);
      // Energy this job adds to the day; a vehicle that would need a top-up first is a slightly worse pick.
      const added = energy + homeEnergy - previousHome + (topUp ? 0.5 : 0);
      if (!best || added < best.added)
        best = { draft, added, arrive, km: toPickup + loaded, energy, topUp };
    }

    if (!best) {
      const why =
        drafts.length === 0
          ? "No idle vehicles are currently available."
          : tooHeavy === drafts.length
            ? `No vehicle can carry ${job.cargoKg} kg.`
            : tooLate > 0
              ? `No vehicle can arrive by ${clock(job.windowEnd)}.`
              : tooFar > 0
                ? `Every vehicle would drop below ${settings.minSoc}% charge.`
                : "No vehicle is available.";
      unassigned.push({ deliveryId: job.id, reason: why });
      continue;
    }

    const { draft } = best;
    const vBest = draft.vehicle;
    const remKwh = usableKwh(vBest) - (draft.energy + best.energy);
    const remSoc = Math.max(0, (remKwh / usableKwh(vBest)) * 100);
    const marginPts = Math.min(35, Math.max(0, ((remSoc - settings.minSoc) / 50) * 35));
    const efficiencyPts = Math.max(5, 30 - best.added * 2.5);
    const payloadPts = vBest.payloadKg > 0 ? 15 * (1 - Math.abs(0.65 - job.cargoKg / vBest.payloadKg)) : 10;
    const readinessPts = (vBest.status === "Idle" ? 10 : 6) + (best.topUp ? 0 : 10);
    const stopScore = Math.max(45, Math.min(99, Math.round(marginPts + efficiencyPts + payloadPts + readinessPts)));

    draft.energy += best.energy;
    draft.km += best.km;
    draft.time = best.arrive + SERVICE_MIN;
    draft.at = drop;
    draft.stops.push({
      deliveryId: job.id,
      arriveMin: Math.round(best.arrive),
      km: round1(best.km),
      energyKwh: round1(best.energy),
      score: stopScore,
      reason:
        `Adds the least energy (${round1(best.added)} kWh) of ${fits} vehicle${fits === 1 ? "" : "s"} that can carry ` +
        `${job.cargoKg} kg and arrive by ${clock(job.windowEnd)}` +
        (best.topUp ? ", after a top-up before departure." : "."),
    });
  }

  // Close each route back at the depot.
  const assignments: Assignment[] = [];
  const topUps = new Map<string, number>();
  const endSocOf = new Map<string, number>();
  const returnOf = new Map<string, number>();

  for (const draft of drafts) {
    const v = draft.vehicle;
    if (draft.stops.length === 0) {
      endSocOf.set(v.id, v.soc);
      returnOf.set(v.id, settings.shiftStart);
      continue;
    }
    const home = distanceKm(draft.at, depot);
    const energy = draft.energy + tripEnergy(home, v.baseKwhPerKm, 0, v.payloadKg);
    const km = draft.km + home;
    // A top-up carries a 3% cushion, so the route does not end exactly on the floor.
    const short = energy - onHand(v);
    const room = (usableKwh(v) * (100 - v.soc)) / 100;
    const topUp = short > 0 ? Math.min(room, short + usableKwh(v) * 0.03) : 0;
    const startSoc = v.soc + (topUp / usableKwh(v)) * 100;
    const endSoc = startSoc - (energy / usableKwh(v)) * 100;
    const returnMin = Math.round(draft.time + travel(home));
    if (topUp > 0) topUps.set(v.id, topUp);
    endSocOf.set(v.id, endSoc);
    returnOf.set(v.id, returnMin);
    const avgStopScore =
      draft.stops.reduce((sum, s) => sum + (s.score ?? 80), 0) / Math.max(1, draft.stops.length);
    const bufferBonus = Math.min(10, Math.max(0, (endSoc - settings.minSoc) / 3));
    const assignmentScore = Math.max(50, Math.min(99, Math.round(avgStopScore * 0.9 + bufferBonus)));

    assignments.push({
      vehicleId: v.id,
      stops: draft.stops,
      totalKm: round1(km),
      energyKwh: round1(energy),
      startSoc: round1(startSoc),
      endSoc: round1(endSoc),
      departMin: settings.shiftStart,
      returnMin,
      score: assignmentScore,
    });
  }

  // Charging: one list of bookings per connector, so no charger is double-booked.
  const book = new Map<string, Booking[][]>();
  for (const s of stations)
    book.set(
      s.id,
      Array.from({ length: Math.max(0, s.availableSlots) }, () => []),
    );
  const charging: ChargeSession[] = [];
  const smartLoad: { startMin: number; endMin: number; kw: number }[] = [];
  const home = [...stations].sort((a, b) => distanceKm(a, depot) - distanceKm(b, depot));

  const place1 = (
    v: Vehicle,
    kwh: number,
    earliest: number,
    latestEnd: number,
    preferEnd: number | null,
  ): {
    station: Station;
    connector: number;
    start: number;
    minutes: number;
    cost: number;
  } | null => {
    let pick: {
      station: Station;
      connector: number;
      start: number;
      minutes: number;
      cost: number;
    } | null = null;
    for (const station of home) {
      const kw = Math.min(station.powerKw, v.maxChargeKw);
      const minutes = Math.ceil((kwh / kw) * 60);
      const connectors = book.get(station.id) ?? [];
      for (let c = 0; c < connectors.length; c++) {
        // A top-up is placed to finish at `preferEnd`; an overnight charge starts as early as it may.
        const want = preferEnd === null ? earliest : Math.max(earliest, preferEnd - minutes);
        const start = freeFrom(connectors[c], want, minutes);
        if (start + minutes > latestEnd) continue;
        const cost = chargeCost(station.baseTariff, start, minutes, kw);
        const cheaper = !pick || cost < pick.cost - 0.01;
        const sooner = pick && Math.abs(cost - pick.cost) <= 0.01 && start < pick.start;
        if (cheaper || sooner) pick = { station, connector: c, start, minutes, cost };
      }
    }
    return pick;
  };

  const commit = (
    v: Vehicle,
    slot: NonNullable<ReturnType<typeof place1>>,
    kwh: number,
    fromSoc: number,
    kind: ChargeSession["kind"],
    reason: string,
  ) => {
    book
      .get(slot.station.id)!
      [slot.connector].push({ start: slot.start, end: slot.start + slot.minutes });
    const kw = Math.min(slot.station.powerKw, v.maxChargeKw);
    smartLoad.push({ startMin: slot.start, endMin: slot.start + slot.minutes, kw });
    charging.push({
      vehicleId: v.id,
      stationId: slot.station.id,
      connector: slot.connector + 1,
      startMin: slot.start,
      endMin: slot.start + slot.minutes,
      durationMin: slot.minutes,
      fromSoc: round1(fromSoc),
      toSoc: round1(fromSoc + (kwh / usableKwh(v)) * 100),
      kwh: round1(kwh),
      cost: Math.round(slot.cost),
      kind,
      reason,
    });
  };

  // Top-ups finish before the off-peak rate ends, or by departure at the latest.
  for (const v of vehicles) {
    const kwh = topUps.get(v.id);
    if (!kwh) continue;
    const offPeakEnd = Math.min(OFF_PEAK.end, settings.shiftStart);
    const slot =
      place1(v, kwh, 0, offPeakEnd, offPeakEnd) ??
      place1(v, kwh, 0, settings.shiftStart, settings.shiftStart);
    if (!slot) continue;
    const off =
      slabAt(slot.start) === "Off-peak" && slabAt(slot.start + slot.minutes - 1) === "Off-peak";
    commit(
      v,
      slot,
      kwh,
      v.soc,
      "Top-up",
      `Needs ${round1(kwh)} kWh more to finish its route above ${settings.minSoc}%. ` +
        (off
          ? "Charged before 06:00 at the off-peak rate."
          : "Charged just before departure; no off-peak slot was free."),
    );
  }

  // Overnight: the emptiest vehicles choose first, each taking the cheapest free connector after 22:00.
  const nextShift = 1440 + settings.shiftStart;
  const needs = vehicles
    .map((v) => ({ v, from: endSocOf.get(v.id) ?? v.soc }))
    .filter((n) => n.from < settings.targetSoc - 0.5)
    .sort((a, b) => a.from - b.from);

  for (const { v, from } of needs) {
    const kwh = (usableKwh(v) * (settings.targetSoc - from)) / 100;
    const back = returnOf.get(v.id) ?? settings.shiftStart;
    const offPeak = place1(v, kwh, Math.max(back, OFF_PEAK.start), nextShift, null);
    const slot = offPeak ?? place1(v, kwh, back, nextShift, null);
    if (!slot) continue;
    const allOff = slabAt(slot.start + slot.minutes - 1) === "Off-peak";
    commit(
      v,
      slot,
      kwh,
      from,
      "Overnight",
      offPeak
        ? `Waits for the off-peak rate at 22:00 (₹${round1(tariffAt(slot.station.baseTariff, slot.start))}/kWh), on the cheapest free connector` +
            (allOff ? "." : "; the last part runs after 06:00 at the normal rate.")
        : "No off-peak slot was free before the next shift, so it charges on return.",
    );
  }

  // Before: every vehicle plugs in when it needs to, first come first served, nearest free charger.
  const baseBook = new Map<string, Booking[][]>();
  for (const s of stations)
    baseBook.set(
      s.id,
      Array.from({ length: Math.max(0, s.availableSlots) }, () => []),
    );
  const baseLoad: { startMin: number; endMin: number; kw: number }[] = [];
  let baselineCost = 0;
  const plugIn = (v: Vehicle, kwh: number, earliest: number, endBy: number | null) => {
    let pick: { station: Station; c: number; start: number; minutes: number } | null = null;
    for (const station of home) {
      const kw = Math.min(station.powerKw, v.maxChargeKw);
      const minutes = Math.ceil((kwh / kw) * 60);
      const connectors = baseBook.get(station.id) ?? [];
      for (let c = 0; c < connectors.length; c++) {
        const start = freeFrom(
          connectors[c],
          endBy === null ? earliest : Math.max(earliest, endBy - minutes),
          minutes,
        );
        if (!pick || start < pick.start) pick = { station, c, start, minutes };
      }
      // The nearest charger wins unless it would make the vehicle wait over half an hour.
      if (pick && pick.start <= earliest + 30) break;
    }
    if (!pick) return;
    const kw = Math.min(pick.station.powerKw, v.maxChargeKw);
    baseBook
      .get(pick.station.id)!
      [pick.c].push({ start: pick.start, end: pick.start + pick.minutes });
    baseLoad.push({ startMin: pick.start, endMin: pick.start + pick.minutes, kw });
    baselineCost += chargeCost(pick.station.baseTariff, pick.start, pick.minutes, kw);
  };
  for (const v of vehicles) {
    const kwh = topUps.get(v.id);
    if (kwh) plugIn(v, kwh, 0, settings.shiftStart);
  }
  for (const { v, from } of [...needs].sort(
    (a, b) => (returnOf.get(a.v.id) ?? 0) - (returnOf.get(b.v.id) ?? 0),
  )) {
    plugIn(
      v,
      (usableKwh(v) * (settings.targetSoc - from)) / 100,
      returnOf.get(v.id) ?? settings.shiftStart,
      null,
    );
  }

  const optimizedCost = charging.reduce((sum, s) => sum + s.cost, 0);
  const baselinePeakKw = peakLoad(baseLoad);
  const optimizedPeakKw = peakLoad(smartLoad);
  const base = Math.round(baselineCost);

  return {
    ranAt: Date.now(),
    assignments,
    unassigned,
    charging: charging.sort((a, b) => a.startMin - b.startMin),
    summary: {
      baselineCost: base,
      optimizedCost,
      savedInr: base - optimizedCost,
      savedPct: base > 0 ? Math.round(((base - optimizedCost) / base) * 100) : 0,
      baselinePeakKw: round1(baselinePeakKw),
      optimizedPeakKw: round1(optimizedPeakKw),
      peakReductionPct:
        baselinePeakKw > 0
          ? Math.round(((baselinePeakKw - optimizedPeakKw) / baselinePeakKw) * 100)
          : 0,
      totalKwh: round1(charging.reduce((sum, s) => sum + s.kwh, 0)),
      totalKm: round1(assignments.reduce((sum, a) => sum + a.totalKm, 0)),
    },
  };
}
