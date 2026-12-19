import { DarkTheme, DefaultTheme, type Theme } from "expo-router";
import { colorScheme, useColorScheme } from "nativewind";
import { type ColorValue, DynamicColorIOS, Platform, StyleSheet } from "react-native";

export { innerRadius, radius } from "./radius";

// Spacing steps in pt; the same names as the Tailwind spacing tokens.
export const space = {
  inline: 4,
  stack: 8,
  item: 12,
  inset: 16,
  margin: 20,
  group: 32,
  pause: 48,
  hero: 96,
} as const;

// One device pixel: the width of every separator line (`border-hairline`, `h-hairline` in classes).
export const hairline = StyleSheet.hairlineWidth;

// Hex mirror of the RGB channels in global.css — change a token in both places.
// VoltFleet: a depot's charging board. Slate ground, the green of a charger's ready light for charge and the main
// action, amber only for peak-rate hours. Everything moves like a gauge needle: quick, settled, no bounce.
export const palette = {
  light: {
    background: "#f5f7f6",
    foreground: "#101b17",
    card: "#ffffff",
    cardForeground: "#101b17",
    primary: "#0a7a4e",
    primaryForeground: "#ffffff",
    secondary: "#e5eae8",
    secondaryForeground: "#101b17",
    muted: "#e5eae8",
    mutedForeground: "#52605b",
    destructive: "#c4162a",
    destructiveForeground: "#ffffff",
    border: "#dce2df",
    input: "#e5eae8",
    amber: "#a85f00",
  },
  dark: {
    background: "#0d1412",
    foreground: "#ecf3f0",
    card: "#17201d",
    cardForeground: "#ecf3f0",
    primary: "#3dd68c",
    primaryForeground: "#04160e",
    secondary: "#222d29",
    secondaryForeground: "#ecf3f0",
    muted: "#222d29",
    mutedForeground: "#9aa9a3",
    destructive: "#ff6358",
    destructiveForeground: "#140402",
    border: "#2a3632",
    input: "#222d29",
    amber: "#f0b34a",
  },
} as const;

export type ColorScheme = keyof typeof palette;
export type ThemeColors = (typeof palette)[ColorScheme];

// NativeWind's store is what `dark:` utilities read, so hook colors and utilities cannot disagree.
export function useAppColorScheme(): ColorScheme {
  return useColorScheme().colorScheme === "dark" ? "dark" : "light";
}

export function useThemeColors(): ThemeColors {
  return palette[useAppColorScheme()];
}

/**
 * A color with a light and a dark value, for style props on every platform (`DynamicColorIOS` throws on Android).
 *
 * iOS swaps it natively when the appearance changes. Android and web return the value for the scheme at the time
 * of the call, so call it while rendering a component that re-renders on a scheme change (one using `useThemeColors`).
 */
export function dynamicColor(light: string, dark: string): ColorValue {
  if (Platform.OS === "ios") return DynamicColorIOS({ light, dark });
  return colorScheme.get() === "dark" ? dark : light;
}

function navigationTheme(scheme: ColorScheme, base: Theme): Theme {
  const colors = palette[scheme];
  return {
    ...base,
    colors: {
      primary: colors.primary,
      background: colors.background,
      card: colors.card,
      text: colors.foreground,
      border: colors.border,
      notification: colors.destructive,
    },
  };
}

export const navigationThemes: Record<ColorScheme, Theme> = {
  light: navigationTheme("light", DefaultTheme),
  dark: navigationTheme("dark", DarkTheme),
};

// Route colours on the map, one lightness and chroma so no vehicle reads as more important.
export const routeHues = [
  "#2f9470",
  "#4a86c5",
  "#b47a3c",
  "#9a6fc4",
  "#c4627c",
  "#4f95a3",
] as const;
