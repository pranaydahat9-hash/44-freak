import { router } from "expo-router";
import { useState } from "react";
import { FlatList, Pressable, ScrollView, View } from "react-native";

import {
  IconButton,
  ScreenTitle,
  SectionTitle,
  Separator,
  SocBar,
  useTabScreenPadding,
} from "@/components/fleet/parts";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { clock, inr, round1 } from "@/lib/fleet/format";
import { distanceKm, rangeKm, tariffAt, usableKwh } from "@/lib/fleet/optimizer";
import { places } from "@/lib/fleet/seed";
import { depot, useFleet } from "@/lib/fleet/store";
import type { Vehicle } from "@/lib/fleet/types";
import { useBreakpoint } from "@/lib/layout";
import { space } from "@/lib/theme";
import { cn } from "@/lib/utils";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const COLUMN = 132;

/** One vehicle as a standing battery: the fill is its charge, the line its safety floor. */
function Battery({ vehicle, floor }: { vehicle: Vehicle; floor: number }) {
  const low = vehicle.soc < floor + 10;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${vehicle.reg}, ${vehicle.soc} percent, ${vehicle.status}`}
      onPress={() => router.push({ pathname: "/vehicle-form", params: { id: vehicle.id } })}
      className="w-[72px] items-center active:opacity-75"
    >
      <Text className="text-[15px] font-semibold" style={{ fontVariant: ["tabular-nums"] }}>
        {vehicle.soc}%
      </Text>
      <View
        className="mt-inline w-[44px] overflow-hidden rounded-control bg-secondary"
        style={{ height: COLUMN }}
      >
        <View
          className={cn(
            "absolute bottom-0 left-0 right-0",
            low ? "bg-peak dark:bg-peak-dark" : "bg-primary",
          )}
          style={{ height: `${vehicle.soc}%` }}
        />
        <View
          className="absolute left-0 right-0 h-[2px] bg-foreground/55"
          style={{ bottom: `${floor}%` }}
        />
      </View>
      <Text className="mt-inline text-[13px] font-medium">{vehicle.reg.slice(-4)}</Text>
      <Text className="text-[12px] text-muted-foreground">{vehicle.status}</Text>
    </Pressable>
  );
}

function KpiCard({
  value,
  unit,
  label,
  detail,
  accent,
}: {
  value: string;
  unit?: string;
  label: string;
  detail?: string;
  accent?: "primary" | "peak";
}) {
  return (
    <View className="min-w-[155px] flex-1 rounded-card bg-card p-inset">
      <Text className="text-[12px] font-medium text-muted-foreground">{label}</Text>
      <View className="mt-inline flex-row items-baseline gap-inline">
        <Text
          className={cn(
            "text-[24px] font-bold tracking-tight",
            accent === "primary"
              ? "text-primary"
              : accent === "peak"
                ? "text-peak dark:text-peak-dark"
                : "text-foreground",
          )}
          style={{ fontVariant: ["tabular-nums"] }}
        >
          {value}
        </Text>
        {unit ? <Text className="text-[13px] text-muted-foreground">{unit}</Text> : null}
      </View>
      {detail ? <Text className="mt-inline text-[12px] text-muted-foreground">{detail}</Text> : null}
    </View>
  );
}

export default function TodayScreen() {
  const { vehicles, history, stations, settings, result, sample, deliveries, runPlan } = useFleet();
  const padding = useTabScreenPadding();
  const { isDesktop, isWide } = useBreakpoint();
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const now = new Date();
  const minute = now.getHours() * 60 + now.getMinutes();

  const totalEvs = vehicles.length;
  const active = vehicles.filter((v) => v.status !== "Idle").length;
  const available = vehicles.filter((v) => v.status === "Idle").length;
  const enRoute = vehicles.filter((v) => v.status === "En-route").length;
  const chargingCount = vehicles.filter((v) => v.status === "Charging").length;

  const avgSoc = totalEvs
    ? Math.round(vehicles.reduce((s, v) => s + v.soc, 0) / totalEvs)
    : 0;
  const avgSoh = totalEvs
    ? Math.round(vehicles.reduce((s, v) => s + v.soh, 0) / totalEvs)
    : 0;

  const kwh7d = history.reduce((s, d) => s + d.kwh, 0);
  const km7d = history.reduce((s, d) => s + d.km, 0);
  const saved = history.reduce((s, d) => s + d.savedInr, 0) + (result?.summary.savedInr ?? 0);
  const delivered = history.reduce((s, d) => s + d.delivered, 0);
  const onTime = history.reduce((s, d) => s + d.onTime, 0);
  const peak = history.reduce((s, d) => s + d.peakKwh, 0);
  const offPeak = history.reduce((s, d) => s + d.offPeakKwh, 0);
  const offShare = peak + offPeak > 0 ? Math.round((offPeak / (peak + offPeak)) * 100) : 0;
  const maxKwh = Math.max(1, ...history.map((d) => d.kwh));
  const maxKm = Math.max(1, ...history.map((d) => d.km));

  const stored = vehicles.reduce((s, v) => s + (usableKwh(v) * v.soc) / 100, 0);
  const capacity = vehicles.reduce((s, v) => s + usableKwh(v), 0);
  const utilizationPct = totalEvs
    ? Math.round(
        ((result ? result.assignments.length : active) / totalEvs) * 100,
      )
    : 0;

  // Estimated operational cost: from optimizer when run, else estimated from pending deliveries & normal tariff.
  const placeById = (id: string) => places.find((p) => p.id === id) ?? depot;
  const estOrderKm = deliveries.reduce(
    (sum, d) => sum + distanceKm(placeById(d.pickupId), placeById(d.dropId)),
    0,
  );
  const avgTariff =
    stations.reduce((sum, s) => sum + tariffAt(s.baseTariff, minute), 0) /
    Math.max(1, stations.length);
  const estOpCost = result
    ? result.summary.optimizedCost
    : Math.round(estOrderKm * 0.13 * avgTariff);

  const completedLive = deliveries.filter((d) => d.status === "Delivered").length;
  const completionRate =
    deliveries.length > 0 && completedLive > 0
      ? Math.round((completedLive / deliveries.length) * 100)
      : delivered
        ? Math.round((onTime / delivered) * 100)
        : 0;

  const health = [
    { label: "Healthy, 90% and up", count: vehicles.filter((v) => v.soh >= 90).length },
    { label: "Watch, 80 to 89%", count: vehicles.filter((v) => v.soh >= 80 && v.soh < 90).length },
    { label: "Service soon, under 80%", count: vehicles.filter((v) => v.soh < 80).length },
  ];

  const priorityStats = [
    { label: "High priority", count: deliveries.filter((d) => d.priority === "High").length },
    { label: "Normal priority", count: deliveries.filter((d) => d.priority === "Normal").length },
    { label: "Low priority", count: deliveries.filter((d) => d.priority === "Low").length },
  ];

  const activeDay = selectedDay !== null ? history.find((d) => d.daysAgo === selectedDay) : null;

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerStyle={padding}
      contentInsetAdjustmentBehavior="automatic"
    >
      <ScreenTitle
        title={isWide ? "Executive Dashboard" : "Today"}
        detail={`${WEEKDAYS[now.getDay()]} ${now.getDate()} ${MONTHS[now.getMonth()]}, Wadi hub, Nagpur`}
        action={
          !isWide ? (
            <IconButton icon="gearshape" label="Settings" onPress={() => router.push("/settings")} />
          ) : (
            <View className="flex-row gap-stack">
              <Button variant="tinted" onPress={() => router.navigate("/reports")}>
                Export CSV
              </Button>
              <Button
                onPress={() => {
                  runPlan();
                  router.navigate("/plan");
                }}
                disabled={vehicles.length === 0 || deliveries.length === 0}
              >
                Run optimizer
              </Button>
            </View>
          )
        }
      />

      {vehicles.length === 0 ? (
        <View className="rounded-card bg-card p-inset">
          <Text className="text-[17px] font-semibold">No vehicles yet</Text>
          <Text className="mb-item mt-inline text-[15px] text-muted-foreground">
            Add your first EV to see its charge and plan its day.
          </Text>
          <Button onPress={() => router.push("/vehicle-form")}>Add a vehicle</Button>
        </View>
      ) : (
        <>
          {/* Executive KPI Grid */}
          <View className="flex-row flex-wrap gap-item">
            <KpiCard
              value={`${totalEvs}`}
              unit={`(${available} idle)`}
              label="Total EVs"
              detail={`${enRoute} en-route · ${chargingCount} charging`}
            />
            <KpiCard
              value={`${avgSoc}%`}
              label="Avg Fleet SoC"
              detail={`${round1(stored)} of ${round1(capacity)} kWh stored`}
              accent="primary"
            />
            <KpiCard
              value={`${avgSoh}%`}
              label="Avg Battery Health"
              detail={`${health[0].count} healthy · ${health[1].count + health[2].count} watch`}
            />
            <KpiCard
              value={`${round1(result ? result.summary.totalKwh : kwh7d)}`}
              unit="kWh"
              label={result ? "Planned Energy" : "Energy Used (7d)"}
              detail={`${round1(result ? result.summary.totalKm : km7d)} km total`}
            />
            <KpiCard
              value={`₹${inr(estOpCost)}`}
              label={result ? "Optimized Charge Cost" : "Est. Operational Cost"}
              detail={`₹${inr(saved)} saved`}
              accent="primary"
            />
            <KpiCard
              value={`${completionRate}%`}
              label="Delivery Completion"
              detail={`${deliveries.length} active orders · ${utilizationPct}% fleet util`}
            />
          </View>

          {/* Multi-column Desktop Analytics Grid */}
          <View className={cn("mt-group gap-item", isDesktop && "flex-row items-start")}>
            {/* Left Column: Fleet Charge & Vehicle Performance */}
            <View className={cn("gap-item", isDesktop ? "flex-1" : "w-full")}>
              <View className="rounded-card bg-card p-inset">
                <View className="mb-item flex-row items-baseline gap-stack">
                  <Text className="flex-1 text-[17px] font-semibold">Fleet charge board</Text>
                  <Text className="text-[12px] text-muted-foreground">
                    line marks {settings.minSoc}% floor
                  </Text>
                </View>
                <FlatList
                  horizontal
                  data={vehicles}
                  keyExtractor={(v) => v.id}
                  renderItem={({ item }) => <Battery vehicle={item} floor={settings.minSoc} />}
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: space.stack }}
                />
              </View>

              {/* Vehicle Performance & Capacity */}
              <View className="rounded-card bg-card p-inset">
                <View className="mb-item flex-row items-baseline gap-stack">
                  <Text className="flex-1 text-[17px] font-semibold">Vehicle performance</Text>
                  <Pressable onPress={() => router.navigate("/fleet")}>
                    <Text className="text-[13px] font-medium text-primary">Manage fleet →</Text>
                  </Pressable>
                </View>
                {vehicles.map((v, i) => {
                  const planned = result?.assignments.find((a) => a.vehicleId === v.id);
                  return (
                    <View key={v.id}>
                      {i > 0 ? <Separator /> : null}
                      <Pressable
                        onPress={() =>
                          router.push({ pathname: "/vehicle-form", params: { id: v.id } })
                        }
                        className="py-stack active:opacity-70"
                      >
                        <View className="flex-row items-baseline gap-stack">
                          <Text className="flex-1 text-[14px] font-semibold">{v.reg}</Text>
                          <Text className="text-[13px] text-muted-foreground">
                            {planned
                              ? `${planned.totalKm} km · ${planned.energyKwh} kWh`
                              : `${Math.round(rangeKm(v))} km est. range`}
                          </Text>
                        </View>
                        <View className="mt-inline flex-row items-center gap-stack">
                          <View className="flex-1">
                            <SocBar soc={v.soc} floor={settings.minSoc} height={7} />
                          </View>
                          <Text
                            className="w-[44px] text-right text-[12px] font-medium"
                            style={{ fontVariant: ["tabular-nums"] }}
                          >
                            {v.soc}%
                          </Text>
                        </View>
                      </Pressable>
                    </View>
                  );
                })}
              </View>
            </View>

            {/* Right Column: Energy Trends, Charging Efficiency, Battery & Delivery Performance */}
            <View className={cn("gap-item", isDesktop ? "flex-1" : "w-full")}>
              {history.length > 0 ? (
                <View className="rounded-card bg-card p-inset">
                  <View className="mb-item flex-row items-baseline gap-stack">
                    <Text className="flex-1 text-[17px] font-semibold">
                      Energy vs distance (7 days)
                    </Text>
                    <Text className="text-[12px] text-muted-foreground">
                      Simulated 7d log · tap bar
                    </Text>
                  </View>
                  <View className="h-[136px] flex-row items-end gap-stack">
                    {history.map((day) => {
                      const date = new Date(now.getTime() - day.daysAgo * 86400000);
                      const isSel = selectedDay === day.daysAgo;
                      return (
                        <Pressable
                          key={day.daysAgo}
                          onPress={() => setSelectedDay(isSel ? null : day.daysAgo)}
                          className="flex-1 items-center"
                          accessibilityLabel={`${WEEKDAYS[date.getDay()]}: ${day.kwh} kilowatt hours over ${day.km} kilometres`}
                        >
                          <View className="h-[104px] flex-row items-end gap-[3px]">
                            <View
                              className={cn(
                                "w-[14px] rounded-t-[4px]",
                                isSel ? "bg-foreground" : "bg-primary",
                              )}
                              style={{ height: Math.max(2, (day.kwh / maxKwh) * 104) }}
                            />
                            <View
                              className="w-[6px] rounded-t-[3px] bg-foreground/30"
                              style={{ height: Math.max(2, (day.km / maxKm) * 104) }}
                            />
                          </View>
                          <Text className="mt-inline text-[12px] text-muted-foreground">
                            {WEEKDAYS[date.getDay()]}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                  {activeDay ? (
                    <Text className="mt-stack text-[13px] text-muted-foreground">
                      {activeDay.kwh} kWh · {activeDay.km} km · {activeDay.onTime}/
                      {activeDay.delivered} on time · ₹{inr(activeDay.savedInr)} saved
                    </Text>
                  ) : null}

                  <View className="my-inset h-hairline bg-border" />
                  <Text className="mb-stack text-[15px] font-semibold">
                    Charging efficiency (off-peak vs peak)
                  </Text>
                  <View className="h-[14px] flex-row overflow-hidden rounded-full bg-secondary">
                    <View className="h-full bg-primary" style={{ width: `${offShare}%` }} />
                    <View className="h-full flex-1 bg-peak dark:bg-peak-dark" />
                  </View>
                  <View className="mt-stack flex-row">
                    <Text className="flex-1 text-[13px]">{offShare}% off-peak</Text>
                    <Text className="text-[13px] text-peak dark:text-peak-dark">
                      {100 - offShare}% peak hours
                    </Text>
                  </View>
                </View>
              ) : null}

              {/* Battery Utilization & Delivery Performance */}
              <View className="rounded-card bg-card p-inset">
                <View className="mb-item flex-row items-baseline gap-stack">
                  <Text className="flex-1 text-[17px] font-semibold">Battery utilization</Text>
                  <Pressable onPress={() => router.navigate("/analytics")}>
                    <Text className="text-[13px] font-medium text-primary">Analytics →</Text>
                  </Pressable>
                </View>
                <SocBar soc={capacity ? (stored / capacity) * 100 : 0} floor={settings.minSoc} />
                <View className="mt-stack">
                  {health.map((row) => (
                    <View key={row.label} className="min-h-[36px] flex-row items-center">
                      <Text className="flex-1 text-[14px]">{row.label}</Text>
                      <Text
                        className="text-[14px] font-semibold"
                        style={{ fontVariant: ["tabular-nums"] }}
                      >
                        {row.count}
                      </Text>
                    </View>
                  ))}
                </View>

                <View className="my-inset h-hairline bg-border" />
                <View className="mb-stack flex-row items-baseline gap-stack">
                  <Text className="flex-1 text-[15px] font-semibold">Delivery queue</Text>
                  <Pressable onPress={() => router.navigate("/orders")}>
                    <Text className="text-[13px] font-medium text-primary">Deliveries →</Text>
                  </Pressable>
                </View>
                <View className="flex-row gap-stack">
                  {priorityStats.map((p) => (
                    <View key={p.label} className="flex-1 rounded-control bg-secondary/70 p-stack">
                      <Text className="text-[18px] font-bold">{p.count}</Text>
                      <Text className="text-[12px] text-muted-foreground">{p.label}</Text>
                    </View>
                  ))}
                </View>
                {result ? (
                  <Text className="mt-stack text-[13px] text-muted-foreground">
                    Latest optimization ({clock(Math.floor((result.ranAt % 86400000) / 60000))}):{" "}
                    {result.assignments.length} EVs dispatched, peak load reduced{" "}
                    {result.summary.peakReductionPct}%.
                  </Text>
                ) : null}
              </View>
            </View>
          </View>
        </>
      )}

      {sample ? (
        <Text className="mt-group text-[13px] text-muted-foreground">
          Demo mode active: showing example fleet records and simulated 7-day history stored locally on this device. Clear or customize in Settings.
        </Text>
      ) : null}
    </ScrollView>
  );
}
