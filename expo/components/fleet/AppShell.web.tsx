import { router, usePathname } from "expo-router";
import { SymbolView } from "expo-symbols";
import { colorScheme } from "nativewind";
import { type ReactNode, useEffect, useState } from "react";
import { Image, Pressable, ScrollView, View } from "react-native";

import { Text } from "@/components/ui/Text";
import { slabAt } from "@/lib/fleet/optimizer";
import { useFleet } from "@/lib/fleet/store";
import { success } from "@/lib/haptics";
import { useBreakpoint } from "@/lib/layout";
import { useSession } from "@/lib/supabase-auth";
import { webNavItems } from "@/lib/tabs";
import { useAppColorScheme, useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

function isActivePath(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/" || pathname === "/index";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const colors = useThemeColors();
  const scheme = useAppColorScheme();
  const { isTablet } = useBreakpoint();
  const [collapsed, setCollapsed] = useState(isTablet);
  const { vehicles, deliveries, sample, runPlan } = useFleet();
  const { session } = useSession();

  const now = new Date();
  const minute = now.getHours() * 60 + now.getMinutes();
  const slab = slabAt(minute);

  const currentNav =
    webNavItems.find((item) => isActivePath(pathname, item.href)) ?? webNavItems[0];

  useEffect(() => {
    document.title = `${currentNav.title} · VoltFleet`;
  }, [currentNav.title]);

  const toggleScheme = () => {
    colorScheme.set(scheme === "dark" ? "light" : "dark");
  };

  const canRun = vehicles.length > 0 && deliveries.length > 0;

  return (
    <View className="flex-1 flex-row bg-background">
      {/* Collapsible Left Sidebar */}
      <View
        className="border-r border-border bg-card"
        style={{ width: collapsed ? 76 : 248 }}
      >
        {/* Brand Header */}
        <View className="h-[64px] flex-row items-center gap-item border-b border-border px-inset">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="VoltFleet Home"
            onPress={() => router.navigate("/")}
            className="h-[36px] w-[36px] overflow-hidden rounded-control"
          >
            <Image
              source={require("@/assets/icon.png")}
              style={{ width: 36, height: 36 }}
              resizeMode="cover"
              accessibilityLabel="VoltFleet logo"
            />
          </Pressable>
          {!collapsed ? (
            <View className="flex-1">
              <Text className="text-[17px] font-bold tracking-tight">VoltFleet</Text>
              <Text className="text-[11px] text-muted-foreground">EV Fleet Planner</Text>
            </View>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            onPress={() => setCollapsed((c) => !c)}
            className="h-[32px] w-[32px] items-center justify-center rounded-control hover:bg-secondary active:opacity-70"
          >
            <SymbolView
              name={{ web: collapsed ? "chevron_right" : "chevron_left" }}
              size={18}
              tintColor={colors.mutedForeground}
            />
          </Pressable>
        </View>

        {/* Primary Navigation */}
        <ScrollView className="flex-1 px-item py-inset" contentContainerStyle={{ gap: 4 }}>
          {webNavItems.map((item) => {
            const active = isActivePath(pathname, item.href);
            return (
              <Pressable
                key={item.name}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                accessibilityLabel={item.title}
                onPress={() => router.navigate(item.href)}
                className={cn(
                  "min-h-[44px] flex-row items-center gap-item rounded-control px-item active:opacity-80",
                  active ? "bg-primary/12 dark:bg-primary/15" : "hover:bg-secondary/70",
                )}
                style={
                  active
                    ? {
                        backgroundColor:
                          scheme === "dark" ? "rgba(61,214,140,0.14)" : "rgba(10,122,78,0.10)",
                      }
                    : undefined
                }
              >
                <SymbolView
                  name={{ web: item.md }}
                  size={20}
                  tintColor={active ? colors.primary : colors.mutedForeground}
                />
                {!collapsed ? (
                  <Text
                    className={cn(
                      "flex-1 text-[14px]",
                      active ? "font-semibold text-primary" : "font-medium text-foreground",
                    )}
                    numberOfLines={1}
                  >
                    {item.title}
                  </Text>
                ) : null}
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Sidebar Footer */}
        <View className="gap-stack border-t border-border p-item">
          {!collapsed ? (
            <View className="rounded-control bg-secondary/70 px-item py-stack">
              <Text className="text-[11px] font-semibold text-muted-foreground">
                {sample ? "DEMO MODE · LOCAL" : "CUSTOM · LOCAL"}
              </Text>
              <Text className="text-[12px] text-foreground">
                {vehicles.length} EVs · {deliveries.length} orders
              </Text>
            </View>
          ) : null}

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Settings"
            onPress={() => router.push("/settings")}
            className={cn(
              "min-h-[42px] flex-row items-center gap-item rounded-control px-item hover:bg-secondary/70 active:opacity-75",
            )}
          >
            <SymbolView name={{ web: "settings" }} size={20} tintColor={colors.mutedForeground} />
            {!collapsed ? <Text className="text-[14px] font-medium">Settings</Text> : null}
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={session ? "Account signed in" : "Sign in"}
            onPress={() => router.push(session ? "/settings" : "/sign-in")}
            className="min-h-[42px] flex-row items-center gap-item rounded-control px-item hover:bg-secondary/70 active:opacity-75"
          >
            <SymbolView
              name={{ web: session ? "verified_user" : "login" }}
              size={20}
              tintColor={session ? colors.primary : colors.mutedForeground}
            />
            {!collapsed ? (
              <Text className="flex-1 text-[13px] text-muted-foreground" numberOfLines={1}>
                {session ? session.user.email ?? "Signed in" : "Guest mode"}
              </Text>
            ) : null}
          </Pressable>
        </View>
      </View>

      {/* Main Content Column */}
      <View className="flex-1 bg-background">
        {/* Top Navigation Header */}
        <View className="h-[64px] flex-row items-center gap-item border-b border-border bg-card px-group">
          <View className="flex-1">
            <Text className="text-[17px] font-semibold">{currentNav.title}</Text>
            <Text className="text-[12px] text-muted-foreground">
              Wadi Hub, Nagpur · {sample ? "Demo dataset (editable)" : "Device storage"}
            </Text>
          </View>

          {/* Live Tariff Badge */}
          <View
            className={cn(
              "hidden flex-row items-center gap-inline rounded-full px-3 py-1.5 sm:flex",
              slab === "Peak"
                ? "bg-peak/15 dark:bg-peak-dark/15"
                : slab === "Off-peak"
                  ? "bg-primary/15"
                  : "bg-secondary",
            )}
          >
            <View
              className={cn(
                "h-[8px] w-[8px] rounded-full",
                slab === "Peak"
                  ? "bg-peak dark:bg-peak-dark"
                  : slab === "Off-peak"
                    ? "bg-primary"
                    : "bg-muted-foreground",
              )}
            />
            <Text className="text-[12px] font-medium">{slab} tariff</Text>
          </View>

          {/* Theme Toggle */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Toggle color theme"
            onPress={toggleScheme}
            className="min-h-[38px] min-w-[38px] items-center justify-center rounded-control bg-secondary px-3 active:opacity-75"
          >
            <SymbolView
              name={{ web: scheme === "dark" ? "light_mode" : "dark_mode" }}
              size={18}
              tintColor={colors.foreground}
            />
          </Pressable>

          {/* Contextual Quick Actions */}
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push("/vehicle-form")}
            className="min-h-[38px] flex-row items-center gap-inline rounded-control bg-secondary px-3 active:opacity-75"
          >
            <SymbolView name={{ web: "add" }} size={16} tintColor={colors.foreground} />
            <Text className="text-[13px] font-medium">Add EV</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            disabled={!canRun}
            onPress={() => {
              runPlan();
              success();
              router.navigate("/plan");
            }}
            className={cn(
              "min-h-[38px] flex-row items-center gap-inline rounded-control bg-primary px-4 active:opacity-85",
              !canRun && "opacity-40",
            )}
          >
            <SymbolView name={{ web: "auto_awesome" }} size={16} tintColor={colors.primaryForeground} />
            <Text className="text-[13px] font-semibold text-primary-foreground">Optimize</Text>
          </Pressable>
        </View>

        {/* Active Screen */}
        <View className="flex-1">{children}</View>
      </View>
    </View>
  );
}
