// lovable-skill: expo-backend-api@14. Generated from src/routes/api/public/ by `bun run gen:api`; do not edit.
import { api, setTokenProvider } from "./lovable-api";
import { getAccessToken } from "./api-auth";

export { ApiError } from "./lovable-api";

setTokenProvider(getAccessToken);

export interface ComputeRoadRouteInput {
  /**
   * @minItems 2
   * @maxItems 12
   */
  stops: {
    lat: number;
    lng: number;
  }[];
}
export interface ComputeRoadRouteOutput {
  distanceMeters: number;
  durationSeconds: number;
  polyline: string;
  legs: {
    distanceMeters: number;
    durationSeconds: number;
    steps: {
      instruction: string;
      maneuver: string;
      distanceMeters: number;
    }[];
  }[];
}
/** Road route and turn directions through the stops in order */
export function computeRoadRoute(input: ComputeRoadRouteInput): Promise<ComputeRoadRouteOutput> {
  return api.post<ComputeRoadRouteOutput>(`/api/public/road-route`, input);
}

export interface DeleteAccountOutput {
  deleted: boolean;
}
/** Permanently delete the signed-in person's account */
export function deleteAccount(): Promise<DeleteAccountOutput> {
  return api.delete<DeleteAccountOutput>(`/api/public/account`);
}

export interface GetMapConfigOutput {
  browserKey: string | null;
  trackingId: string | null;
}
/** What a web page needs to show a Google map */
export function getMapConfig(): Promise<GetMapConfigOutput> {
  return api.get<GetMapConfigOutput>(`/api/public/map-config`);
}
