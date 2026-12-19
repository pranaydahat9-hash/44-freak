import { NativeTabs } from "expo-router/native-tabs";

import { usePlatformTabsOptions } from "@/components/native";
import { accentTint, tabs } from "@/lib/tabs";
import { useThemeColors } from "@/lib/theme";

export default function TabsLayout() {
  const platform = usePlatformTabsOptions();
  const colors = useThemeColors();
  return (
    <NativeTabs
      {...platform}
      tintColor={colors.primary}
      indicatorColor={accentTint}
      labelVisibilityMode="labeled"
    >
      {tabs.map((tab) => (
        <NativeTabs.Trigger key={tab.name} name={tab.name}>
          <NativeTabs.Trigger.Icon sf={tab.sf} md={tab.md} />
          <NativeTabs.Trigger.Label>{tab.title}</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
      ))}
      <NativeTabs.Trigger name="analytics" hidden />
      <NativeTabs.Trigger name="reports" hidden />
    </NativeTabs>
  );
}
