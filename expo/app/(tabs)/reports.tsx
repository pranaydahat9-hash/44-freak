import { useState } from "react";
import { ScrollView, View } from "react-native";

import { ScreenTitle, Separator, useTabScreenPadding } from "@/components/fleet/parts";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { toCsv } from "@/lib/fleet/csv";
import { downloadCsv } from "@/lib/fleet/csvDownload";
import { clock, inr, round1 } from "@/lib/fleet/format";
import { distanceKm, rangeKm, usableKwh } from "@/lib/fleet/optimizer";
import { places } from "@/lib/fleet/seed";
import { depot, placeName, useFleet } from "@/lib/fleet/store";
import { useBreakpoint } from "@/lib/layout";
import { cn } from "@/lib/utils";

export default function ReportsScreen() {
  const { vehicles, deliveries, stations, history, result, runPlan } = useFleet();
  const padding = useTabScreenPadding();
  const { isDesktop, isWide } = useBreakpoint();
  const toast = useToast();
  const [lastExport, setLastExport] = useState<string | null>(null);

  const placeOf = (id: string) => places.find((p) => p.id === id) ?? depot;

  const exportCsv = async (filename: string, headers: string[], rows: (string | number)[][]) => {
    const csv = toCsv(headers, rows);
    const ok = await downloadCsv(filename, csv);
    if (ok) {
      setLastExport(filename);
      toast.show({ message: `Exported ${filename}` });
    } else {
      toast.show({ message: `Could not export ${filename}` });
    }
  };

  const exportFleetCsv = () =>
    exportCsv(
      "voltfleet-vehicles.csv",
      [
        "Vehicle ID",
        "Registration",
        "Model",
        "Battery (kWh)",
        "Usable (kWh)",
        "SoC (%)",
        "SoH (%)",
        "Est Range (km)",
        "Payload (kg)",
        "Base Consumption (kWh/km)",
        "Max Charge (kW)",
        "Status",
      ],
      vehicles.map((v) => [
        v.id,
        v.reg,
        v.model,
        v.batteryKwh,
        round1(usableKwh(v)),
        v.soc,
        v.soh,
        Math.round(rangeKm(v)),
        v.payloadKg,
        v.baseKwhPerKm,
        v.maxChargeKw,
        v.status,
      ]),
    );

  const exportDeliveriesCsv = () =>
    exportCsv(
      "voltfleet-deliveries.csv",
      [
        "Delivery ID",
        "Customer",
        "Pickup",
        "Destination",
        "Distance (km)",
        "Cargo (kg)",
        "Window Start",
        "Window End",
        "Priority",
        "Assigned Vehicle",
        "Status",
      ],
      deliveries.map((d) => {
        const assignedVid =
          d.assignedVehicleId ??
          result?.assignments.find((a) => a.stops.some((s) => s.deliveryId === d.id))?.vehicleId;
        const reg = assignedVid
          ? (vehicles.find((v) => v.id === assignedVid)?.reg ?? assignedVid)
          : "Unassigned";
        return [
          d.id,
          d.customer,
          placeName(d.pickupId),
          placeName(d.dropId),
          round1(distanceKm(placeOf(d.pickupId), placeOf(d.dropId))),
          d.cargoKg,
          clock(d.windowStart),
          clock(d.windowEnd),
          d.priority,
          reg,
          d.status ?? (assignedVid ? "Assigned" : "Pending"),
        ];
      }),
    );

  const exportOptimizationCsv = () => {
    const active = result ?? runPlan();
    return exportCsv(
      "voltfleet-optimization-report.csv",
      [
        "Section",
        "Vehicle",
        "Station / Stops",
        "Start",
        "End",
        "Distance (km)",
        "Energy (kWh)",
        "End SoC (%)",
        "Score",
        "Cost (INR)",
        "Notes",
      ],
      [
        ...active.assignments.map((a) => [
          "Route Assignment",
          vehicles.find((v) => v.id === a.vehicleId)?.reg ?? a.vehicleId,
          `${a.stops.length} stops`,
          clock(a.departMin),
          clock(a.returnMin),
          a.totalKm,
          a.energyKwh,
          a.endSoc,
          a.score ?? "",
          "",
          a.stops.map((s) => deliveries.find((d) => d.id === s.deliveryId)?.customer).join(" -> "),
        ]),
        ...active.charging.map((c) => [
          `Charging (${c.kind})`,
          vehicles.find((v) => v.id === c.vehicleId)?.reg ?? c.vehicleId,
          `${stations.find((s) => s.id === c.stationId)?.name ?? c.stationId} #${c.connector}`,
          clock(c.startMin),
          clock(c.endMin),
          "",
          c.kwh,
          c.toSoc,
          "",
          c.cost,
          c.reason,
        ]),
      ],
    );
  };

  const total7dKwh = round1(history.reduce((s, d) => s + d.kwh, 0));
  const total7dKm = round1(history.reduce((s, d) => s + d.km, 0));
  const total7dSaved = history.reduce((s, d) => s + d.savedInr, 0);
  const totalDelivered = history.reduce((s, d) => s + d.delivered, 0);
  const totalOnTime = history.reduce((s, d) => s + d.onTime, 0);

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerStyle={padding}
      contentInsetAdjustmentBehavior="automatic"
    >
      <ScreenTitle
        title="Reports & Analytics"
        detail="Fleet energy, delivery efficiency, charging cost analysis, and CSV exports"
      />

      {/* CSV Export Actions */}
      <View className="mb-group rounded-card bg-card p-inset">
        <Text className="text-[17px] font-semibold">CSV Export Center</Text>
        <Text className="mb-item mt-inline text-[13px] text-muted-foreground">
          Generate RFC-4180 CSV files directly from live fleet, delivery, and optimization records.
          {lastExport ? ` Last exported: ${lastExport}` : ""}
        </Text>
        <View className={cn("gap-stack", isWide && "flex-row flex-wrap")}>
          <Button onPress={exportFleetCsv}>Export Fleet CSV</Button>
          <Button variant="tinted" onPress={exportDeliveriesCsv}>
            Export Deliveries CSV
          </Button>
          <Button variant="tinted" onPress={exportOptimizationCsv}>
            Export Optimization & Charging CSV
          </Button>
        </View>
      </View>

      {/* Multi-column Reports Grid */}
      <View className={cn("gap-item", isDesktop && "flex-row items-start")}>
        {/* Left: Energy & Delivery Efficiency */}
        <View className={cn("gap-item", isDesktop ? "flex-1" : "w-full")}>
          <View className="rounded-card bg-card p-inset">
            <Text className="mb-stack text-[17px] font-semibold">
              Fleet Energy & Delivery Efficiency
            </Text>
            <View className="flex-row flex-wrap gap-item py-stack">
              <View className="min-w-[140px] flex-1">
                <Text className="text-[22px] font-bold">{total7dKwh} kWh</Text>
                <Text className="text-[12px] text-muted-foreground">7d energy consumed</Text>
              </View>
              <View className="min-w-[140px] flex-1">
                <Text className="text-[22px] font-bold">{total7dKm} km</Text>
                <Text className="text-[12px] text-muted-foreground">7d fleet distance</Text>
              </View>
              <View className="min-w-[140px] flex-1">
                <Text className="text-[22px] font-bold text-primary">
                  {totalDelivered ? Math.round((totalOnTime / totalDelivered) * 100) : 0}%
                </Text>
                <Text className="text-[12px] text-muted-foreground">
                  On-time rate ({totalOnTime}/{totalDelivered})
                </Text>
              </View>
              <View className="min-w-[140px] flex-1">
                <Text className="text-[22px] font-bold text-primary">₹{inr(total7dSaved)}</Text>
                <Text className="text-[12px] text-muted-foreground">7d charging savings</Text>
              </View>
            </View>
          </View>

          <View className="rounded-card bg-card p-inset">
            <Text className="mb-stack text-[17px] font-semibold">Vehicle Performance Summary</Text>
            {vehicles.map((v, i) => {
              const assigned = result?.assignments.find((a) => a.vehicleId === v.id);
              return (
                <View key={v.id}>
                  {i > 0 ? <Separator /> : null}
                  <View className="flex-row items-center justify-between py-stack">
                    <View className="flex-1">
                      <Text className="text-[14px] font-semibold">{v.reg}</Text>
                      <Text className="text-[12px] text-muted-foreground">
                        {v.model} · SoC {v.soc}% · SoH {v.soh}%
                      </Text>
                    </View>
                    <Text className="text-[13px] font-medium">
                      {assigned
                        ? `${assigned.stops.length} stops · ${assigned.totalKm} km · ${assigned.energyKwh} kWh`
                        : `${Math.round(rangeKm(v))} km range`}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>
        </View>

        {/* Right: Charging Cost Analysis & Optimization */}
        <View className={cn("gap-item", isDesktop ? "flex-1" : "w-full")}>
          <View className="rounded-card bg-card p-inset">
            <Text className="mb-stack text-[17px] font-semibold">
              Charging Cost & Optimization Results
            </Text>
            {!result ? (
              <View className="gap-stack">
                <Text className="text-[14px] text-muted-foreground">
                  Run the optimizer to populate live baseline vs smart charging cost comparisons.
                </Text>
                <Button
                  onPress={() => runPlan()}
                  disabled={vehicles.length === 0 || deliveries.length === 0}
                >
                  Run optimization now
                </Button>
              </View>
            ) : (
              <View className="gap-stack">
                <View className="flex-row justify-between py-1">
                  <Text className="text-[14px] text-muted-foreground">Baseline charging cost</Text>
                  <Text className="text-[14px] font-semibold">
                    ₹{inr(result.summary.baselineCost)}
                  </Text>
                </View>
                <Separator />
                <View className="flex-row justify-between py-1">
                  <Text className="text-[14px] text-muted-foreground">Smart schedule cost</Text>
                  <Text className="text-[14px] font-semibold text-primary">
                    ₹{inr(result.summary.optimizedCost)}
                  </Text>
                </View>
                <Separator />
                <View className="flex-row justify-between py-1">
                  <Text className="text-[14px] text-muted-foreground">Net savings</Text>
                  <Text className="text-[14px] font-semibold text-primary">
                    ₹{inr(result.summary.savedInr)} ({result.summary.savedPct}%)
                  </Text>
                </View>
                <Separator />
                <View className="flex-row justify-between py-1">
                  <Text className="text-[14px] text-muted-foreground">Peak demand reduction</Text>
                  <Text className="text-[14px] font-semibold">
                    {result.summary.baselinePeakKw} kW → {result.summary.optimizedPeakKw} kW (
                    {result.summary.peakReductionPct}%)
                  </Text>
                </View>
                <Separator />
                <View className="flex-row justify-between py-1">
                  <Text className="text-[14px] text-muted-foreground">Assigned / Unassigned</Text>
                  <Text className="text-[14px] font-semibold">
                    {deliveries.length - result.unassigned.length} assigned ·{" "}
                    {result.unassigned.length} unassigned
                  </Text>
                </View>
              </View>
            )}
          </View>

          <View className="rounded-card bg-card p-inset">
            <Text className="mb-stack text-[17px] font-semibold">Charging Station Utilization</Text>
            {stations.map((s, i) => {
              const booked = result?.charging.filter((c) => c.stationId === s.id).length ?? 0;
              return (
                <View key={s.id}>
                  {i > 0 ? <Separator /> : null}
                  <View className="flex-row items-center justify-between py-stack">
                    <View className="flex-1">
                      <Text className="text-[14px] font-semibold">{s.name}</Text>
                      <Text className="text-[12px] text-muted-foreground">
                        {s.type} · {s.powerKw} kW · ₹{s.baseTariff}/kWh base
                      </Text>
                    </View>
                    <Text className="text-[13px] font-medium">
                      {s.availableSlots}/{s.slots} free{booked ? ` · ${booked} planned` : ""}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>
        </View>
      </View>
    </ScrollView>
  );
}
