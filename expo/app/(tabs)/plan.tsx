import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";

import {
  ScreenTitle,
  SectionTitle,
  Separator,
  SocBar,
  useTabScreenPadding,
} from "@/components/fleet/parts";
import { Stepper } from "@/components/native";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { clock, inr, round1 } from "@/lib/fleet/format";
import { roadDuration } from "@/lib/fleet/polyline";
import { placeName, useFleet } from "@/lib/fleet/store";
import type { ChargeSession } from "@/lib/fleet/types";
import { success } from "@/lib/haptics";
import { useBreakpoint } from "@/lib/layout";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

// The overnight chart runs from 18:00 to 08:00 the next morning.
const AXIS_START = 18 * 60;
const AXIS_SPAN = 14 * 60;
const pct = (min: number) =>
  `${Math.max(0, Math.min(100, ((min - AXIS_START) / AXIS_SPAN) * 100))}%` as const;

function Compare({
  label,
  amount,
  share,
  strong,
}: {
  label: string;
  amount: number;
  share: number;
  strong?: boolean;
}) {
  return (
    <View className="mt-item">
      <View className="flex-row items-baseline gap-stack">
        <Text className="flex-1 text-[15px]">{label}</Text>
        <Text className="text-[17px] font-semibold" style={{ fontVariant: ["tabular-nums"] }}>
          ₹{inr(amount)}
        </Text>
      </View>
      <View className="mt-inline h-[12px] overflow-hidden rounded-full bg-secondary">
        <View
          className={
            strong ? "h-full rounded-full bg-primary" : "h-full rounded-full bg-foreground/35"
          }
          style={{ width: `${Math.max(3, share * 100)}%` }}
        />
      </View>
    </View>
  );
}

/** A row that opens to say why the plan chose it. */
function Reasoned({
  id,
  open,
  toggle,
  children,
  reason,
}: {
  id: string;
  open: boolean;
  toggle: (id: string) => void;
  children: React.ReactNode;
  reason: string;
}) {
  const colors = useThemeColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded: open }}
      accessibilityHint="Shows why this was chosen"
      onPress={() => toggle(id)}
      className="min-h-[52px] justify-center py-stack active:opacity-60"
    >
      <View className="flex-row items-center gap-stack">
        <View className="flex-1">{children}</View>
        <SymbolView
          {...symbolProps(open ? "chevron.up" : "chevron.down")}
          size={16}
          tintColor={colors.mutedForeground}
        />
      </View>
      {open ? <Text className="mt-inline text-[13px] text-muted-foreground">{reason}</Text> : null}
    </Pressable>
  );
}

