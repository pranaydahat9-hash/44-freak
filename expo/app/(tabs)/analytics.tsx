import { router } from "expo-router";
import { ScrollView, View } from "react-native";

import { ScreenTitle, Separator, SocBar, useTabScreenPadding } from "@/components/fleet/parts";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { round1 } from "@/lib/fleet/format";
import { rangeKm, usableKwh } from "@/lib/fleet/optimizer";
import { useFleet } from "@/lib/fleet/store";
import { useBreakpoint } from "@/lib/layout";
import { cn } from "@/lib/utils";

export default function BatteryAnalyticsScreen() {
  const { vehicles, history, settings, sample } = useFleet();
  const padding = useTabScreenPadding();
  const { isDesktop, isWide } = useBreakpoint();

  const totalNominal = vehicles.reduce((s, v) => s + v.batteryKwh, 0);
  const totalUsable = vehicles.reduce((s, v) => s + usableKwh(v), 0);
  const totalStored = vehicles.reduce((s, v) => s + (usableKwh(v) * v.soc) / 100, 0);
  const avgSoc = vehicles.length
    ? Math.round(vehicles.reduce((s, v) => s + v.soc, 0) / vehicles.length)
    : 0;
  const avgSoh = vehicles.length
    ? Math.round(vehicles.reduce((s, v) => s + v.soh, 0) / vehicles.length)
    : 0;
  const totalRange = vehicles.reduce((s, v) => s + rangeKm(v), 0);
  const avgUsage = vehicles.length
    ? round1(vehicles.reduce((s, v) => s + v.baseKwhPerKm, 0) / vehicles.length)
    : 0;
  const wearLossKwh = round1(totalNominal - totalUsable);
  const total7dKwh = round1(history.reduce((s, d) => s + d.kwh, 0));
  const total7dKm = round1(history.reduce((s, d) => s + d.km, 0));

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerStyle={padding}
      contentInsetAdjustmentBehavior="automatic"
    >
      <ScreenTitle
        title="Battery Analytics"
        detail="State of charge, health wear, usable capacity, and estimated range"
        action={
          <Button variant="tinted" onPress={() => router.navigate("/reports")}>
            Export reports
          </Button>
        }
      />

      {/* Data Origin Legend */}
      <View className="mb-item flex-row flex-wrap items-center gap-stack rounded-card bg-card p-inset">
        <View className="rounded-full bg-primary/15 px-3 py-1">
          <Text className="text-[12px] font-semibold text-primary">
            {sample ? "LOCAL DEMO RECORDS" : "CONFIGURED RECORDS"}
          </Text>
        </View>
        <Text className="text-[13px] text-muted-foreground">
          SoC, SoH, and nominal kWh come from vehicle records. Usable capacity, range, and 7-day
          trends are computed/simulated estimates.
        </Text>
      </View>

      {/* Summary KPIs */}
      <View className="flex-row flex-wrap gap-item">
        <View className="min-w-[160px] flex-1 rounded-card bg-card p-inset">
          <Text className="text-[12px] text-muted-foreground">AVG FLEET SOC</Text>
          <Text className="mt-inline text-[26px] font-bold text-primary">{avgSoc}%</Text>
          <Text className="text-[12px] text-muted-foreground">
            {round1(totalStored)} kWh stored now
          </Text>
        </View>
        <View className="min-w-[160px] flex-1 rounded-card bg-card p-inset">
          <Text className="text-[12px] text-muted-foreground">AVG BATTERY SOH</Text>
          <Text className="mt-inline text-[26px] font-bold">{avgSoh}%</Text>
          <Text className="text-[12px] text-muted-foreground">
            {wearLossKwh} kWh capacity wear loss
          </Text>
        </View>
        <View className="min-w-[160px] flex-1 rounded-card bg-card p-inset">
          <Text className="text-[12px] text-muted-foreground">USABLE CAPACITY</Text>
          <Text className="mt-inline text-[26px] font-bold">{round1(totalUsable)} kWh</Text>
          <Text className="text-[12px] text-muted-foreground">
            of {round1(totalNominal)} kWh nominal
          </Text>
        </View>
        <View className="min-w-[160px] flex-1 rounded-card bg-card p-inset">
          <Text className="text-[12px] text-muted-foreground">COMBINED EST. RANGE</Text>
          <Text className="mt-inline text-[26px] font-bold">{Math.round(totalRange)} km</Text>
          <Text className="text-[12px] text-muted-foreground">
            Avg {avgUsage} kWh/km baseline
          </Text>
        </View>
      </View>

      {/* Per-Vehicle Battery Health & Utilization */}
      <View className={cn("mt-group gap-item", isDesktop && "flex-row items-start")}>
        <View className={cn("rounded-card bg-card p-inset", isDesktop ? "flex-[1.5]" : "w-full")}>
          <View className="mb-item flex-row items-baseline justify-between">
            <Text className="text-[17px] font-semibold">Per-vehicle battery breakdown</Text>
            <Text className="text-[12px] text-muted-foreground">
              Safety floor: {settings.minSoc}%
            </Text>
          </View>
          {vehicles.length === 0 ? (
            <Text className="text-[14px] text-muted-foreground">No vehicles configured.</Text>
          ) : (
            vehicles.map((v, idx) => {
              const usable = round1(usableKwh(v));
              const stored = round1((usable * v.soc) / 100);
              const range = Math.round(rangeKm(v));
              return (
                <View key={v.id}>
                  {idx > 0 ? <Separator /> : null}
                  <View className="py-item">
                    <View className="flex-row items-baseline gap-stack">
                      <Text className="flex-1 text-[15px] font-semibold">
                        {v.reg} ({v.model})
                      </Text>
                      <Text className="text-[13px] font-semibold text-primary">
                        {range} km est.
                      </Text>
                    </View>
                    <View className={cn("mt-stack gap-item", isWide && "flex-row")}>
                      <View className="flex-1">
                        <View className="flex-row justify-between">
                          <Text className="text-[12px] text-muted-foreground">
                            Charge (SoC): {v.soc}% ({stored} kWh)
                          </Text>
                          <Text className="text-[12px] text-muted-foreground">
                            {v.baseKwhPerKm} kWh/km
                          </Text>
                        </View>
                        <SocBar soc={v.soc} floor={settings.minSoc} height={7} />
                      </View>
                      <View className="flex-1">
                        <View className="flex-row justify-between">
                          <Text className="text-[12px] text-muted-foreground">
                            Health (SoH): {v.soh}%
                          </Text>
                          <Text className="text-[12px] text-muted-foreground">
                            {usable}/{v.batteryKwh} kWh usable
                          </Text>
                        </View>
                        <View className="mt-[4px] h-[7px] overflow-hidden rounded-full bg-secondary">
                          <View
                            className={cn(
                              "h-full rounded-full",
                              v.soh >= 90
                                ? "bg-primary"
                                : v.soh >= 80
                                  ? "bg-peak dark:bg-peak-dark"
                                  : "bg-destructive",
                            )}
                            style={{ width: `${v.soh}%` }}
                          />
                        </View>
                      </View>
                    </View>
                  </View>
                </View>
              );
            })
          )}
        </View>

        {/* Simulated 7-day Consumption & Utilization */}
        <View className={cn("rounded-card bg-card p-inset", isDesktop ? "flex-1" : "w-full")}>
          <View className="mb-stack flex-row items-baseline justify-between">
            <Text className="text-[17px] font-semibold">Energy & health trends</Text>
            <Text className="text-[11px] font-semibold text-peak dark:text-peak-dark">
              SIMULATED 7D
            </Text>
          </View>
          {history.length === 0 ? (
            <Text className="text-[14px] text-muted-foreground">
              Simulated 7-day history is hidden when demo data is cleared.
            </Text>
          ) : (
            <>
              <Text className="mb-item text-[13px] text-muted-foreground">
                7-day simulated energy: {total7dKwh} kWh over {total7dKm} km (
                {total7dKm > 0 ? round1(total7dKwh / total7dKm) : 0} kWh/km fleet average).
              </Text>
              {history.map((day, idx) => {
                const eff = day.km > 0 ? round1(day.kwh / day.km) : 0;
                const offPct =
                  day.peakKwh + day.offPeakKwh > 0
                    ? Math.round((day.offPeakKwh / (day.peakKwh + day.offPeakKwh)) * 100)
                    : 0;
                return (
                  <View key={day.daysAgo}>
                    {idx > 0 ? <Separator /> : null}
                    <View className="flex-row items-center justify-between py-stack">
                      <Text className="text-[13px] font-medium">
                        {day.daysAgo === 1 ? "Yesterday" : `${day.daysAgo} days ago`}
                      </Text>
                      <Text className="text-[13px] text-muted-foreground">
                        {day.kwh} kWh · {day.km} km ({eff} kWh/km) · {offPct}% off-peak
                      </Text>
                    </View>
                  </View>
                );
              })}
            </>
          )}
        </View>
      </View>
    </ScrollView>
  );
}
