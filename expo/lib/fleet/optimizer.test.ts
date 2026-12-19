import { describe, expect, test } from "bun:test";

import { chargeCost, optimize, slabAt, tripEnergy } from "./optimizer";
import {
  DEPOT_ID,
  defaultSettings,
  places,
  seedDeliveries,
  seedStations,
  seedVehicles,
} from "./seed";

const depot = places.find((p) => p.id === DEPOT_ID)!;
const run = () =>
  optimize({
    vehicles: seedVehicles,
    deliveries: seedDeliveries,
    stations: seedStations,
    places,
    depot,
    settings: defaultSettings,
  });

describe("optimizer", () => {
  test("trip energy is distance * base rate * (1 + payload factor)", () => {
    expect(tripEnergy(10, 0.14, 0, 600)).toBeCloseTo(1.4);
    expect(tripEnergy(10, 0.14, 600, 600)).toBeCloseTo(1.4 * 1.3);
  });

  test("no vehicle ends its route below the 15% floor", () => {
    const result = run();
    expect(result.assignments.length).toBeGreaterThan(0);
    for (const a of result.assignments) expect(a.endSoc).toBeGreaterThanOrEqual(15 - 0.05);
  });

  test("every delivery is assigned once or reported as unassigned", () => {
    const result = run();
    const planned = result.assignments.flatMap((a) => a.stops.map((s) => s.deliveryId));
    expect(new Set(planned).size).toBe(planned.length);
    expect(planned.length + result.unassigned.length).toBe(seedDeliveries.length);
  });

  test("cargo never exceeds the vehicle's payload and arrivals are inside the window", () => {
    const result = run();
    for (const a of result.assignments) {
      const v = seedVehicles.find((x) => x.id === a.vehicleId)!;
      for (const s of a.stops) {
        const d = seedDeliveries.find((x) => x.id === s.deliveryId)!;
        expect(d.cargoKg).toBeLessThanOrEqual(v.payloadKg);
        expect(s.arriveMin).toBeLessThanOrEqual(d.windowEnd);
        expect(s.arriveMin).toBeGreaterThanOrEqual(d.windowStart);
      }
    }
  });

  test("no connector is booked by two vehicles at once, and none beyond the free slots", () => {
    const result = run();
    for (const a of result.charging) {
      const station = seedStations.find((s) => s.id === a.stationId)!;
      expect(a.connector).toBeLessThanOrEqual(station.availableSlots);
      for (const b of result.charging) {
        if (a === b || a.stationId !== b.stationId || a.connector !== b.connector) continue;
        expect(a.endMin <= b.startMin || b.endMin <= a.startMin).toBe(true);
      }
    }
  });

  test("overnight charging starts in the off-peak slab and costs no more than charging on return", () => {
    const result = run();
    const overnight = result.charging.filter((s) => s.kind === "Overnight");
    expect(overnight.length).toBeGreaterThan(0);
    for (const s of overnight) expect(slabAt(s.startMin)).toBe("Off-peak");
    expect(result.summary.optimizedCost).toBeLessThanOrEqual(result.summary.baselineCost);
    expect(result.summary.optimizedPeakKw).toBeLessThanOrEqual(result.summary.baselinePeakKw);
  });

  test("peak hours cost more than off-peak hours for the same charge", () => {
    expect(chargeCost(10, 19 * 60, 60, 7)).toBeCloseTo(91);
    expect(chargeCost(10, 23 * 60, 60, 7)).toBeCloseTo(52.5);
  });
});
