import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { DateField, MenuButton, SegmentedControl } from "@/components/native";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { DEPOT_ID, places } from "@/lib/fleet/seed";
import { newId, placeName, useFleet } from "@/lib/fleet/store";
import type { Priority } from "@/lib/fleet/types";
import { readable } from "@/lib/layout";
import { space } from "@/lib/theme";

const priorities: Priority[] = ["High", "Normal", "Low"];
const toDate = (min: number) => {
  const d = new Date();
  d.setHours(Math.floor(min / 60), min % 60, 0, 0);
  return d;
};
const toMin = (d: Date) => d.getHours() * 60 + d.getMinutes();

export default function OrderForm() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { deliveries, saveDelivery, removeDelivery } = useFleet();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const existing = deliveries.find((d) => d.id === id);

  const [customer, setCustomer] = useState(existing?.customer ?? "");
  const [pickupId, setPickupId] = useState(existing?.pickupId ?? DEPOT_ID);
  const [dropId, setDropId] = useState(existing?.dropId ?? "sitabuldi");
  const [cargo, setCargo] = useState(String(existing?.cargoKg ?? 200));
  const [start, setStart] = useState(existing?.windowStart ?? 10 * 60);
  const [end, setEnd] = useState(existing?.windowEnd ?? 13 * 60);
  const [priority, setPriority] = useState<Priority>(existing?.priority ?? "Normal");
  const [error, setError] = useState("");

  const save = () => {
    const kg = Number.parseFloat(cargo.replace(",", ".").replace(/[^0-9.]/g, ""));
    if (!customer.trim()) return setError("Enter who the delivery is for.");
    if (!Number.isFinite(kg) || kg <= 0) return setError("Enter the cargo weight in kg.");
    if (pickupId === dropId) return setError("Pickup and drop need to be different places.");
    if (end <= start) return setError("The delivery window has to end after it starts.");
    saveDelivery({
      id: existing?.id ?? newId("d"),
      customer: customer.trim(),
      pickupId,
      dropId,
      cargoKg: Math.round(kg),
      windowStart: start,
      windowEnd: end,
      priority,
    });
    router.back();
  };

  return (
    <ScrollView
      className="bg-background"
      contentInsetAdjustmentBehavior="automatic"
      automaticallyAdjustKeyboardInsets
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{
        ...readable,
        padding: space.margin,
        paddingBottom: insets.bottom + space.margin,
        gap: space.item,
      }}
    >
      <Input
        value={customer}
        onChangeText={setCustomer}
        placeholder="Customer or shop name"
        autoFocus={!existing}
        accessibilityLabel="Customer"
      />
      <View className="flex-row items-center gap-stack">
        <Text className="flex-1 text-[15px]">Pickup</Text>
        <MenuButton
          label={placeName(pickupId)}
          actions={places.map((p) => ({ label: p.name, onPress: () => setPickupId(p.id) }))}
        />
      </View>
      <View className="flex-row items-center gap-stack">
        <Text className="flex-1 text-[15px]">Drop</Text>
        <MenuButton
          label={placeName(dropId)}
          actions={places
            .filter((p) => p.id !== DEPOT_ID)
            .map((p) => ({ label: p.name, onPress: () => setDropId(p.id) }))}
        />
      </View>
      <View className="flex-row items-center gap-stack">
        <Text className="flex-1 text-[15px]">Cargo weight, kg</Text>
        <Input
          value={cargo}
          onChangeText={setCargo}
          keyboardType="number-pad"
          className="w-[110px] text-right"
          accessibilityLabel="Cargo weight in kilograms"
        />
      </View>
      <DateField
        label="Deliver from"
        mode="time"
        value={toDate(start)}
        onChange={(d) => setStart(toMin(d))}
      />
      <DateField
        label="Deliver by"
        mode="time"
        value={toDate(end)}
        onChange={(d) => setEnd(toMin(d))}
      />
      <SegmentedControl
        options={priorities.map((p) => ({ label: p, value: p }))}
        value={priority}
        onChange={setPriority}
      />
      {error ? <Text className="text-[13px] text-destructive">{error}</Text> : null}
      <Button onPress={save} className="min-h-[52px]">
        {existing ? "Save changes" : "Add order"}
      </Button>
      {existing ? (
        <Button
          variant="ghost"
          onPress={() => {
            removeDelivery(existing.id);
            toast.show({
              message: "Order removed",
              action: { label: "Undo", onPress: () => saveDelivery(existing) },
            });
            router.back();
          }}
        >
          Remove order
        </Button>
      ) : null}
    </ScrollView>
  );
}
