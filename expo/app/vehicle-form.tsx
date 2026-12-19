import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Separator } from "@/components/fleet/parts";
import { MenuButton, SegmentedControl, Stepper } from "@/components/native";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { modelNames, modelSpecs, type ModelName } from "@/lib/fleet/seed";
import { newId, useFleet } from "@/lib/fleet/store";
import type { VehicleStatus } from "@/lib/fleet/types";
import { readable } from "@/lib/layout";
import { space } from "@/lib/theme";

const statuses: VehicleStatus[] = ["Idle", "En-route", "Charging"];

export default function VehicleForm() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { vehicles, saveVehicle, removeVehicle } = useFleet();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const existing = vehicles.find((v) => v.id === id);

  const [reg, setReg] = useState(existing?.reg ?? "");
  const [model, setModel] = useState<ModelName>(
    existing && modelNames.includes(existing.model as ModelName)
      ? (existing.model as ModelName)
      : "Tata Ace EV",
  );
  const [battery, setBattery] = useState(
    String(existing?.batteryKwh ?? modelSpecs["Tata Ace EV"].batteryKwh),
  );
  const [payload, setPayload] = useState(
    String(existing?.payloadKg ?? modelSpecs["Tata Ace EV"].payloadKg),
  );
  const [consumption, setConsumption] = useState(
    String(existing?.baseKwhPerKm ?? modelSpecs["Tata Ace EV"].baseKwhPerKm),
  );
  const [soc, setSoc] = useState(existing?.soc ?? 80);
  const [soh, setSoh] = useState(existing?.soh ?? 100);
  const [status, setStatus] = useState<VehicleStatus>(existing?.status ?? "Idle");
  const [error, setError] = useState("");

  const pickModel = (next: ModelName) => {
    setModel(next);
    setBattery(String(modelSpecs[next].batteryKwh));
    setPayload(String(modelSpecs[next].payloadKg));
    setConsumption(String(modelSpecs[next].baseKwhPerKm));
  };

  const save = () => {
    const kwh = Number.parseFloat(battery.replace(",", ".").replace(/[^0-9.]/g, ""));
    const payloadKg = Number.parseFloat(payload.replace(",", ".").replace(/[^0-9.]/g, ""));
    const kwhPerKm = Number.parseFloat(consumption.replace(",", ".").replace(/[^0-9.]/g, ""));
    const plate = reg.trim().toUpperCase().replace(/\s+/g, " ");
    if (!plate) return setError("Enter the registration number.");
    if (!Number.isFinite(kwh) || kwh <= 0)
      return setError("Enter the battery size in kWh, such as 21.3.");
    if (!Number.isFinite(payloadKg) || payloadKg <= 0)
      return setError("Enter payload capacity in kg, such as 600.");
    if (!Number.isFinite(kwhPerKm) || kwhPerKm <= 0)
      return setError("Enter energy consumption in kWh/km, such as 0.14.");
    saveVehicle({
      ...modelSpecs[model],
      id: existing?.id ?? newId("v"),
      reg: plate,
      model,
      batteryKwh: kwh,
      payloadKg: Math.round(payloadKg),
      baseKwhPerKm: Math.round(kwhPerKm * 1000) / 1000,
      soc,
      soh,
      status,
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
        value={reg}
        onChangeText={setReg}
        placeholder="Registration, e.g. MH 31 FC 4821"
        autoCapitalize="characters"
        autoCorrect={false}
        autoFocus={!existing}
        accessibilityLabel="Registration number"
      />
      <View className="flex-row items-center gap-stack">
        <Text className="flex-1 text-[15px]">Model</Text>
        <MenuButton
          label={model}
          actions={modelNames.map((m) => ({ label: m, onPress: () => pickModel(m) }))}
        />
      </View>
      <View className="flex-row items-center gap-stack">
        <Text className="flex-1 text-[15px]">Battery capacity, kWh</Text>
        <Input
          value={battery}
          onChangeText={setBattery}
          keyboardType="decimal-pad"
          className="w-[110px] text-right"
          accessibilityLabel="Battery size in kilowatt hours"
        />
      </View>
      <View className="flex-row items-center gap-stack">
        <Text className="flex-1 text-[15px]">Payload capacity, kg</Text>
        <Input
          value={payload}
          onChangeText={setPayload}
          keyboardType="number-pad"
          className="w-[110px] text-right"
          accessibilityLabel="Payload capacity in kilograms"
        />
      </View>
      <View className="flex-row items-center gap-stack">
        <Text className="flex-1 text-[15px]">Consumption, kWh/km</Text>
        <Input
          value={consumption}
          onChangeText={setConsumption}
          keyboardType="decimal-pad"
          className="w-[110px] text-right"
          accessibilityLabel="Energy consumption per kilometre"
        />
      </View>
      <View className="rounded-card bg-card px-inset py-stack">
        <Stepper
          label="Charge now"
          value={soc}
          min={0}
          max={100}
          step={5}
          onChange={setSoc}
          format={(n) => `${n}%`}
        />
        <Separator />
        <Stepper
          label="Battery health"
          value={soh}
          min={50}
          max={100}
          step={1}
          onChange={setSoh}
          format={(n) => `${n}%`}
        />
      </View>
      <SegmentedControl
        options={statuses.map((s) => ({ label: s, value: s }))}
        value={status}
        onChange={setStatus}
      />
      {error ? <Text className="text-[13px] text-destructive">{error}</Text> : null}
      <Button onPress={save} className="min-h-[52px]">
        {existing ? "Save changes" : "Add vehicle"}
      </Button>
      {existing ? (
        <Button
          variant="ghost"
          onPress={() => {
            removeVehicle(existing.id);
            toast.show({
              message: `${existing.reg} removed`,
              action: { label: "Undo", onPress: () => saveVehicle(existing) },
            });
            router.back();
          }}
        >
          Remove vehicle
        </Button>
      ) : null}
    </ScrollView>
  );
}
