import { Tabs } from "expo-router/js-tabs";
import { SymbolView } from "expo-symbols";

import { AppShell } from "@/components/fleet/AppShell.web";
import { FloatingTabBar } from "@/components/floating-tab-bar";
import { useBreakpoint } from "@/lib/layout";
import { tabs } from "@/lib/tabs";
import { useThemeColors } from "@/lib/theme";

export default function TabsLayout() {
  const colors = useThemeColors();
  const { isWide } = useBreakpoint();

  const navigator = (
    <Tabs
      screenOptions={{ headerShown: false, tabBarActiveTintColor: colors.primary }}
      tabBar={isWide ? () => null : (props) => <FloatingTabBar {...props} />}
    >
      {tabs.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: tab.title,
            tabBarIcon: ({ color, size }) => (
              <SymbolView name={{ web: tab.md }} tintColor={color} size={size} />
            ),
          }}
        />
      ))}
      <Tabs.Screen
        name="analytics"
        options={{
          title: "Battery Analytics",
          tabBarItemStyle: { display: "none" },
        }}
      />
      <Tabs.Screen
        name="reports"
        options={{
          title: "Reports",
          tabBarItemStyle: { display: "none" },
        }}
      />
    </Tabs>
  );

  if (isWide) return <AppShell>{navigator}</AppShell>;
  return navigator;
}
