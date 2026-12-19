import { useEffect, useRef, useState } from "react";

import type { GoogleMapViewProps, MapPin } from "./GoogleMapView";

export type { GoogleMapViewProps, MapPin, MapPinKind, MapProvider, MapRoute } from "./GoogleMapView";

export const googleMapSupported = true;

// Leaflet is loaded dynamically on web without bundled TS declarations.
/* oxlint-disable typescript/no-explicit-any */
type LeafletApi = any;
type LeafletWindow = Window & {
  L?: LeafletApi;
};

const NAGPUR_CENTER = { lat: 21.1458, lng: 79.0882 };
const LEAFLET_CSS = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
const LEAFLET_JS = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";

let leafletLoader: Promise<LeafletApi> | null = null;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function loadLeaflet(): Promise<LeafletApi> {
  const w = window as LeafletWindow;
  if (w.L) return Promise.resolve(w.L);
  leafletLoader ??= new Promise<LeafletApi>((resolve, reject) => {
    if (!document.querySelector('link[data-voltfleet-leaflet="true"]')) {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = LEAFLET_CSS;
      link.dataset.voltfleetLeaflet = "true";
      document.head.appendChild(link);
    }
    const timer = window.setTimeout(() => reject(new Error("Leaflet timed out")), 10000);
    const script = document.createElement("script");
    script.src = LEAFLET_JS;
    script.async = true;
    script.onload = () => {
      window.clearTimeout(timer);
      if (w.L) resolve(w.L);
      else reject(new Error("Leaflet did not initialize"));
    };
    script.onerror = () => {
      window.clearTimeout(timer);
      reject(new Error("Leaflet did not load"));
    };
    document.head.appendChild(script);
  }).catch((err) => {
    leafletLoader = null;
    throw err;
  });
  return leafletLoader;
}

function markerSpec(pin: MapPin, selected: boolean): { html: string; width: number; height: number } {
  const ring = selected
    ? "0 0 0 3px #0a7a4e, 0 4px 12px rgba(0,0,0,0.38)"
    : "0 2px 6px rgba(0,0,0,0.28)";

  if (pin.kind === "depot") {
    return {
      width: 28,
      height: 28,
      html: `<div style="width:28px;height:28px;border-radius:7px;background:#101b17;color:#ffffff;border:2px solid #ffffff;display:flex;align-items:center;justify-content:center;font:700 13px/1 system-ui,sans-serif;box-shadow:${ring};">D</div>`,
    };
  }
  if (pin.kind === "pickup") {
    return {
      width: 24,
      height: 24,
      html: `<div style="width:24px;height:24px;border-radius:6px;background:#4a86c5;color:#ffffff;border:2px solid #ffffff;display:flex;align-items:center;justify-content:center;font:700 11px/1 system-ui,sans-serif;box-shadow:${ring};">P</div>`,
    };
  }
  if (pin.kind === "charger") {
    return {
      width: 24,
      height: 24,
      html: `<div style="width:24px;height:24px;border-radius:999px;background:#0a7a4e;color:#ffffff;border:2px solid #ffffff;display:flex;align-items:center;justify-content:center;font:700 12px/1 system-ui,sans-serif;box-shadow:${ring};">&#9889;</div>`,
    };
  }
  if (pin.kind === "vehicle") {
    const label = escapeHtml(pin.name.slice(-4));
    const bg = selected ? "#0a7a4e" : "#17201d";
    return {
      width: 46,
      height: 22,
      html: `<div style="width:46px;height:22px;border-radius:999px;background:${bg};color:#3dd68c;border:2px solid #ffffff;display:flex;align-items:center;justify-content:center;font:700 10px/1 system-ui,sans-serif;letter-spacing:0.3px;box-shadow:${ring};">${label}</div>`,
    };
  }
  const bg = selected ? "#0a7a4e" : "#ffffff";
  const border = selected ? "#ffffff" : "#101b17";
  return {
    width: 16,
    height: 16,
    html: `<div style="width:16px;height:16px;border-radius:999px;background:${bg};border:3px solid ${border};box-shadow:${ring};"></div>`,
  };
}

