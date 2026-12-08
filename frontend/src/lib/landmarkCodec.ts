// src/lib/landmarkCodec.ts
export const LANDMARK_DECIMALS = 7;

const SCALE = 10 ** LANDMARK_DECIMALS;

export type CompactLandmark = [number, number, number, number];
export type CompactFrame = CompactLandmark[];

interface LandmarkLike {
  x: number;
  y: number;
  z: number;
  visibility?: number;
}

const roundCoord = (n: number): number => Math.round(n * SCALE) / SCALE;

export function encodeFrame(landmarks: readonly LandmarkLike[]): CompactFrame {
  return landmarks.map((p) => [
    roundCoord(p.x),
    roundCoord(p.y),
    roundCoord(p.z),
    roundCoord(p.visibility ?? 0),
  ]);
}
