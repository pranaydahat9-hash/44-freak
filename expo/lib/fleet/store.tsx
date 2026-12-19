import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { optimize } from "./optimizer";
import {
  DEPOT_ID,
  defaultSettings,
  places,
  seedDeliveries,
  seedHistory,
  seedStations,
  seedVehicles,
} from "./seed";
import type {
  DayLog,
  Delivery,
  DeliveryStatus,
  OptimizationResult,
  Settings,
  Station,
  Vehicle,
  VehicleStatus,
} from "./types";

const KEY = "voltfleet/v1";

type Saved = {
  vehicles: Vehicle[];
  deliveries: Delivery[];
  settings: Settings;
  result: OptimizationResult | null;
  /** True while the example fleet, orders and history are still in place. */
  sample: boolean;
};

const initial: Saved = {
  vehicles: seedVehicles,
  deliveries: seedDeliveries,
  settings: defaultSettings,
  result: null,
  sample: true,
};

type Fleet = Saved & {
  stations: Station[];
  history: DayLog[];
  saveVehicle: (vehicle: Vehicle) => void;
  updateVehicleStatus: (id: string, status: VehicleStatus) => void;
  removeVehicle: (id: string) => void;
  saveDelivery: (delivery: Delivery) => void;
  updateDeliveryStatus: (id: string, status: DeliveryStatus) => void;
  assignDeliveryVehicle: (id: string, vehicleId: string | undefined) => void;
  removeDelivery: (id: string) => void;
  setSettings: (settings: Partial<Settings>) => void;
  runPlan: (options?: { onlyIdle?: boolean }) => OptimizationResult;
  clearSample: () => void;
  restoreSample: () => void;
};

const FleetContext = createContext<Fleet | null>(null);

export const depot = places.find((p) => p.id === DEPOT_ID)!;
export const placeName = (id: string) => places.find((p) => p.id === id)?.name ?? "Unknown";

export function newId(prefix: string): string {
  return `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

export function FleetProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Saved>(initial);
  const loaded = useRef(false);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        if (raw) setState({ ...initial, ...(JSON.parse(raw) as Partial<Saved>) });
      })
      .catch(() => {})
      .finally(() => {
        loaded.current = true;
      });
  }, []);

  useEffect(() => {
    if (loaded.current) AsyncStorage.setItem(KEY, JSON.stringify(state)).catch(() => {});
  }, [state]);

  // A plan describes the fleet and orders it was made from, so structural changes retire it.
  const change = useCallback((patch: (s: Saved) => Partial<Saved>) => {
    setState((s) => ({ ...s, ...patch(s), result: null }));
  }, []);

  const value = useMemo<Fleet>(() => {
    const upsert = <T extends { id: string }>(list: T[], item: T) =>
      list.some((x) => x.id === item.id)
        ? list.map((x) => (x.id === item.id ? item : x))
        : [...list, item];
    return {
      ...state,
      stations: seedStations,
      history: state.sample ? seedHistory : [],
      saveVehicle: (vehicle) => change((s) => ({ vehicles: upsert(s.vehicles, vehicle) })),
      updateVehicleStatus: (id, status) =>
        change((s) => ({
          vehicles: s.vehicles.map((v) => (v.id === id ? { ...v, status } : v)),
        })),
      removeVehicle: (id) => change((s) => ({ vehicles: s.vehicles.filter((v) => v.id !== id) })),
      saveDelivery: (delivery) => change((s) => ({ deliveries: upsert(s.deliveries, delivery) })),
      updateDeliveryStatus: (id, status) =>
        setState((s) => ({
          ...s,
          deliveries: s.deliveries.map((d) => (d.id === id ? { ...d, status } : d)),
        })),
      assignDeliveryVehicle: (id, vehicleId) =>
        setState((s) => ({
          ...s,
          deliveries: s.deliveries.map((d) =>
            d.id === id
              ? {
                  ...d,
                  assignedVehicleId: vehicleId,
                  status: vehicleId && (!d.status || d.status === "Pending") ? "Assigned" : d.status,
                }
              : d,
          ),
        })),
      removeDelivery: (id) =>
        change((s) => ({ deliveries: s.deliveries.filter((d) => d.id !== id) })),
      setSettings: (settings) => change((s) => ({ settings: { ...s.settings, ...settings } })),
      runPlan: (options) => {
        const result = optimize({
          vehicles: state.vehicles,
          deliveries: state.deliveries,
          stations: seedStations,
          places,
          depot,
          settings: state.settings,
          onlyIdle: options?.onlyIdle,
        });
        const assignedByDelivery = new Map<string, string>();
        for (const a of result.assignments) {
          for (const stop of a.stops) assignedByDelivery.set(stop.deliveryId, a.vehicleId);
        }
        setState((s) => ({
          ...s,
          deliveries: s.deliveries.map((d) => {
            const vid = assignedByDelivery.get(d.id);
            if (!vid) return d;
            return {
              ...d,
              assignedVehicleId: vid,
              status: d.status === "In Transit" || d.status === "Delivered" ? d.status : "Assigned",
            };
          }),
          result,
        }));
        return result;
      },
      clearSample: () =>
        setState((s) => ({ ...s, vehicles: [], deliveries: [], result: null, sample: false })),
      restoreSample: () => setState(initial),
    };
  }, [state, change]);

  return <FleetContext.Provider value={value}>{children}</FleetContext.Provider>;
}

export function useFleet(): Fleet {
  const fleet = useContext(FleetContext);
  if (!fleet) throw new Error("useFleet needs FleetProvider above it");
  return fleet;
}
