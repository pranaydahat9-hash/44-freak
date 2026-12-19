import type { LatLng } from "@/lib/fleet/polyline";

export type MapPinKind = "depot" | "pickup" | "drop" | "charger" | "vehicle";

export type MapPin = LatLng & {
  id: string;
  name: string;
  kind: MapPinKind;
  subtitle?: string;
  vehicleId?: string;
};

export type MapRoute = {
  id: string;
  hue: string;
  line: LatLng[];
};

export type MapProvider = "osm";

export type GoogleMapViewProps = {
  height: number;
  pins: MapPin[];
  /** All planned vehicle routes; when selectedRouteId is set, that route is highlighted. */
  routes?: MapRoute[];
  selectedRouteId?: string | null;
  selectedPinId?: string | null;
  onSelectPin?: (pin: MapPin | null) => void;
  onProviderChange?: (provider: MapProvider) => void;
  /** Called when the web street map cannot load (e.g., offline), so the screen draws its SVG fallback. */
  onUnavailable: () => void;
};

/** Interactive Leaflet/OpenStreetMap street map runs on web; native apps draw the SVG canvas. */
export const googleMapSupported = false;

export function GoogleMapView(_props: GoogleMapViewProps) {
  return null;
}