export function GoogleMapView({
  height,
  pins,
  routes = [],
  selectedRouteId = null,
  selectedPinId = null,
  onSelectPin,
  onProviderChange,
  onUnavailable,
}: GoogleMapViewProps) {
  const host = useRef<HTMLDivElement>(null);
  const leafletMap = useRef<LeafletApi>(null);
  const leafletLayer = useRef<LeafletApi>(null);
  const [L, setL] = useState<LeafletApi>(null);

  const unavailable = useRef(onUnavailable);
  unavailable.current = onUnavailable;
  const selectPin = useRef(onSelectPin);
  selectPin.current = onSelectPin;
  const providerChange = useRef(onProviderChange);
  providerChange.current = onProviderChange;
  const lastFitKey = useRef<string>("");

  useEffect(() => {
    let gone = false;
    loadLeaflet().then(
      (api) => {
        if (gone) return;
        providerChange.current?.("osm");
        setL(api);
      },
      () => {
        if (!gone) unavailable.current();
      },
    );
    return () => {
      gone = true;
    };
  }, []);

  useEffect(() => {
    if (!L || !host.current) return;
    if (!leafletMap.current) {
      leafletMap.current = L.map(host.current, {
        center: [NAGPUR_CENTER.lat, NAGPUR_CENTER.lng],
        zoom: 12,
        zoomControl: true,
      });
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap contributors",
        maxZoom: 19,
      }).addTo(leafletMap.current);
      leafletLayer.current = L.layerGroup().addTo(leafletMap.current);
    }

    const layer = leafletLayer.current;
    layer.clearLayers();

    for (const route of routes) {
      if (route.line.length < 2) continue;
      const isSelected = selectedRouteId === route.id;
      const dimmed = selectedRouteId !== null && !isSelected;
      const poly = L.polyline(
        route.line.map((pt) => [pt.lat, pt.lng]),
        {
          color: route.hue,
          weight: isSelected ? 5 : 3.5,
          opacity: dimmed ? 0.24 : 0.9,
          lineJoin: "round",
          lineCap: "round",
        },
      );
      poly.addTo(layer);
    }

    for (const pin of pins) {
      const isSelected = pin.id === selectedPinId;
      const spec = markerSpec(pin, isSelected);
      const icon = L.divIcon({
        className: "voltfleet-map-pin",
        html: spec.html,
        iconSize: [spec.width, spec.height],
        iconAnchor: [spec.width / 2, spec.height / 2],
      });
      const marker = L.marker([pin.lat, pin.lng], {
        icon,
        title: pin.name,
        zIndexOffset: isSelected
          ? 700
          : pin.kind === "vehicle"
            ? 500
            : pin.kind === "depot"
              ? 300
              : 100,
      });
      const sub = pin.subtitle
        ? `<div style="margin-top:2px;font-size:12px;color:#52605b;">${escapeHtml(pin.subtitle)}</div>`
        : "";
      marker.bindPopup(
        `<div style="font-family:system-ui,sans-serif;"><strong style="font-size:13px;color:#101b17;">${escapeHtml(pin.name)}</strong>${sub}</div>`,
      );
      marker.on("click", () => {
        selectPin.current?.(pin);
      });
      marker.addTo(layer);
    }

    const activeRoute = selectedRouteId ? routes.find((r) => r.id === selectedRouteId) : null;
    const fitKey = `${selectedRouteId ?? "all"}:${routes.map((r) => `${r.id}:${r.line.length}`).join(",")}:${pins.length}`;
    if (lastFitKey.current !== fitKey) {
      lastFitKey.current = fitKey;
      const boundsPts: [number, number][] = [];
      if (activeRoute && activeRoute.line.length > 1) {
        activeRoute.line.forEach((pt) => boundsPts.push([pt.lat, pt.lng]));
      } else {
        pins.forEach((pin) => boundsPts.push([pin.lat, pin.lng]));
        routes.forEach((route) => route.line.forEach((pt) => boundsPts.push([pt.lat, pt.lng])));
      }
      if (boundsPts.length > 0) {
        leafletMap.current.fitBounds(boundsPts, { padding: [28, 28], maxZoom: 14 });
      }
    }
  }, [L, pins, routes, selectedRouteId, selectedPinId]);

  useEffect(() => {
    if (!leafletMap.current) return;
    leafletMap.current.invalidateSize();
  }, [height]);

  useEffect(() => {
    if (!selectedPinId || !leafletMap.current) return;
    const target = pins.find((p) => p.id === selectedPinId);
    if (!target) return;
    leafletMap.current.panTo([target.lat, target.lng], { animate: true });
  }, [selectedPinId, pins]);

  useEffect(
    () => () => {
      if (leafletMap.current) {
        leafletMap.current.remove();
        leafletMap.current = null;
      }
    },
    [],
  );

  return (
    <div
      ref={host}
      style={{ width: "100%", height }}
      aria-label="OpenStreetMap interactive map of vehicles, depots, pickups, drops, and chargers"
    />
  );
}
