import { useEffect, useRef } from "react";
import { useMap } from "react-leaflet";
import { setWorkerUrl } from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import { maplibreGL } from "@maplibre/maplibre-gl-leaflet";
import "maplibre-gl/dist/maplibre-gl.css";

// Configure MapLibre Web Worker once for Vite production & dev builds.
setWorkerUrl(workerUrl);

const DARK_STYLE_URL = "https://tiles.openfreemap.org/styles/dark";

const OPENFREEMAP_ATTRIBUTION =
  '<a href="https://openfreemap.org" target="_blank" rel="noreferrer">OpenFreeMap</a> &copy; <a href="https://www.openmaptiles.org/" target="_blank" rel="noreferrer">OpenMapTiles</a> Data from <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>';

// OpenFreeMap Dark ships with near-black contrast (e.g. #0c0c0c bg, #181818 minor roads,
// #000 motorway inner, dark water labels). Adjust only its native vector paint properties
// so roads, water, buildings, neighbourhoods and labels remain clearly legible in Dark mode.
const DARK_LAYER_PAINT_OVERRIDES = [
  ["background", "background-color", "#141821"],
  ["water", "fill-color", "#1d3a5c"],
  ["waterway", "line-color", "#254973"],
  ["landcover_ice_shelf", "fill-color", "#1b2230"],
  ["landcover_glacier", "fill-color", "#1f2736"],
  ["landuse_residential", "fill-color", "#1a202c"],
  ["landuse_residential", "fill-opacity", 0.55],
  ["landcover_wood", "fill-color", "#182c25"],
  ["landuse_park", "fill-color", "#1b332a"],
  ["building", "fill-color", "#202836"],
  ["building", "fill-outline-color", "#334155"],
  ["aeroway-area", "fill-color", "#1d2534"],
  ["aeroway-taxiway", "line-color", "#3b485e"],
  ["aeroway-runway-casing", "line-color", "#243044"],
  ["aeroway-runway", "line-color", "#52627a"],
  ["road_area_pier", "fill-color", "#1e2636"],
  ["road_pier", "line-color", "#334155"],
  ["highway_path", "line-color", "#475569"],
  ["highway_path", "line-opacity", 0.85],
  ["highway_minor", "line-color", "#3a4659"],
  ["highway_minor", "line-opacity", 0.95],
  ["highway_major_subtle", "line-color", "#4b5c74"],
  ["highway_major_casing", "line-color", "#1e293b"],
  ["highway_major_inner", "line-color", "#5a6d87"],
  ["highway_motorway_subtle", "line-color", "#607796"],
  ["highway_motorway_casing", "line-color", "#1f2c40"],
  ["highway_motorway_inner", "line-color", "#7a93b8"],
  ["railway_transit", "line-color", "#4b5b73"],
  ["railway_transit_dashline", "line-color", "#1e293b"],
  ["railway_minor", "line-color", "#4b5b73"],
  ["railway_minor_dashline", "line-color", "#1e293b"],
  ["railway", "line-color", "#52627a"],
  ["railway_dashline", "line-color", "#1e293b"],
  ["boundary_state", "line-color", "#64748b"],
  ["boundary_country_z0-4", "line-color", "#7b8ca3"],
  ["boundary_country_z5-", "line-color", "#7b8ca3"],
  ["water_name", "text-color", "#7dd3fc"],
  ["water_name", "text-halo-color", "#0f172a"],
  ["water_name", "text-halo-width", 1.2],
  ["highway_name_other", "text-color", "#cbd5e1"],
  ["highway_name_other", "text-halo-color", "#0f172a"],
  ["highway_name_other", "text-halo-width", 1.2],
  ["highway_name_motorway", "text-color", "#f1f5f9"],
  ["highway_name_motorway", "text-halo-color", "#0f172a"],
  ["highway_name_motorway", "text-halo-width", 1.3],
  ["place_other", "text-color", "#cbd5e1"],
  ["place_other", "text-halo-color", "#0f172a"],
  ["place_suburb", "text-color", "#e2e8f0"],
  ["place_suburb", "text-halo-color", "#0f172a"],
  ["place_village", "text-color", "#e2e8f0"],
  ["place_village", "text-halo-color", "#0f172a"],
  ["place_town", "text-color", "#f1f5f9"],
  ["place_town", "text-halo-color", "#0f172a"],
  ["place_city", "text-color", "#f8fafc"],
  ["place_city", "text-halo-color", "#0f172a"],
  ["place_city_large", "text-color", "#ffffff"],
  ["place_city_large", "text-halo-color", "#0f172a"],
  ["place_state", "text-color", "#e2e8f0"],
  ["place_state", "text-halo-color", "#0f172a"],
  ["place_country_other", "text-color", "#e2e8f0"],
  ["place_country_other", "text-halo-color", "#0f172a"],
  ["place_country_minor", "text-color", "#e2e8f0"],
  ["place_country_minor", "text-halo-color", "#0f172a"],
  ["place_country_major", "text-color", "#f1f5f9"],
  ["place_country_major", "text-halo-color", "#0f172a"],
];

