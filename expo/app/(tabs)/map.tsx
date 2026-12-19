import * as Linking from "expo-linking";
import { router } from "expo-router";
import { useMemo, useState } from "react";
import { Platform, Pressable, ScrollView, useWindowDimensions, View } from "react-native";
import Svg, { Circle, Line, Polyline, Rect, Text as SvgText } from "react-native-svg";

import {
  GoogleMapView,
  googleMapSupported,
  type MapPin,
  type MapRoute,
} from "@/components/fleet/GoogleMapView";
import {
  ScreenTitle,
  SectionTitle,
  Separator,
  SocBar,
  useTabScreenPadding,
} from "@/components/fleet/parts";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { round1 } from "@/lib/fleet/format";
import { googleMapsNavUrl } from "@/lib/fleet/navigation";
import { rangeKm, slabAt, tariffAt } from "@/lib/fleet/optimizer";
import { decodePolyline, roadDistance, roadDuration } from "@/lib/fleet/polyline";
import { useRoadRoute } from "@/lib/fleet/roads";
import { places } from "@/lib/fleet/seed";
import { depot, useFleet } from "@/lib/fleet/store";
import { success } from "@/lib/haptics";
import { READABLE_WIDTH, useBreakpoint } from "@/lib/layout";
import { useSession } from "@/lib/supabase-auth";
import { radius, routeHues, space, useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

const PAD = 28;

export default function MapScreen() {
  const { vehicles, deliveries, stations, settings, result, runPlan } = useFleet();
  const colors = useThemeColors();
  const padding = useTabScreenPadding();
  const window = useWindowDimensions();
  const { isDesktop, isWide } = useBreakpoint();

  const mapHeight = Platform.OS === "web" ? (isDesktop ? 560 : 400) : 320;
  const svgWidth = isDesktop
    ? Math.max(360, Math.min(window.width * 0.56, 820))
    : Math.min(window.width, READABLE_WIDTH) - space.margin * 2;

  const [selected, setSelected] = useState<string | null>(null);
  const [selectedPin, setSelectedPin] = useState<MapPin | null>(null);
  const [showVehicles, setShowVehicles] = useState(true);
  const [showDrops, setShowDrops] = useState(true);
  const [showChargers, setShowChargers] = useState(true);
  const [showRoutes, setShowRoutes] = useState(true);

  const pickupIds = useMemo(
    () => new Set(deliveries.map((d) => d.pickupId).filter((id) => id !== depot.id)),
    [deliveries],
  );
  const stops = places.filter(
    (p) => p.id === depot.id || deliveries.some((d) => d.dropId === p.id || d.pickupId === p.id),
  );
  const points = [...stops, ...stations];
  const lats = points.map((p) => p.lat);
  const lngs = points.map((p) => p.lng);
  const [minLat, maxLat, minLng, maxLng] = [
    Math.min(...lats),
    Math.max(...lats),
    Math.min(...lngs),
    Math.max(...lngs),
  ];
  const x = (lng: number) =>
    PAD + ((lng - minLng) / Math.max(0.0001, maxLng - minLng)) * (svgWidth - PAD * 2);
  const y = (lat: number) =>
    mapHeight -
    PAD -
    ((lat - minLat) / Math.max(0.0001, maxLat - minLat)) * (mapHeight - PAD * 2 - 12);
  const at = (id: string) => places.find((p) => p.id === id) ?? depot;

  const routes = useMemo(
    () =>
      (result?.assignments ?? []).map((a, i) => {
        const path = [depot];
        for (const stop of a.stops) {
          const d = deliveries.find((o) => o.id === stop.deliveryId);
          if (!d) continue;
          if (d.pickupId !== path[path.length - 1].id) path.push(at(d.pickupId));
          path.push(at(d.dropId));
        }
        path.push(depot);
        return {
          id: a.vehicleId,
          reg: vehicles.find((v) => v.id === a.vehicleId)?.reg ?? "Vehicle",
          hue: routeHues[i % routeHues.length],
          km: a.totalKm,
          path,
          points: path.map((p) => `${x(p.lng)},${y(p.lat)}`).join(" "),
        };
      }),
    [result, deliveries, vehicles, svgWidth, mapHeight],
  );

  const active = routes.find((r) => r.id === selected);
  const nav = active ? googleMapsNavUrl(active.path) : null;
  const [navFailed, setNavFailed] = useState(false);
  const { session } = useSession();
  const road = useRoadRoute(active?.path ?? null, session !== null);
  const roadLine = useMemo(
    () => (road.status === "ready" ? decodePolyline(road.route.polyline) : null),
    [road],
  );
  const mapRoutes = useMemo<MapRoute[]>(
    () =>
      showRoutes
        ? routes.map((r) => ({
            id: r.id,
            hue: r.hue,
            line: r.id === selected && roadLine ? roadLine : r.path,
          }))
        : [],
    [showRoutes, routes, selected, roadLine],
  );

  const now = new Date();
  const minute = now.getHours() * 60 + now.getMinutes();
  const slab = slabAt(minute);

  const [streetMap, setStreetMap] = useState(googleMapSupported);

  // Compute simulated live EV positions so vehicle markers appear clearly without stacking identically.
  const vehiclePins = useMemo<MapPin[]>(() => {
    if (!showVehicles) return [];
    return vehicles.map((v, idx) => {
      const assigned = result?.assignments.find((a) => a.vehicleId === v.id);
      const chargeSession = result?.charging.find((c) => c.vehicleId === v.id);
      let baseLat = depot.lat;
      let baseLng = depot.lng;
      let locationNote = "At Wadi hub";

      if (v.status === "Charging") {
        const st =
          (chargeSession && stations.find((s) => s.id === chargeSession.stationId)) ||
          stations[idx % stations.length] ||
          depot;
        baseLat = st.lat;
        baseLng = st.lng;
        locationNote = `Charging at ${st.name}`;
      } else if (v.status === "En-route") {
        const firstStopId = assigned?.stops[0]?.deliveryId;
        const delivery =
          (firstStopId && deliveries.find((d) => d.id === firstStopId)) ||
          deliveries[idx % Math.max(1, deliveries.length)];
        if (delivery) {
          const drop = at(delivery.dropId);
          baseLat = (depot.lat + drop.lat) / 2;
          baseLng = (depot.lng + drop.lng) / 2;
          locationNote = `En-route to ${drop.name}`;
        }
      }
      // Small radial spread so overlapping markers at the depot/station remain distinct.
      const angle = (idx / Math.max(1, vehicles.length)) * Math.PI * 2;
      const offset = 0.0022;
      return {
        id: `ev-${v.id}`,
        vehicleId: v.id,
        lat: baseLat + Math.sin(angle) * offset,
        lng: baseLng + Math.cos(angle) * offset,
        name: v.reg,
        kind: "vehicle" as const,
        subtitle: `${v.model} · ${v.soc}% SoC · ${v.status} · ${locationNote}`,
      };
    });
  }, [showVehicles, vehicles, result, stations, deliveries]);

  const pins = useMemo<MapPin[]>(() => {
    const list: MapPin[] = [];
    for (const p of stops) {
      if (p.id !== depot.id && !showDrops) continue;
      const ordersHere = deliveries.filter((d) => d.dropId === p.id);
      const kg = ordersHere.reduce((sum, o) => sum + o.cargoKg, 0);
      const isPickupOnly = p.id !== depot.id && pickupIds.has(p.id) && ordersHere.length === 0;
      list.push({
        id: p.id,
        lat: p.lat,
        lng: p.lng,
        name: p.name,
        kind: p.id === depot.id ? "depot" : isPickupOnly ? "pickup" : "drop",
        subtitle:
          p.id === depot.id
            ? "Fleet depot & overnight charging bays"
            : ordersHere.length > 0
              ? `${ordersHere.length} ${ordersHere.length === 1 ? "order" : "orders"} · ${kg} kg`
              : "Delivery pickup point",
      });
    }
    if (showChargers) {
      for (const s of stations) {
        if (s.id === "s-depot") continue;
        list.push({
          id: s.id,
          lat: s.lat,
          lng: s.lng,
          name: s.name,
          kind: "charger",
          subtitle: `${s.type} · ${s.powerKw} kW · ${s.availableSlots}/${s.slots} free · ₹${round1(tariffAt(s.baseTariff, minute))}/kWh`,
        });
      }
    }
    return [...list, ...vehiclePins];
  }, [stops, showDrops, showChargers, deliveries, pickupIds, stations, minute, vehiclePins]);

  const selectedVehicle = selectedPin?.vehicleId
    ? vehicles.find((v) => v.id === selectedPin.vehicleId)
    : selected
      ? vehicles.find((v) => v.id === selected)
      : null;

  const handlePinSelect = (pin: MapPin | null) => {
    setSelectedPin(pin);
    if (pin?.vehicleId) {
      const hasRoute = routes.some((r) => r.id === pin.vehicleId);
      if (hasRoute) setSelected(pin.vehicleId);
    }
  };

  const canPlan = vehicles.length > 0 && deliveries.length > 0;
  const handleRunPlan = () => {
    const next = runPlan();
    success();
    if (next.assignments[0]) setSelected(next.assignments[0].vehicleId);
  };

  const mapSection = (
    <View className="gap-item">
      {/* Layer Toggles */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View className="flex-row gap-stack">
          {[
            { label: "EVs", active: showVehicles, toggle: () => setShowVehicles((v) => !v) },
            { label: "Stops", active: showDrops, toggle: () => setShowDrops((v) => !v) },
            { label: "Chargers", active: showChargers, toggle: () => setShowChargers((v) => !v) },
            { label: "Routes", active: showRoutes, toggle: () => setShowRoutes((v) => !v) },
          ].map((layer) => (
            <Pressable
              key={layer.label}
              onPress={layer.toggle}
              className={cn(
                "min-h-[34px] justify-center rounded-full px-3.5",
                layer.active ? "bg-foreground" : "bg-secondary",
              )}
            >
              <Text
                className={cn(
                  "text-[12px] font-medium",
                  layer.active ? "text-background" : "text-foreground",
                )}
              >
                {layer.label}
              </Text>
            </Pressable>
          ))}
        </View>
      </ScrollView>

      <View
        className="overflow-hidden rounded-card bg-card"
        accessibilityLabel={`Map of EVs, depot, ${stops.length - 1} stops, and ${stations.length} charging stations`}
      >
        {streetMap ? (
          <GoogleMapView
            height={mapHeight}
            pins={pins}
            routes={mapRoutes}
            selectedRouteId={selected}
            selectedPinId={selectedPin?.id ?? null}
            onSelectPin={handlePinSelect}
            onUnavailable={() => setStreetMap(false)}
          />
        ) : (
          <Svg width={svgWidth} height={mapHeight}>
            <Rect
              x={0}
              y={0}
              width={svgWidth}
              height={mapHeight}
              rx={radius.card}
              fill={colors.card}
            />
            {[1, 2, 3, 4].map((i) => (
              <Line
                key={`h${i}`}
                x1={0}
                x2={svgWidth}
                y1={(mapHeight / 5) * i}
                y2={(mapHeight / 5) * i}
                stroke={colors.border}
                strokeWidth={1}
              />
            ))}
            {[1, 2, 3].map((i) => (
              <Line
                key={`v${i}`}
                y1={0}
                y2={mapHeight}
                x1={(svgWidth / 4) * i}
                x2={(svgWidth / 4) * i}
                stroke={colors.border}
                strokeWidth={1}
              />
            ))}
            {showRoutes &&
              routes.map((r) => (
                <Polyline
                  key={r.id}
                  points={
                    r.id === selected && roadLine
                      ? roadLine.map((p) => `${x(p.lng)},${y(p.lat)}`).join(" ")
                      : r.points
                  }
                  fill="none"
                  stroke={r.hue}
                  strokeWidth={selected === r.id ? 4 : 2.5}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  opacity={selected && selected !== r.id ? 0.18 : 1}
                />
              ))}
            {stops.map((p) => {
              if (p.id !== depot.id && !showDrops) return null;
              const pin = pins.find((item) => item.id === p.id) ?? null;
              const isSelected = selectedPin?.id === p.id;
              return p.id === depot.id ? (
                <Rect
                  key={p.id}
                  x={x(p.lng) - 7}
                  y={y(p.lat) - 7}
                  width={14}
                  height={14}
                  rx={3}
                  fill={isSelected ? colors.primary : colors.foreground}
                  onPress={() => handlePinSelect(isSelected ? null : pin)}
                />
              ) : (
                <Circle
                  key={p.id}
                  cx={x(p.lng)}
                  cy={y(p.lat)}
                  r={isSelected ? 7 : 5}
                  fill={isSelected ? colors.primary : colors.card}
                  stroke={colors.foreground}
                  strokeWidth={2}
                  onPress={() => handlePinSelect(isSelected ? null : pin)}
                />
              );
            })}
            {showChargers &&
              stations
                .filter((s) => s.id !== "s-depot")
                .map((s) => {
                  const pin = pins.find((item) => item.id === s.id) ?? null;
                  const isSelected = selectedPin?.id === s.id;
                  return (
                    <Circle
                      key={s.id}
                      cx={x(s.lng) + 9}
                      cy={y(s.lat) - 9}
                      r={isSelected ? 8 : 6}
                      fill={colors.primary}
                      stroke={isSelected ? colors.foreground : undefined}
                      strokeWidth={isSelected ? 2 : undefined}
                      onPress={() => handlePinSelect(isSelected ? null : pin)}
                    />
                  );
                })}
            {vehiclePins.map((vp) => {
              const isSelected = selectedPin?.id === vp.id;
              return (
                <Circle
                  key={vp.id}
                  cx={x(vp.lng)}
                  cy={y(vp.lat)}
                  r={isSelected ? 7 : 5}
                  fill={colors.foreground}
                  stroke={colors.primary}
                  strokeWidth={2}
                  onPress={() => handlePinSelect(isSelected ? null : vp)}
                />
              );
            })}
            {stops.flatMap((p) =>
              p.id !== depot.id && !showDrops
                ? []
                : [true, false].map((halo) => (
                    <SvgText
                      key={`t${p.id}${halo}`}
                      stroke={halo ? colors.card : undefined}
                      strokeWidth={halo ? 4 : undefined}
                      strokeLinejoin="round"
                      x={Math.min(svgWidth - 4, Math.max(4, x(p.lng)))}
                      y={y(p.lat) + 20}
                      fontSize={11}
                      fontWeight={p.id === depot.id ? "700" : "400"}
                      fill={colors.mutedForeground}
                      textAnchor={
                        x(p.lng) > svgWidth - 60 ? "end" : x(p.lng) < 60 ? "start" : "middle"
                      }
                    >
                      {p.name}
                    </SvgText>
                  )),
            )}
          </Svg>
        )}
      </View>

      <Text className="text-[13px] text-muted-foreground">
        {streetMap
          ? "OpenStreetMap: EVs show last-4 reg, D is the depot, circles are drops, ⚡ are chargers. Click any marker or vehicle below."
          : "Square is the depot, rings are drops, green dots are chargers. Tap any marker or vehicle below."}
      </Text>
    </View>
  );

  const detailsPanel = (
    <View className="gap-item">
      {/* Vehicle Route Selector */}
      {routes.length > 0 ? (
        <View className="rounded-card bg-card p-inset">
          <Text className="mb-stack text-[14px] font-semibold">Vehicle routes</Text>
          <View className="flex-row flex-wrap gap-stack">
            {routes.map((r) => {
              const on = selected === r.id;
              return (
                <Pressable
                  key={r.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  onPress={() => setSelected(on ? null : r.id)}
                  className={cn(
                    "min-h-[38px] flex-row items-center gap-stack rounded-full px-3.5 active:opacity-70",
                    on ? "bg-foreground" : "bg-secondary",
                  )}
                >
                  <View
                    className="h-[10px] w-[10px] rounded-full"
                    style={{ backgroundColor: r.hue }}
                  />
                  <Text
                    className={cn(
                      "text-[13px] font-medium",
                      on ? "text-background" : "text-foreground",
                    )}
                  >
                    {r.reg.slice(-4)}, {Math.round(r.km)} km
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : canPlan ? (
        <View className="rounded-card bg-card p-inset gap-stack">
          <Button onPress={handleRunPlan}>Run route plan</Button>
          <Text className="text-[13px] text-muted-foreground">
            Computes vehicle assignments and plots road routes across Nagpur.
          </Text>
        </View>
      ) : (
        <Text className="text-[14px] text-muted-foreground">
          Add at least one vehicle and one order to draw routes on the map.
        </Text>
      )}

      {/* Selected Pin or Vehicle Card */}
      {selectedPin || selectedVehicle ? (
        <View className="rounded-card bg-card p-inset">
          {selectedPin ? (
            <View className="flex-row items-start gap-stack">
              <View className="flex-1">
                <Text className="text-[11px] font-semibold uppercase text-primary">
                  {selectedPin.kind}
                </Text>
                <Text className="text-[16px] font-bold">{selectedPin.name}</Text>
                {selectedPin.subtitle ? (
                  <Text className="mt-inline text-[13px] text-muted-foreground">
                    {selectedPin.subtitle}
                  </Text>
                ) : null}
              </View>
              <Pressable onPress={() => setSelectedPin(null)} className="px-2 py-1">
                <Text className="text-[12px] text-muted-foreground">Dismiss</Text>
              </Pressable>
            </View>
          ) : null}

          {selectedVehicle ? (
            <View className={cn(selectedPin && "mt-item border-t border-border pt-item")}>
              <Text className="text-[14px] font-semibold">
                {selectedVehicle.reg} · {selectedVehicle.model}
              </Text>
              <View className="mt-inline">
                <SocBar soc={selectedVehicle.soc} floor={settings.minSoc} height={7} />
              </View>
              <Text className="mt-inline text-[12px] text-muted-foreground">
                SoC {selectedVehicle.soc}% · SoH {selectedVehicle.soh}% · Est. range{" "}
                {Math.round(rangeKm(selectedVehicle))} km · {selectedVehicle.payloadKg} kg max
              </Text>
            </View>
          ) : null}

          {selectedPin ? (
            <View className="mt-item flex-row gap-stack">
              <Pressable
                onPress={() => {
                  const dest = encodeURIComponent(`${selectedPin.lat},${selectedPin.lng}`);
                  Linking.openURL(
                    `https://www.google.com/maps/dir/?api=1&destination=${dest}&travelmode=driving`,
                  ).catch(() => {});
                }}
                className="min-h-[36px] justify-center rounded-full bg-secondary px-3 active:opacity-70"
              >
                <Text className="text-[12px] font-medium">Open directions</Text>
              </Pressable>
              {selectedVehicle ? (
                <Pressable
                  onPress={() =>
                    router.push({ pathname: "/vehicle-form", params: { id: selectedVehicle.id } })
                  }
                  className="min-h-[36px] justify-center rounded-full bg-secondary px-3 active:opacity-70"
                >
                  <Text className="text-[12px] font-medium">Edit EV</Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}
        </View>
      ) : null}

      {/* Active Route & Turn-by-Turn Directions */}
      {active && nav ? (
        <View className="rounded-card bg-card p-inset">
          <Text className="text-[16px] font-semibold">{active.reg}</Text>
          <Text className="mt-1 text-[13px] text-muted-foreground">
            {active.path.map((p) => p.name).join(" → ")}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setNavFailed(false);
              Linking.openURL(nav.url).catch(() => setNavFailed(true));
            }}
            className="mt-item min-h-[42px] items-center justify-center rounded-full bg-primary px-4 active:opacity-70"
          >
            <Text className="text-[14px] font-semibold text-primary-foreground">
              Navigate in Google Maps
            </Text>
          </Pressable>
          {navFailed ? (
            <Text className="mt-stack text-[12px] text-destructive">
              Google Maps could not be opened on this device.
            </Text>
          ) : null}

          <View className="my-item h-hairline bg-border" />
          {road.status === "loading" ? (
            <View className="gap-stack" accessibilityLabel="Loading road directions">
              <View className="h-[16px] w-2/3 rounded-full bg-muted" />
              <View className="h-[36px] rounded-control bg-muted" />
              <View className="h-[36px] rounded-control bg-muted" />
            </View>
          ) : road.status === "error" ? (
            <View className="gap-stack">
              <Text className="text-[13px] text-muted-foreground">
                Road routing service unavailable; displaying straight waypoint route.
              </Text>
              <Button variant="tinted" onPress={road.retry}>
                Retry road route
              </Button>
            </View>
          ) : road.status === "too-long" ? (
            <Text className="text-[13px] text-muted-foreground">
              This route exceeds single-lookup stop limit. Use Navigate in Google Maps.
            </Text>
          ) : road.status === "ready" ? (
            <View>
              <View className="flex-row items-baseline justify-between gap-stack">
                <Text className="text-[14px] font-semibold">
                  {roadDistance(road.route.distanceMeters)} ·{" "}
                  {roadDuration(road.route.durationSeconds)}
                </Text>
                <Text className="text-[11px] uppercase text-muted-foreground">
                  via {road.source === "google" ? "Google Routes" : "OSRM"}
                </Text>
              </View>
              <ScrollView style={{ maxHeight: 240 }} className="mt-stack">
                {road.route.legs.map((leg, i) => (
                  <View key={i} className="mt-stack">
                    <View className="flex-row items-baseline gap-stack">
                      <Text className="flex-1 text-[13px] font-semibold">
                        To {active.path[i + 1]?.name ?? "next stop"}
                      </Text>
                      <Text className="text-[12px] text-muted-foreground">
                        {roadDistance(leg.distanceMeters)}, {roadDuration(leg.durationSeconds)}
                      </Text>
                    </View>
                    {leg.steps.slice(0, 8).map((step, j) => (
                      <View key={j} className="flex-row gap-stack py-1">
                        <Text className="w-[18px] text-[12px] text-muted-foreground">{j + 1}</Text>
                        <Text className="flex-1 text-[13px]">
                          {step.instruction.replace(/\n/g, ". ")}
                        </Text>
                        <Text className="text-[12px] text-muted-foreground">
                          {roadDistance(step.distanceMeters)}
                        </Text>
                      </View>
                    ))}
                  </View>
                ))}
              </ScrollView>
            </View>
          ) : null}
        </View>
      ) : null}

      {/* Charging Stations List */}
      <View className="rounded-card bg-card p-inset">
        <SectionTitle detail={`${slab} rate now`}>Charging stations</SectionTitle>
        {stations.map((s, i) => {
          const targetId = s.id === "s-depot" ? depot.id : s.id;
          const isFocused = selectedPin?.id === targetId;
          return (
            <View key={s.id}>
              {i > 0 ? <Separator /> : null}
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  const match = pins.find((p) => p.id === targetId) ?? null;
                  setSelectedPin(isFocused ? null : match);
                }}
                className={cn(
                  "min-h-[56px] justify-center rounded-control px-2 py-stack active:opacity-70",
                  isFocused && "bg-primary/10",
                )}
              >
                <View className="flex-row items-baseline gap-stack">
                  <Text className="flex-1 text-[15px] font-semibold">{s.name}</Text>
                  <Text
                    className={cn(
                      "text-[14px] font-semibold",
                      slab === "Peak" ? "text-peak dark:text-peak-dark" : "text-foreground",
                    )}
                  >
                    ₹{round1(tariffAt(s.baseTariff, minute))}/kWh
                  </Text>
                </View>
                <View className="flex-row items-baseline gap-stack">
                  <Text className="flex-1 text-[12px] text-muted-foreground">
                    {s.type}, {s.powerKw} kW
                  </Text>
                  <Text
                    className={
                      s.availableSlots > 0
                        ? "text-[12px] text-muted-foreground"
                        : "text-[12px] text-peak dark:text-peak-dark"
                    }
                  >
                    {s.availableSlots} of {s.slots} free
                  </Text>
                </View>
              </Pressable>
            </View>
          );
        })}
      </View>
    </View>
  );

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerStyle={padding}
      contentInsetAdjustmentBehavior="automatic"
    >
      <ScreenTitle title="Fleet Map" detail="Live EVs, depots, pickups, drops, and chargers" />

      {isDesktop ? (
        <View className="flex-row items-start gap-item">
          <View className="flex-[1.65]">{mapSection}</View>
          <View className="flex-1">{detailsPanel}</View>
        </View>
      ) : (
        <View className="gap-item">
          {mapSection}
          {detailsPanel}
        </View>
      )}
    </ScrollView>
  );
}
