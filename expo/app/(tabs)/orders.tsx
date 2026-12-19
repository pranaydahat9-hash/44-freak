import { router } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";

import { IconButton, ScreenTitle, Separator, useTabScreenPadding } from "@/components/fleet/parts";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { clock, round1 } from "@/lib/fleet/format";
import { distanceKm } from "@/lib/fleet/optimizer";
import { places } from "@/lib/fleet/seed";
import { depot, placeName, useFleet } from "@/lib/fleet/store";
import type { Delivery, DeliveryStatus, Priority } from "@/lib/fleet/types";
import { useBreakpoint } from "@/lib/layout";
import { cn } from "@/lib/utils";

const PRIORITIES: ("All" | Priority)[] = ["All", "High", "Normal", "Low"];
const STATUSES: ("All" | DeliveryStatus)[] = ["All", "Pending", "Assigned", "In Transit", "Delivered"];

export default function OrdersScreen() {
  const {
    deliveries,
    vehicles,
    result,
    updateDeliveryStatus,
    assignDeliveryVehicle,
    removeDelivery,
    saveDelivery,
  } = useFleet();
  const padding = useTabScreenPadding();
  const { isDesktop, isWide } = useBreakpoint();
  const toast = useToast();

  const [query, setQuery] = useState("");
  const [priorityFilter, setPriorityFilter] = useState<"All" | Priority>("All");
  const [statusFilter, setStatusFilter] = useState<"All" | DeliveryStatus>("All");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const placeOf = (id: string) => places.find((p) => p.id === id) ?? depot;

  const assignedMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const a of result?.assignments ?? []) {
      for (const s of a.stops) map.set(s.deliveryId, a.vehicleId);
    }
    return map;
  }, [result]);

  const effectiveStatus = (d: Delivery): DeliveryStatus =>
    d.status ?? (assignedMap.has(d.id) || d.assignedVehicleId ? "Assigned" : "Pending");

  const effectiveVehicleId = (d: Delivery): string | undefined =>
    d.assignedVehicleId ?? assignedMap.get(d.id);

  const vehicleReg = (vid: string | undefined) =>
    vid ? (vehicles.find((v) => v.id === vid)?.reg ?? vid) : "Unassigned";

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...deliveries]
      .sort((a, b) => a.windowStart - b.windowStart)
      .filter((d) => {
        if (priorityFilter !== "All" && d.priority !== priorityFilter) return false;
        if (statusFilter !== "All" && effectiveStatus(d) !== statusFilter) return false;
        if (!q) return true;
        return (
          d.id.toLowerCase().includes(q) ||
          d.customer.toLowerCase().includes(q) ||
          placeName(d.pickupId).toLowerCase().includes(q) ||
          placeName(d.dropId).toLowerCase().includes(q)
        );
      });
  }, [deliveries, query, priorityFilter, statusFilter, assignedMap]);

  const totalKg = filtered.reduce((s, d) => s + d.cargoKg, 0);
  const selected = filtered.find((d) => d.id === selectedId) ?? deliveries.find((d) => d.id === selectedId) ?? null;

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerStyle={padding}
      contentInsetAdjustmentBehavior="automatic"
    >
      <ScreenTitle
        title="Deliveries"
        detail={`${filtered.length} of ${deliveries.length} orders, ${totalKg} kg total cargo`}
        action={
          isWide ? (
            <Button onPress={() => router.push("/order-form")}>Create delivery</Button>
          ) : (
            <IconButton icon="plus" label="Add order" onPress={() => router.push("/order-form")} />
          )
        }
      />

      {/* Search & Filter Bar */}
      <View className="mb-item gap-item rounded-card bg-card p-inset">
        <View className={cn("gap-item", isWide && "flex-row items-center")}>
          <View className={cn(isWide ? "flex-1" : "w-full")}>
            <Input
              value={query}
              onChangeText={setQuery}
              placeholder="Search by ID, customer, pickup, or destination..."
              accessibilityLabel="Search deliveries"
            />
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View className="flex-row gap-stack">
              {PRIORITIES.map((p) => (
                <Pressable
                  key={p}
                  onPress={() => setPriorityFilter(p)}
                  className={cn(
                    "min-h-[38px] justify-center rounded-full px-3.5",
                    priorityFilter === p ? "bg-foreground" : "bg-secondary",
                  )}
                >
                  <Text
                    className={cn(
                      "text-[13px] font-medium",
                      priorityFilter === p ? "text-background" : "text-foreground",
                    )}
                  >
                    {p}
                  </Text>
                </Pressable>
              ))}
            </View>
          </ScrollView>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View className="flex-row gap-stack">
              {STATUSES.map((s) => (
                <Pressable
                  key={s}
                  onPress={() => setStatusFilter(s)}
                  className={cn(
                    "min-h-[38px] justify-center rounded-full px-3.5",
                    statusFilter === s ? "bg-primary" : "bg-secondary",
                  )}
                >
                  <Text
                    className={cn(
                      "text-[13px] font-medium",
                      statusFilter === s ? "text-primary-foreground" : "text-foreground",
                    )}
                  >
                    {s}
                  </Text>
                </Pressable>
              ))}
            </View>
          </ScrollView>
        </View>
      </View>

      {deliveries.length === 0 ? (
        <View className="rounded-card bg-card p-inset">
          <Text className="mb-item text-[15px] text-muted-foreground">
            Delivery orders and their time windows will be listed here.
          </Text>
          <Button onPress={() => router.push("/order-form")}>Add an order</Button>
        </View>
      ) : (
        <View className={cn("gap-item", isDesktop && "flex-row items-start")}>
          <View className={cn(isDesktop ? "flex-[2]" : "w-full")}>
            {isWide ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={true}>
                <View className="min-w-[820px] flex-1 overflow-hidden rounded-card bg-card">
                  <View className="flex-row items-center border-b border-border bg-secondary/50 px-inset py-item">
                    <Text className="w-[54px] text-[12px] font-semibold text-muted-foreground">
                      ID
                    </Text>
                    <Text className="w-[165px] text-[12px] font-semibold text-muted-foreground">
                      CUSTOMER
                    </Text>
                    <Text className="w-[175px] text-[12px] font-semibold text-muted-foreground">
                      ROUTE (PICKUP → DROP)
                    </Text>
                    <Text className="w-[74px] text-right text-[12px] font-semibold text-muted-foreground">
                      CARGO
                    </Text>
                    <Text className="w-[72px] text-right text-[12px] font-semibold text-muted-foreground">
                      DIST
                    </Text>
                    <Text className="w-[116px] text-right text-[12px] font-semibold text-muted-foreground">
                      WINDOW
                    </Text>
                    <Text className="w-[80px] text-center text-[12px] font-semibold text-muted-foreground">
                      PRIORITY
                    </Text>
                    <Text className="w-[120px] text-right text-[12px] font-semibold text-muted-foreground">
                      VEHICLE
                    </Text>
                    <Text className="w-[96px] text-right text-[12px] font-semibold text-muted-foreground">
                      STATUS
                    </Text>
                  </View>

                  {filtered.length === 0 ? (
                    <View className="p-inset">
                      <Text className="text-[14px] text-muted-foreground">
                        No deliveries match your search or filters.
                      </Text>
                    </View>
                  ) : (
                    filtered.map((order, idx) => {
                      const st = effectiveStatus(order);
                      const vid = effectiveVehicleId(order);
                      const dist = round1(distanceKm(placeOf(order.pickupId), placeOf(order.dropId)));
                      const activeRow = selected?.id === order.id;
                      return (
                        <View key={order.id}>
                          {idx > 0 ? <Separator /> : null}
                          <Pressable
                            onPress={() => setSelectedId(activeRow ? null : order.id)}
                            className={cn(
                              "flex-row items-center px-inset py-item hover:bg-secondary/40",
                              activeRow && "bg-primary/10",
                            )}
                          >
                            <Text className="w-[54px] text-[13px] text-muted-foreground">
                              {order.id}
                            </Text>
                            <Text className="w-[165px] pr-2 text-[14px] font-semibold" numberOfLines={1}>
                              {order.customer}
                            </Text>
                            <Text className="w-[175px] pr-2 text-[13px] text-muted-foreground" numberOfLines={1}>
                              {placeName(order.pickupId)} → {placeName(order.dropId)}
                            </Text>
                            <Text className="w-[74px] text-right text-[13px]">{order.cargoKg} kg</Text>
                            <Text className="w-[72px] text-right text-[13px]">{dist} km</Text>
                            <Text
                              className="w-[116px] text-right text-[13px]"
                              style={{ fontVariant: ["tabular-nums"] }}
                            >
                              {clock(order.windowStart)}–{clock(order.windowEnd)}
                            </Text>
                            <View className="w-[80px] items-center">
                              <Text
                                className={cn(
                                  "text-[12px] font-semibold",
                                  order.priority === "High"
                                    ? "text-peak dark:text-peak-dark"
                                    : order.priority === "Normal"
                                      ? "text-primary"
                                      : "text-muted-foreground",
                                )}
                              >
                                {order.priority}
                              </Text>
                            </View>
                            <Text className="w-[120px] text-right text-[12px] font-medium" numberOfLines={1}>
                              {vehicleReg(vid)}
                            </Text>
                            <View className="w-[96px] items-end">
                              <View
                                className={cn(
                                  "rounded-full px-2.5 py-1",
                                  st === "Delivered"
                                    ? "bg-primary/15"
                                    : st === "In Transit"
                                      ? "bg-peak/15 dark:bg-peak-dark/15"
                                      : "bg-secondary",
                                )}
                              >
                                <Text
                                  className={cn(
                                    "text-[11px] font-semibold",
                                    st === "Delivered"
                                      ? "text-primary"
                                      : st === "In Transit"
                                        ? "text-peak dark:text-peak-dark"
                                        : "text-foreground",
                                  )}
                                >
                                  {st}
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
              <View className="rounded-card bg-card px-inset">
                {filtered.map((order, idx) => (
                  <View key={order.id}>
                    {idx > 0 ? <Separator /> : null}
                    <Pressable
                      accessibilityRole="button"
                      onPress={() =>
                        router.push({ pathname: "/order-form", params: { id: order.id } })
                      }
                      className="min-h-[64px] justify-center py-item active:opacity-60"
                    >
                      <View className="flex-row items-baseline gap-stack">
                        <Text className="flex-1 text-[17px] font-semibold">{order.customer}</Text>
                        <Text className="text-[15px]" style={{ fontVariant: ["tabular-nums"] }}>
                          {clock(order.windowStart)} to {clock(order.windowEnd)}
                        </Text>
                      </View>
                      <View className="flex-row items-baseline gap-stack">
                        <Text className="flex-1 text-[13px] text-muted-foreground">
                          {placeName(order.pickupId)} to {placeName(order.dropId)}, {order.cargoKg}{" "}
                          kg · {effectiveStatus(order)}
                        </Text>
                        <Text
                          className={
                            order.priority === "High"
                              ? "text-[13px] font-semibold text-primary"
                              : "text-[13px] text-muted-foreground"
                          }
                        >
                          {order.priority}
                        </Text>
                      </View>
                    </Pressable>
                  </View>
                ))}
              </View>
            )}
          </View>

          {/* Desktop/Tablet Detail & Assignment Drawer */}
          {isWide && selected ? (
            <View className={cn("rounded-card bg-card p-inset", isDesktop ? "flex-1" : "w-full")}>
              <View className="flex-row items-start gap-stack">
                <View className="flex-1">
                  <Text className="text-[12px] text-muted-foreground">
                    Order {selected.id} · {selected.priority} priority
                  </Text>
                  <Text className="text-[19px] font-bold">{selected.customer}</Text>
                </View>
                <Pressable onPress={() => setSelectedId(null)} className="px-2 py-1">
                  <Text className="text-[13px] text-muted-foreground">Close</Text>
                </Pressable>
              </View>

              <Text className="mt-stack text-[13px] text-muted-foreground">
                {placeName(selected.pickupId)} → {placeName(selected.dropId)} (
                {round1(distanceKm(placeOf(selected.pickupId), placeOf(selected.dropId)))} km) ·{" "}
                {selected.cargoKg} kg · Due {clock(selected.windowStart)}–{clock(selected.windowEnd)}
              </Text>

              <Text className="mb-inline mt-item text-[13px] font-semibold">Track status</Text>
              <View className="flex-row flex-wrap gap-stack">
                {(["Pending", "Assigned", "In Transit", "Delivered"] as const).map((st) => {
                  const active = effectiveStatus(selected) === st;
                  return (
                    <Pressable
                      key={st}
                      onPress={() => updateDeliveryStatus(selected.id, st)}
                      className={cn(
                        "min-h-[34px] justify-center rounded-control px-3",
                        active ? "bg-foreground" : "bg-secondary",
                      )}
                    >
                      <Text
                        className={cn(
                          "text-[12px] font-medium",
                          active ? "text-background" : "text-foreground",
                        )}
                      >
                        {st}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text className="mb-inline mt-item text-[13px] font-semibold">Assign vehicle</Text>
              <View className="gap-inline">
                <Pressable
                  onPress={() => assignDeliveryVehicle(selected.id, undefined)}
                  className={cn(
                    "min-h-[36px] justify-center rounded-control px-3",
                    !effectiveVehicleId(selected) ? "bg-primary/15" : "bg-secondary/60",
                  )}
                >
                  <Text className="text-[13px]">Auto / Unassigned</Text>
                </Pressable>
                {vehicles.map((v) => {
                  const tooHeavy = selected.cargoKg > v.payloadKg;
                  const picked = effectiveVehicleId(selected) === v.id;
                  return (
                    <Pressable
                      key={v.id}
                      disabled={tooHeavy}
                      onPress={() => assignDeliveryVehicle(selected.id, v.id)}
                      className={cn(
                        "min-h-[38px] flex-row items-center justify-between rounded-control px-3",
                        picked ? "bg-primary/15" : "bg-secondary/60",
                        tooHeavy && "opacity-40",
                      )}
                    >
                      <Text className="text-[13px] font-medium">{v.reg}</Text>
                      <Text className="text-[12px] text-muted-foreground">
                        {v.soc}% · {v.payloadKg} kg max
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <View className="mt-item flex-row gap-stack">
                <View className="flex-1">
                  <Button
                    variant="tinted"
                    onPress={() =>
                      router.push({ pathname: "/order-form", params: { id: selected.id } })
                    }
                  >
                    Edit order
                  </Button>
                </View>
                <View className="flex-1">
                  <Button
                    variant="ghost"
                    onPress={() => {
                      const backup = selected;
                      removeDelivery(backup.id);
                      setSelectedId(null);
                      toast.show({
                        message: `${backup.customer} removed`,
                        action: { label: "Undo", onPress: () => saveDelivery(backup) },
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