function applyDarkReadability(glMap) {
  for (const [layerId, property, value] of DARK_LAYER_PAINT_OVERRIDES) {
    if (glMap.getLayer(layerId)) {
      glMap.setPaintProperty(layerId, property, value);
    }
  }
}

function MapLibreBaseLayer({ styleUrl, onStyleLoad, onStyleError }) {
  const map = useMap();
  const glLayerRef = useRef(null);
  const currentStyleRef = useRef(null);
  const callbacksRef = useRef({ onStyleLoad, onStyleError });

  useEffect(() => {
    callbacksRef.current = { onStyleLoad, onStyleError };
  }, [onStyleLoad, onStyleError]);

  // Mount the MapLibre GL Leaflet layer once so switching styles never resets map view or overlays.
  useEffect(() => {
    const initialStyle = currentStyleRef.current || styleUrl;
    currentStyleRef.current = initialStyle;

    const attributionControl = map.attributionControl;
    if (attributionControl) {
      attributionControl.addAttribution(OPENFREEMAP_ATTRIBUTION);
    }

    const layer = maplibreGL({
      style: initialStyle,
      interactive: false,
      pane: "tilePane",
      attributionControl: {
        customAttribution: OPENFREEMAP_ATTRIBUTION,
      },
    });

    layer.addTo(map);
    glLayerRef.current = layer;

    const glMap = layer.getMaplibreMap();

    const handleLoad = () => {
      if (currentStyleRef.current === DARK_STYLE_URL) {
        applyDarkReadability(glMap);
      }
      callbacksRef.current.onStyleLoad?.(currentStyleRef.current);
    };

    const handleStyleLoad = () => {
      if (currentStyleRef.current === DARK_STYLE_URL) {
        applyDarkReadability(glMap);
      }
      callbacksRef.current.onStyleLoad?.(currentStyleRef.current);
    };

    const handleError = (event) => {
      callbacksRef.current.onStyleError?.(
        event?.error || new Error("Failed to load vector map style.")
      );
    };

    glMap.on("load", handleLoad);
    glMap.on("style.load", handleStyleLoad);
    glMap.on("error", handleError);

    return () => {
      glMap.off("load", handleLoad);
      glMap.off("style.load", handleStyleLoad);
      glMap.off("error", handleError);

      if (map.hasLayer(layer)) {
        map.removeLayer(layer);
      }

      if (attributionControl) {
        attributionControl.removeAttribution(OPENFREEMAP_ATTRIBUTION);
      }

      glLayerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map]);

  // Swap vector map style directly on the existing MapLibre map instance.
  useEffect(() => {
    const layer = glLayerRef.current;
    if (!layer || !styleUrl || currentStyleRef.current === styleUrl) {
      return;
    }

    const glMap = layer.getMaplibreMap();
    if (!glMap) return;

    currentStyleRef.current = styleUrl;
    glMap.setStyle(styleUrl);
  }, [styleUrl]);

  return null;
}

export default MapLibreBaseLayer;
