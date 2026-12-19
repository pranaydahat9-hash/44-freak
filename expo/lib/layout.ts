import { useWindowDimensions, type ViewStyle } from "react-native";

import { space } from "./theme";

/** The widest a mobile/form column of text and controls reads well, in points. */
export const READABLE_WIDTH = 640;

/** The max width for desktop/tablet multi-column web workspaces. */
export const WORKSPACE_MAX_WIDTH = 1360;

/**
 * Keeps a form or mobile screen's content in one readable, centred column.
 */
export const readable: ViewStyle = { width: "100%", maxWidth: READABLE_WIDTH, alignSelf: "center" };

export function useBreakpoint() {
  const { width, height } = useWindowDimensions();
  const isDesktop = width >= 1024;
  const isTablet = width >= 768 && width < 1024;
  const isMobile = width < 768;
  return {
    width,
    height,
    isDesktop,
    isTablet,
    isMobile,
    isWide: isDesktop || isTablet,
    maxWidth: isDesktop ? WORKSPACE_MAX_WIDTH : isTablet ? 980 : READABLE_WIDTH,
  };
}

/**
 * How many columns of at least `minWidth` fit the window, for grids that should grow on wide screens
 * (`numColumns={columns}`, `key={columns}` on a FlatList). `width` is each column's width inside the page margins.
 */
export function useColumns(
  minWidth: number,
  gap: number = space.item,
  margin: number = space.margin,
) {
  const { width } = useWindowDimensions();
  const inner = Math.min(width, WORKSPACE_MAX_WIDTH) - margin * 2;
  const columns = Math.max(1, Math.floor((inner + gap) / (minWidth + gap)));
  return { columns, width: (inner - gap * (columns - 1)) / columns };
}
