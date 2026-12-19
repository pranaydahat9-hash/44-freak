import { describe, expect, it } from "vitest";

import { toCsv } from "../../expo/lib/fleet/csv";
import { chargeCost, optimize, slabAt, tripEnergy } from "../../expo/lib/fleet/optimizer";
import {
  DEPOT_ID,
  defaultSettings,
  places,
  seedDeliveries,
  seedStations,
  seedVehicles,
} from "../../expo/lib/fleet/seed";

const depot = places.find((p) => p.id === DEPOT_ID)!;

describe("VoltFleet migration optimizer & CSV", () => {
  it("computes trip energy using distance * baseKwhPerKm * (1 + payloadFactor)", () => {
    expect(tripEnergy(10, 0.14, 0, 600)).toBeCloseTo(1.4);
    expect(tripEnergy(10, 0.14, 600, 600)).toBeCloseTo(1.4 * 1.3);
  });

  it("assigns deliveries, computes scores, and schedules off-peak charging below baseline cost", () => {
    const result = optimize({
      vehicles: seedVehicles,
      deliveries: seedDeliveries,
      stations: seedStations,
      places,
      depot,
      settings: defaultSettings,
    });

    expect(result.assignments.length).toBeGreaterThan(0);
    for (const a of result.assignments) {
      expect(a.endSoc).toBeGreaterThanOrEqual(defaultSettings.minSoc - 0.05);
      expect(a.score).toBeGreaterThanOrEqual(50);
      expect(a.score).toBeLessThanOrEqual(99);
    }
    const overnight = result.charging.filter((s) => s.kind === "Overnight");
    expect(overnight.length).toBeGreaterThan(0);
    for (const s of overnight) {
      expect(slabAt(s.startMin)).toBe("Off-peak");
      expect(s.durationMin).toBeGreaterThan(0);
    }
    expect(result.summary.optimizedCost).toBeLessThanOrEqual(result.summary.baselineCost);
  });

  it("respects onlyIdle filter when enabled", () => {
    const result = optimize({
      vehicles: seedVehicles,
      deliveries: seedDeliveries,
      stations: seedStations,
      places,
      depot,
      settings: defaultSettings,
      onlyIdle: true,
    });
    const idleIds = new Set(seedVehicles.filter((v) => v.status === "Idle").map((v) => v.id));
    for (const a of result.assignments) {
      expect(idleIds.has(a.vehicleId)).toBe(true);
    }
  });

  it("computes peak vs off-peak charging costs accurately", () => {
    expect(chargeCost(10, 19 * 60, 60, 7)).toBeCloseTo(91);
    expect(chargeCost(10, 23 * 60, 60, 7)).toBeCloseTo(52.5);
  });

  it("formats RFC-4180 CSV with proper escaping for commas and quotes", () => {
    const csv = toCsv(
      ["ID", "Customer", "Notes"],
      [
        ["d1", "Haldiram's, Nagpur", 'Needs "cold" box'],
        ["d2", "Purti", 510],
      ],
    );
    expect(csv).toBe(
      'ID,Customer,Notes\r\nd1,"Haldiram\'s, Nagpur","Needs ""cold"" box"\r\nd2,Purti,510',
    );
  });
});