export default function PlanScreen() {
  const { vehicles, deliveries, stations, settings, setSettings, result, runPlan } = useFleet();
  const padding = useTabScreenPadding();
  const { isDesktop, isWide } = useBreakpoint();
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [onlyIdle, setOnlyIdle] = useState(false);

  const toggle = (id: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const reg = (id: string) => vehicles.find((v) => v.id === id)?.reg ?? "Vehicle";
  const station = (id: string) => stations.find((s) => s.id === id)?.name ?? "Charger";
  const stationKw = (id: string) => stations.find((s) => s.id === id)?.powerKw ?? 0;
  const order = (id: string) => deliveries.find((d) => d.id === id);
  const canRun = vehicles.length > 0 && deliveries.length > 0;
  const run = () => {
    runPlan({ onlyIdle });
    success();
  };

  const overnight = result?.charging.filter((s) => s.kind === "Overnight") ?? [];
  const topUps = result?.charging.filter((s) => s.kind === "Top-up") ?? [];
  const max = result ? Math.max(1, result.summary.baselineCost, result.summary.optimizedCost) : 1;

  const session = (s: ChargeSession) => {
    const mins = s.durationMin ?? Math.max(1, s.endMin - s.startMin);
    const v = vehicles.find((item) => item.id === s.vehicleId);
    const effectiveKw = v ? Math.min(stationKw(s.stationId), v.maxChargeKw) : stationKw(s.stationId);
    return (
      <Reasoned
        key={`${s.kind}${s.vehicleId}${s.startMin}`}
        id={`${s.kind}${s.vehicleId}${s.startMin}`}
        open={open.has(`${s.kind}${s.vehicleId}${s.startMin}`)}
        toggle={toggle}
        reason={s.reason}
      >
        <View className="flex-row items-baseline gap-stack">
          <Text className="flex-1 text-[15px] font-semibold">{reg(s.vehicleId)}</Text>
          <Text className="text-[15px] font-semibold" style={{ fontVariant: ["tabular-nums"] }}>
            ₹{inr(s.cost)}
          </Text>
        </View>
        <Text className="text-[13px] text-muted-foreground">
          {clock(s.startMin)}–{clock(s.endMin)} ({roadDuration(mins * 60)}) ·{" "}
          {station(s.stationId)}, connector {s.connector} ({effectiveKw} kW)
        </Text>
        <Text className="text-[13px] text-muted-foreground">
          {Math.round(s.fromSoc)}% → {Math.round(s.toSoc)}% · {s.kwh} kWh required
        </Text>
      </Reasoned>
    );
  };

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerStyle={padding}
      contentInsetAdjustmentBehavior="automatic"
    >
      <ScreenTitle
        title="AI Fleet Optimizer & Charging"
        detail={`${deliveries.length} orders, ${vehicles.length} vehicles, shift starts ${clock(settings.shiftStart)}`}
      />

      {/* Interactive Optimizer Rules & Run Bar */}
      <View className="rounded-card bg-card p-inset">
        <View className={cn("gap-item", isWide && "flex-row items-center")}>
          <View className="flex-1 gap-stack">
            <View className={cn("gap-item", isWide && "flex-row")}>
              <View className="flex-1">
                <Stepper
                  label="Min SoC reserve"
                  value={settings.minSoc}
                  min={10}
                  max={30}
                  step={5}
                  onChange={(minSoc) => setSettings({ minSoc })}
                  format={(n) => `${n}%`}
                />
              </View>
              <View className="flex-1">
                <Stepper
                  label="Target SoC"
                  value={settings.targetSoc}
                  min={70}
                  max={100}
                  step={5}
                  onChange={(targetSoc) => setSettings({ targetSoc })}
                  format={(n) => `${n}%`}
                />
              </View>
              <View className="flex-1">
                <Stepper
                  label="Shift start"
                  value={settings.shiftStart / 60}
                  min={5}
                  max={11}
                  onChange={(h) => setSettings({ shiftStart: h * 60 })}
                  format={(n) => clock(n * 60)}
                />
              </View>
            </View>
            <View className="flex-row flex-wrap items-center gap-item">
              <Pressable
                onPress={() => setOnlyIdle((v) => !v)}
                className={cn(
                  "min-h-[34px] justify-center rounded-full px-3.5",
                  onlyIdle ? "bg-foreground" : "bg-secondary",
                )}
              >
                <Text
                  className={cn(
                    "text-[12px] font-medium",
                    onlyIdle ? "text-background" : "text-foreground",
                  )}
                >
                  {onlyIdle ? "Idle vehicles only: ON" : "Idle vehicles only: OFF"}
                </Text>
              </Pressable>
              <Text className="text-[12px] text-muted-foreground">
                Formula: Distance × Base kWh/km × (1 + Payload Factor), buffer {settings.minSoc}%
              </Text>
            </View>
          </View>

          <View className={cn(isWide ? "w-[220px]" : "w-full")}>
            <Button onPress={run} disabled={!canRun} className="min-h-[50px]">
              {result ? "Re-run optimization" : "Run optimization"}
            </Button>
          </View>
        </View>
      </View>

      {!result ? (
        <View className="mt-item rounded-card bg-card p-inset">
          <Text className="text-[15px] text-muted-foreground">
            {canRun
              ? `Click "Run optimization" to allocate orders across your fleet, keep every battery above ${settings.minSoc}%, and schedule charging in the lowest-cost tariff slots.`
              : "Add at least one vehicle and one order to plan the day."}
          </Text>
        </View>
      ) : (
        <>
          {/* Cost & Peak Load Summary */}
          <View className={cn("mt-group gap-item", isWide && "flex-row")}>
            <View className="flex-1 rounded-card bg-card p-inset">
              <View className="flex-row items-baseline gap-stack">
                <Text
                  className="text-[34px] font-bold leading-[41px] tracking-tight text-primary"
                  style={{ fontVariant: ["tabular-nums"] }}
                >
                  ₹{inr(result.summary.savedInr)}
                </Text>
                <Text className="flex-1 text-[15px] text-muted-foreground">
                  saved, {result.summary.savedPct}% lower charging cost
                </Text>
              </View>
              <Compare
                label="Before: charge on return"
                amount={result.summary.baselineCost}
                share={result.summary.baselineCost / max}
              />
              <Compare
                label="After: smart tariff schedule"
                amount={result.summary.optimizedCost}
                share={result.summary.optimizedCost / max}
                strong
              />
            </View>

            <View className="flex-1 justify-between rounded-card bg-card p-inset">
              <Text className="text-[16px] font-semibold">Dispatch & Grid Summary</Text>
              <View className="my-item flex-row flex-wrap gap-item">
                <View className="min-w-[120px] flex-1">
                  <Text className="text-[22px] font-bold">{result.assignments.length}</Text>
                  <Text className="text-[12px] text-muted-foreground">Vehicles dispatched</Text>
                </View>
                <View className="min-w-[120px] flex-1">
                  <Text className="text-[22px] font-bold">{result.summary.totalKm} km</Text>
                  <Text className="text-[12px] text-muted-foreground">Total route distance</Text>
                </View>
                <View className="min-w-[120px] flex-1">
                  <Text className="text-[22px] font-bold">{result.summary.totalKwh} kWh</Text>
                  <Text className="text-[12px] text-muted-foreground">Scheduled charge</Text>
                </View>
                <View className="min-w-[120px] flex-1">
                  <Text className="text-[22px] font-bold text-primary">
                    {result.summary.peakReductionPct}%
                  </Text>
                  <Text className="text-[12px] text-muted-foreground">
                    Peak kW cut ({result.summary.baselinePeakKw} → {result.summary.optimizedPeakKw}{" "}
                    kW)
                  </Text>
                </View>
              </View>
              <Text className="text-[12px] text-muted-foreground">
                Off-peak window 22:00–06:00 (75% rate) prioritized across free connectors.
              </Text>
            </View>
          </View>

          {/* Split-Screen: Routes on Left, Smart Charging Schedule on Right */}
          <View className={cn("mt-group gap-item", isDesktop && "flex-row items-start")}>
            {/* Vehicle Route Assignments */}
            <View className={cn(isDesktop ? "flex-1" : "w-full")}>
              <SectionTitle detail={`${result.assignments.length} EVs · ${result.summary.totalKm} km`}>
                Vehicle allocations
              </SectionTitle>
              {result.assignments.map((a) => (
                <View key={a.vehicleId} className="mb-item rounded-card bg-card p-inset">
                  <View className="flex-row items-baseline gap-stack">
                    <Text className="flex-1 text-[17px] font-semibold">{reg(a.vehicleId)}</Text>
                    {a.score !== undefined ? (
                      <View className="rounded-full bg-primary/15 px-2.5 py-0.5">
                        <Text className="text-[12px] font-semibold text-primary">
                          Score {a.score}/100
                        </Text>
                      </View>
                    ) : null}
                    <Text className="text-[13px] text-muted-foreground">
                      {a.totalKm} km · {a.energyKwh} kWh
                    </Text>
                  </View>
                  <View className="mt-stack">
                    <SocBar soc={a.endSoc} floor={settings.minSoc} />
                  </View>
                  <Text className="mb-stack text-[13px] text-muted-foreground">
                    Departs {clock(a.departMin)} at {Math.round(a.startSoc)}%, returns{" "}
                    {clock(a.returnMin)} at {round1(a.endSoc)}% predicted SoC
                  </Text>
                  {a.stops.map((stop, i) => {
                    const d = order(stop.deliveryId);
                    return (
                      <View key={stop.deliveryId}>
                        <Separator />
                        <Reasoned
                          id={stop.deliveryId}
                          open={open.has(stop.deliveryId)}
                          toggle={toggle}
                          reason={stop.reason}
                        >
                          <View className="flex-row items-baseline gap-stack">
                            <Text className="w-[20px] text-[15px] font-semibold text-primary">
                              {i + 1}
                            </Text>
                            <Text className="flex-1 text-[15px] font-medium">
                              {d?.customer ?? "Order"}
                            </Text>
                            {stop.score !== undefined ? (
                              <Text className="text-[12px] text-muted-foreground">
                                {stop.score} pts
                              </Text>
                            ) : null}
                            <Text className="text-[15px]" style={{ fontVariant: ["tabular-nums"] }}>
                              {clock(stop.arriveMin)}
                            </Text>
                          </View>
                          <Text className="ml-[28px] text-[13px] text-muted-foreground">
                            {d ? placeName(d.dropId) : ""}, {d?.cargoKg ?? 0} kg, {stop.km} km,{" "}
                            {stop.energyKwh} kWh
                          </Text>
                        </Reasoned>
                      </View>
                    );
                  })}
                </View>
              ))}

              {result.unassigned.length > 0 ? (
                <View className="rounded-card bg-card p-inset">
                  <SectionTitle>Unassigned deliveries</SectionTitle>
                  {result.unassigned.map((u, i) => (
                    <View key={u.deliveryId}>
                      {i > 0 ? <Separator /> : null}
                      <View className="min-h-[52px] justify-center py-stack">
                        <Text className="text-[15px] font-medium">
                          {order(u.deliveryId)?.customer ?? "Order"}
                        </Text>
                        <Text className="text-[13px] text-peak dark:text-peak-dark">
                          {u.reason}
                        </Text>
                      </View>
                    </View>
                  ))}
                </View>
              ) : null}
            </View>

            {/* Smart Charging Schedule & Timeline */}
            <View className={cn(isDesktop ? "flex-1" : "w-full")}>
              {overnight.length > 0 ? (
                <View className="rounded-card bg-card p-inset">
                  <SectionTitle detail="shaded: off-peak 22:00–06:00">
                    Smart charging timeline
                  </SectionTitle>
                  <View accessibilityLabel="Timeline of overnight charging from 18:00 to 08:00">
                    {overnight.map((s) => (
                      <View key={s.vehicleId} className="h-[30px] flex-row items-center gap-stack">
                        <Text className="w-[46px] text-[13px] font-medium">
                          {reg(s.vehicleId).slice(-4)}
                        </Text>
                        <View className="h-[18px] flex-1 overflow-hidden rounded-[5px] bg-secondary">
                          <View
                            className="absolute bottom-0 top-0 bg-primary/15"
                            style={{ left: pct(22 * 60), width: `${(8 / 14) * 100}%` }}
                          />
                          <View
                            className="absolute bottom-0 top-0 rounded-[5px] bg-primary"
                            style={{
                              left: pct(s.startMin),
                              width: `${Math.max(1.5, ((Math.min(s.endMin, AXIS_START + AXIS_SPAN) - s.startMin) / AXIS_SPAN) * 100)}%`,
                            }}
                          />
                        </View>
                      </View>
                    ))}
                    <View className="ml-[54px] flex-row justify-between">
                      {["18:00", "22:00", "02:00", "06:00"].map((t, i) => (
                        <Text
                          key={t}
                          className="text-[12px] text-muted-foreground"
                          style={{ width: i === 3 ? undefined : `${(4 / 14) * 100}%` }}
                        >
                          {t}
                        </Text>
                      ))}
                    </View>
                  </View>
                  <View className="mt-item">
                    {overnight.map((s, i) => (
                      <View key={s.vehicleId}>
                        {i > 0 ? <Separator /> : null}
                        {session(s)}
                      </View>
                    ))}
                  </View>
                </View>
              ) : null}

              {topUps.length > 0 ? (
                <View className="mt-item rounded-card bg-card p-inset">
                  <SectionTitle>Top-ups before departure</SectionTitle>
                  {topUps.map((s, i) => (
                    <View key={s.vehicleId}>
                      {i > 0 ? <Separator /> : null}
                      {session(s)}
                    </View>
                  ))}
                </View>
              ) : null}
            </View>
          </View>
        </>
      )}
    </ScrollView>
  );
}
