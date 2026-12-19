import { router } from "expo-router";
import { Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { SectionTitle, Separator } from "@/components/fleet/parts";
import { Stepper } from "@/components/native";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { clock } from "@/lib/fleet/format";
import { OFF_PEAK, PEAK } from "@/lib/fleet/optimizer";
import { useFleet } from "@/lib/fleet/store";
import { readable } from "@/lib/layout";
import { signOut, useSession } from "@/lib/supabase-auth";
import { space } from "@/lib/theme";

export default function SettingsScreen() {
  const { settings, setSettings, sample, clearSample, restoreSample } = useFleet();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { session } = useSession();
  const slabs = [
    {
      label: "Peak",
      hours: `${clock(PEAK.start)} to ${clock(PEAK.end)}`,
      rate: `${Math.round(PEAK.factor * 100)}% of normal`,
    },
    {
      label: "Normal",
      hours: `${clock(OFF_PEAK.end)} to ${clock(PEAK.start)}`,
      rate: "Station rate",
    },
    {
      label: "Off-peak",
      hours: `${clock(OFF_PEAK.start)} to ${clock(OFF_PEAK.end)}`,
      rate: `${Math.round(OFF_PEAK.factor * 100)}% of normal`,
    },
  ];

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{
        ...readable,
        paddingHorizontal: space.margin,
        paddingTop: space.inset,
        paddingBottom: insets.bottom + space.group,
      }}
    >
      <Text className="mb-item text-[17px] font-semibold">Planning rules</Text>
      <View className="rounded-card bg-card px-inset py-stack">
        <Stepper
          label="Lowest charge allowed"
          detail="No route may take a battery below this"
          value={settings.minSoc}
          min={10}
          max={30}
          step={5}
          onChange={(minSoc) => setSettings({ minSoc })}
          format={(n) => `${n}%`}
        />
        <Separator />
        <Stepper
          label="Overnight charge target"
          value={settings.targetSoc}
          min={70}
          max={100}
          step={5}
          onChange={(targetSoc) => setSettings({ targetSoc })}
          format={(n) => `${n}%`}
        />
        <Separator />
        <Stepper
          label="Shift starts"
          value={settings.shiftStart / 60}
          min={5}
          max={11}
          onChange={(h) => setSettings({ shiftStart: h * 60 })}
          format={(n) => clock(n * 60)}
        />
      </View>

      <SectionTitle detail="example rates">Electricity rate by hour</SectionTitle>
      {slabs.map((s, i) => (
        <View key={s.label}>
          {i > 0 ? <Separator /> : null}
          <View className="min-h-[52px] flex-row items-center gap-stack">
            <View className="flex-1">
              <Text className="text-[15px] font-medium">{s.label}</Text>
              <Text className="text-[13px] text-muted-foreground">{s.hours}</Text>
            </View>
            <Text className="text-[15px]">{s.rate}</Text>
          </View>
        </View>
      ))}

      <SectionTitle>Example data</SectionTitle>
      {sample ? (
        <Button
          variant="tinted"
          onPress={() => {
            clearSample();
            toast.show({
              message: "Example fleet cleared",
              action: { label: "Undo", onPress: restoreSample },
            });
            router.back();
          }}
        >
          Clear the example fleet and orders
        </Button>
      ) : (
        <Button variant="tinted" onPress={restoreSample}>
          Bring back the example fleet
        </Button>
      )}

      <SectionTitle>Account</SectionTitle>
      <Text className="mb-item text-[13px] text-muted-foreground">
        {session
          ? `Signed in as ${session.user.email ?? "your account"}. Your fleet data still stays on this phone.`
          : "Only needed for road routes and turn directions on the Map. Your fleet data stays on this phone."}
      </Text>
      {session ? (
        <View className="gap-item">
          <Button variant="tinted" onPress={() => void signOut()}>
            Sign out
          </Button>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push("/delete-account")}
            className="min-h-[44px] items-center justify-center rounded-control px-4 py-3 active:bg-secondary"
          >
            <Text className="text-destructive">Delete account</Text>
          </Pressable>
        </View>
      ) : (
        <Button variant="tinted" onPress={() => router.push("/sign-in")}>
          Sign in
        </Button>
      )}

      <View className="mt-item">
        <Button variant="ghost" onPress={() => router.push("/privacy")}>
          Privacy policy
        </Button>
      </View>

      <Text className="mt-pause text-center text-[22px] font-bold tracking-tight">VoltFleet</Text>
      <Text className="text-center text-[13px] text-muted-foreground">Fleet charge, planned.</Text>
    </ScrollView>
  );
}
