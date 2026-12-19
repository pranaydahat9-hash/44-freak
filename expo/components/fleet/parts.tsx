import { SymbolView } from "expo-symbols";
import type { SFSymbol } from "expo-symbols";
import type { ReactNode } from "react";
import { Platform, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTabBarClearance } from "@/components/floating-tab-bar";
import { Text } from "@/components/ui/Text";
import { readable, useBreakpoint } from "@/lib/layout";
import { symbolProps } from "@/lib/symbols";
import { space, useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

/** Padding and responsive width for a tab screen's scroll content. */
export function useTabScreenPadding() {
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();
  const { isWide, isDesktop, maxWidth } = useBreakpoint();
  const wideWeb = Platform.OS === "web" && isWide;

  return {
    ...(wideWeb ? { width: "100%" as const, maxWidth, alignSelf: "center" as const } : readable),
    paddingTop: wideWeb ? space.group : (Platform.OS === "ios" ? 0 : insets.top) + space.inset,
    paddingBottom: wideWeb ? space.pause : clearance + space.group,
    paddingHorizontal: isDesktop ? space.group : space.margin,
  };
}

/** A charge bar with the safety floor marked on it, so a low battery is read against the line it must not cross. */
export function SocBar({
  soc,
  floor,
  height = 10,
}: {
  soc: number;
  floor: number;
  height?: number;
}) {
  const low = soc < floor + 10;
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={`Charge ${Math.round(soc)} percent, floor ${floor} percent`}
      className="justify-center"
      style={{ height: height + 6 }}
    >
      <View className="overflow-hidden rounded-full bg-secondary" style={{ height }}>
        <View
          className={cn("h-full rounded-full", low ? "bg-peak dark:bg-peak-dark" : "bg-primary")}
          style={{ width: `${Math.max(2, Math.min(100, soc))}%` }}
        />
      </View>
      <View
        className="absolute w-[2px] rounded-full bg-foreground/55"
        style={{ left: `${floor}%`, height: height + 6 }}
      />
    </View>
  );
}

export function ScreenTitle({
  title,
  detail,
  action,
}: {
  title: string;
  detail?: string;
  action?: ReactNode;
}) {
  return (
    <View className="mb-inset flex-row flex-wrap items-end gap-item">
      <View className="min-w-[200px] flex-1">
        {detail ? <Text className="text-[13px] text-muted-foreground">{detail}</Text> : null}
        <Text className="text-[32px] font-bold leading-[38px] tracking-tight">{title}</Text>
      </View>
      {action}
    </View>
  );
}

export function IconButton({
  icon,
  label,
  onPress,
}: {
  icon: SFSymbol;
  label: string;
  onPress: () => void;
}) {
  const colors = useThemeColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className="min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-secondary active:opacity-70"
    >
      <SymbolView {...symbolProps(icon)} size={22} tintColor={colors.foreground} />
    </Pressable>
  );
}

export function SectionTitle({
  children,
  detail,
  action,
}: {
  children: string;
  detail?: string;
  action?: ReactNode;
}) {
  return (
    <View className="mb-item mt-group flex-row items-baseline gap-stack">
      <Text className="flex-1 text-[17px] font-semibold">{children}</Text>
      {detail ? <Text className="text-[13px] text-muted-foreground">{detail}</Text> : null}
      {action}
    </View>
  );
}

export function Separator() {
  return <View className="h-hairline bg-border" />;
}
