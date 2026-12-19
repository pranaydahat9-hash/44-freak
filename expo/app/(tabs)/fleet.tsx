import { router } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";

import {
  IconButton,
  ScreenTitle,
  Separator,
  SocBar,
  useTabScreenPadding,
} from "@/components/fleet/parts";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { clock, round1 } from "@/lib/fleet/format";
import { rangeKm, usableKwh } from "@/lib/fleet/optimizer";
import { useFleet } from "@/lib/fleet/store";
import type { Vehicle, VehicleStatus } from "@/lib/fleet/types";
import { useBreakpoint } from "@/lib/layout";
import { cn } from "@/lib/utils";

const STATUS_FILTERS: ("All" | VehicleStatus)[] = ["All", "Idle", "En-route", "Charging"];
const HEALTH_FILTERS = ["All", "Healthy ≥90%", "Watch <90%"] as const;

export default function FleetScreen() {
  const { vehicles, settings, result, updateVehicleStatus, removeVehicle, saveVehicle } =
    useFleet();
  const padding = useTabScreenPadding();
  const { isDesktop, isWide } = useBreakpoint();
  const toast = useToast();

  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"All" | VehicleStatus>("All");
  const [healthFilter, setHealthFilter] = useState<(typeof HEALTH_FILTERS)[number]>("All");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return vehicles.filter((v) => {
      if (statusFilter !== "All" && v.status !== statusFilter) return false;
      if (healthFilter === "Healthy ≥90%" && v.soh < 90) return false;
      if (healthFilter === "Watch <90%" && v.soh >= 90) return false;
      if (!q) return true;
      return (
        v.reg.toLowerCase().includes(q) ||
        v.model.toLowerCase().includes(q) ||
        v.id.toLowerCase().includes(q)
      );
    });
  }, [vehicles, query, statusFilter, healthFilter]);

  const selected: Vehicle | null =
    filtered.find((v) => v.id === selectedId) ?? vehicles.find((v) => v.id === selectedId) ?? null;

  const selectedAssignment = selected
    ? result?.assignments.find((a) => a.vehicleId === selected.id)
    : undefined;
  const selectedSessions = selected
    ? (result?.charging.filter((s) => s.vehicleId === selected.id) ?? [])
    : [];

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerStyle={padding}
      contentInsetAdjustmentBehavior="automatic"
    >
      <ScreenTitle
        title="Fleet"
        detail={`${filtered.length} of ${vehicles.length} vehicle${vehicles.length === 1 ? "" : "s"}`}
        action={
          isWide ? (
            <Button onPress={() => router.push("/vehicle-form")}>Add vehicle</Button>
          ) : (
            <IconButton
              icon="plus"
              label="Add vehicle"
              onPress={() => router.push("/vehicle-form")}
            />
          )
        }
      />

      {/* Search & Filters Bar */}
      <View className="mb-item gap-item rounded-card bg-card p-inset">
        <View className={cn("gap-item", isWide && "flex-row items-center")}>
          <View className={cn(isWide ? "flex-1" : "w-full")}>
            <Input
              value={query}
              onChangeText={setQuery}
              placeholder="Search by ID, registration, or model..."
              accessibilityLabel="Search vehicles"
            />
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View className="flex-row gap-stack">
              {STATUS_FILTERS.map((s) => {
                const on = statusFilter === s;
                return (
                  <Pressable
                    key={s}
                    accessibilityRole="button"
                    onPress={() => setStatusFilter(s)}
                    className={cn(
                      "min-h-[38px] justify-center rounded-full px-3.5",
                      on ? "bg-foreground" : "bg-secondary",
                    )}
                  >
                    <Text
                      className={cn(
                        "text-[13px] font-medium",
                        on ? "text-background" : "text-foreground",
                      )}
                    >
                      {s}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View className="flex-row gap-stack">
              {HEALTH_FILTERS.map((h) => {
                const on = healthFilter === h;
                return (
                  <Pressable
                    key={h}
                    accessibilityRole="button"
                    onPress={() => setHealthFilter(h)}
                    className={cn(
                      "min-h-[38px] justify-center rounded-full px-3.5",
                      on ? "bg-primary" : "bg-secondary",
                    )}
                  >
                    <Text
                      className={cn(
                        "text-[13px] font-medium",
                        on ? "text-primary-foreground" : "text-foreground",
                      )}
                    >
                      {h}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>
        </View>
      </View>

      {vehicles.length === 0 ? (
        <View className="rounded-card bg-card p-inset">
          <Text className="mb-item text-[15px] text-muted-foreground">
            Your EVs and their batteries will be listed here.
          </Text>
          <Button onPress={() => router.push("/vehicle-form")}>Add a vehicle</Button>
        </View>
      ) : (
        <View className={cn("gap-item", isDesktop && "flex-row items-start")}>
          {/* Main Table / Cards */}
          <View className={cn(isDesktop ? "flex-[2]" : "w-full")}>
            {isWide ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={true}>
                <View className="min-w-[780px] flex-1 overflow-hidden rounded-card bg-card">
                  {/* Table Header */}
                  <View className="flex-row items-center border-b border-border bg-secondary/50 px-inset py-item">
                    <Text className="w-[54px] text-[12px] font-semibold text-muted-foreground">
                      ID
                    </Text>
                    <Text className="w-[155px] text-[12px] font-semibold text-muted-foreground">
                      VEHICLE & MODEL
                    </Text>
                    <Text className="w-[140px] text-[12px] font-semibold text-muted-foreground">
                      SOC (FLOOR {settings.minSoc}%)
                    </Text>
                    <Text className="w-[70px] text-right text-[12px] font-semibold text-muted-foreground">
                      SOH
                    </Text>
                    <Text className="w-[82px] text-right text-[12px] font-semibold text-muted-foreground">
                      CAP (KWH)
                    </Text>
                    <Text className="w-[84px] text-right text-[12px] font-semibold text-muted-foreground">
                      RANGE
                    </Text>
                    <Text className="w-[82px] text-right text-[12px] font-semibold text-muted-foreground">
                      PAYLOAD
                    </Text>
                    <Text className="w-[90px] text-right text-[12px] font-semibold text-muted-foreground">
                      USAGE
                    </Text>
                    <Text className="w-[96px] text-right text-[12px] font-semibold text-muted-foreground">
                      STATUS
                    </Text>
                  </View>

                  {filtered.length === 0 ? (
                    <View className="p-inset">
                      <Text className="text-[14px] text-muted-foreground">
                        No vehicles match the active search or filters.
                      </Text>
                    </View>
                  ) : (
                    filtered.map((v, idx) => {
                      const activeRow = selected?.id === v.id;
                      return (
                        <View key={v.id}>
                          {idx > 0 ? <Separator /> : null}
                          <Pressable
                            accessibilityRole="button"
                            onPress={() => setSelectedId(activeRow ? null : v.id)}
                            className={cn(
                              "flex-row items-center px-inset py-item hover:bg-secondary/40",
                              activeRow && "bg-primary/10",
                            )}
                          >
                            <Text className="w-[54px] text-[13px] font-medium text-muted-foreground">
                              {v.id}
                            </Text>
                            <View className="w-[155px] pr-2">
                              <Text className="text-[14px] font-semibold">{v.reg}</Text>
                              <Text className="text-[12px] text-muted-foreground">{v.model}</Text>
                            </View>
                            <View className="w-[140px] pr-3">
                              <View className="flex-row items-baseline justify-between">
                                <Text
                                  className="text-[13px] font-semibold"
                                  style={{ fontVariant: ["tabular-nums"] }}
                                >
                                  {v.soc}%
                                </Text>
                                <Text className="text-[11px] text-muted-foreground">
                                  {round1((usableKwh(v) * v.soc) / 100)} kWh
                                </Text>
                              </View>
                              <SocBar soc={v.soc} floor={settings.minSoc} height={6} />
                            </View>
                            <Text
                              className={cn(
                                "w-[70px] text-right text-[13px] font-medium",
                                v.soh < 85 && "text-peak dark:text-peak-dark",
                              )}
                            >
                              {v.soh}%
                            </Text>
                            <Text className="w-[82px] text-right text-[13px]">
                              {v.batteryKwh}
                            </Text>
                            <Text className="w-[84px] text-right text-[13px]">
                              {Math.round(rangeKm(v))} km
                            </Text>
                            <Text className="w-[82px] text-right text-[13px]">
                              {v.payloadKg} kg
                            </Text>
                            <Text className="w-[90px] text-right text-[13px] text-muted-foreground">
                              {v.baseKwhPerKm} kWh/km
                            </Text>
                            <View className="w-[96px] items-end">
                              <View
                                className={cn(
                                  "rounded-full px-2.5 py-1",
                                  v.status === "Idle"
                                    ? "bg-secondary"
                                    : v.status === "Charging"
                                      ? "bg-peak/15 dark:bg-peak-dark/15"
                                      : "bg-primary/15",
                                )}
                              >
                                <Text
                                  className={cn(
                                    "text-[12px] font-semibold",
                                    v.status === "Charging"
                                      ? "text-peak dark:text-peak-dark"
                                      : v.status === "En-route"
                                        ? "text-primary"
                                        : "text-foreground",
                                  )}
                                >
                                  {v.status}
                                </Text>
                              </View>
                            </View>
                          </Pressable>
                        </View>
                      );
                    })
                  )}
                </View>
              </ScrollView>
            ) : (
              /* Mobile Card List */
              <View className="rounded-card bg-card px-inset">
                {filtered.map((v, idx) => (
                  <View key={v.id}>
                    {idx > 0 ? <Separator /> : null}
                    <Pressable
                      accessibilityRole="button"
                      onPress={() =>
                        router.push({ pathname: "/vehicle-form", params: { id: v.id } })
                      }
                      className="py-item active:opacity-60"
                    >
                      <View className="flex-row items-baseline gap-stack">
                        <Text className="flex-1 text-[17px] font-semibold">{v.reg}</Text>
                        <Text
                          className="text-[15px] font-semibold"
                          style={{ fontVariant: ["tabular-nums"] }}
                        >
                          {v.soc}%
                        </Text>
                      </View>
                      <View className="flex-row items-baseline gap-stack">
                        <Text className="flex-1 text-[13px] text-muted-foreground">
                          {v.model}, {v.batteryKwh} kWh · {v.payloadKg} kg
                        </Text>
                        <Text className="text-[13px] text-muted-foreground">
                          {Math.round(rangeKm(v))} km range
                        </Text>
                      </View>
                      <View className="mt-stack">
                        <SocBar soc={v.soc} floor={settings.minSoc} />
                      </View>
                      <View className="mt-inline flex-row gap-stack">
                        <Text className="flex-1 text-[13px] text-muted-foreground">
                          SoH {v.soh}% · {v.baseKwhPerKm} kWh/km
                        </Text>
                        <Text
                          className={
                            v.status === "Idle"
                              ? "text-[13px] text-muted-foreground"
                              : "text-[13px] font-medium text-primary"
                          }
                        >
                          {v.status}
                        </Text>
                      </View>
                    </Pressable>
                  </View>
                ))}
              </View>
            )}
          </View>

          {/* Desktop/Tablet Detail Drawer */}
          {isWide && selected ? (
            <View className={cn("rounded-card bg-card p-inset", isDesktop ? "flex-1" : "w-full")}>
              <View className="flex-row items-start gap-stack">
                <View className="flex-1">
                  <Text className="text-[12px] font-medium text-muted-foreground">
                    ID {selected.id} · {selected.model}
                  </Text>
                  <Text className="text-[20px] font-bold">{selected.reg}</Text>
                </View>
                <Pressable onPress={() => setSelectedId(null)} className="px-2 py-1">
                  <Text className="text-[13px] text-muted-foreground">Close</Text>
                </Pressable>
              </View>

              <View className="mt-item">
                <SocBar soc={selected.soc} floor={settings.minSoc} />
                <Text className="mt-inline text-[13px] text-muted-foreground">
                  {selected.soc}% SoC · {round1((usableKwh(selected) * selected.soc) / 100)} of{" "}
                  {round1(usableKwh(selected))} kWh usable ({selected.soh}% SoH)
                </Text>
              </View>

              <View className="mt-item flex-row flex-wrap gap-stack">
                <View className="min-w-[110px] flex-1 rounded-control bg-secondary/60 p-stack">
                  <Text className="text-[11px] text-muted-foreground">EST. RANGE</Text>
                  <Text className="text-[16px] font-bold">{Math.round(rangeKm(selected))} km</Text>
                </View>
                <View className="min-w-[110px] flex-1 rounded-control bg-secondary/60 p-stack">
                  <Text className="text-[11px] text-muted-foreground">PAYLOAD</Text>
                  <Text className="text-[16px] font-bold">{selected.payloadKg} kg</Text>
                </View>
                <View className="min-w-[110px] flex-1 rounded-control bg-secondary/60 p-stack">
                  <Text className="text-[11px] text-muted-foreground">CONSUMPTION</Text>
                  <Text className="text-[16px] font-bold">{selected.baseKwhPerKm} kWh/km</Text>
                </View>
              </View>

              <Text className="mb-inline mt-item text-[13px] font-semibold">Quick status</Text>
              <View className="flex-row gap-stack">
                {(["Idle", "En-route", "Charging"] as const).map((st) => (
                  <Pressable
                    key={st}
                    onPress={() => updateVehicleStatus(selected.id, st)}
                    className={cn(
                      "min-h-[36px] flex-1 items-center justify-center rounded-control px-2",
                      selected.status === st ? "bg-foreground" : "bg-secondary",
                    )}
                  >
                    <Text
                      className={cn(
                        "text-[13px] font-medium",
                        selected.status === st ? "text-background" : "text-foreground",
                      )}
                    >
                      {st}
                    </Text>
                  </Pressable>
                ))}
              </View>

              {selectedAssignment ? (
                <View className="mt-item rounded-control bg-secondary/50 p-stack">
                  <Text className="text-[13px] font-semibold">Planned shift</Text>
                  <Text className="text-[12px] text-muted-foreground">
                    {selectedAssignment.stops.length} stops · {selectedAssignment.totalKm} km ·{" "}
                    {selectedAssignment.energyKwh} kWh · ends at {selectedAssignment.endSoc}%
                  </Text>
                </View>
              ) : null}

              {selectedSessions.length > 0 ? (
                <View className="mt-stack rounded-control bg-secondary/50 p-stack">
                  <Text className="text-[13px] font-semibold">Scheduled charging</Text>
                  {selectedSessions.map((s) => (
                    <Text key={`${s.kind}${s.startMin}`} className="text-[12px] text-muted-foreground">
                      {s.kind}: {clock(s.startMin)}–{clock(s.endMin)} ({s.kwh} kWh)
                    </Text>
                  ))}
                </View>
              ) : null}

              <View className="mt-item flex-row gap-stack">
                <View className="flex-1">
                  <Button
                    variant="tinted"
                    onPress={() =>
                      router.push({ pathname: "/vehicle-form", params: { id: selected.id } })
                    }
                  >
                    Edit specs
                  </Button>
                </View>
                <View className="flex-1">
                  <Button
                    variant="ghost"
                    onPress={() => {
                      const backup = selected;
                      removeVehicle(backup.id);
                      setSelectedId(null);
                      toast.show({
                        message: `${backup.reg} removed`,
                        action: { label: "Undo", onPress: () => saveVehicle(backup) },
                      });
                    }}
                  >
                    Delete
                  </Button>
                </View>
              </View>
            </View>
          ) : null}
        </View>
      )}
    </ScrollView>
  );
}
