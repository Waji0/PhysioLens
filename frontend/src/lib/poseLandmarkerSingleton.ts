// src/lib/poseLandmarkerSingleton.ts
import { FilesetResolver, PoseLandmarker } from "@mediapipe/tasks-vision";

// Pinned to exact installed @mediapipe/tasks-vision version (1.0.1) for reproducibility.
export const MEDIAPIPE_WASM_URL =
  "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.0.1/wasm";

const POSE_MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task";

let landmarkerPromise: Promise<PoseLandmarker> | null = null;
let lastDetectTimestamp = 0;

export function getPoseLandmarker(): Promise<PoseLandmarker> {
  if (!landmarkerPromise) {
    landmarkerPromise = (async () => {
      const vision = await FilesetResolver.forVisionTasks(MEDIAPIPE_WASM_URL);
      const commonOptions = {
        runningMode: "VIDEO" as const,
        numPoses: 1,
        minPoseDetectionConfidence: 0.55,
        minPosePresenceConfidence: 0.55,
        minTrackingConfidence: 0.55,
      };
      try {
        return await PoseLandmarker.createFromOptions(vision, {
          ...commonOptions,
          baseOptions: {
            modelAssetPath: POSE_MODEL_URL,
            delegate: "GPU",
          },
        });
      } catch (gpuErr) {
        console.warn("[PoseLandmarker] GPU delegate failed, falling back to CPU:", gpuErr);
        return await PoseLandmarker.createFromOptions(vision, {
          ...commonOptions,
          baseOptions: {
            modelAssetPath: POSE_MODEL_URL,
            delegate: "CPU",
          },
        });
      }
    })().catch((err) => {
      landmarkerPromise = null;
      throw err;
    });
  }
  return landmarkerPromise;
}

export function preloadPoseLandmarker(): void {
  void getPoseLandmarker().catch(() => {
    // Best-effort background preload; WorkoutPlayer will retry on demand.
  });
}

export function nextDetectTimestamp(nowMs: number = performance.now()): number {
  const nextTs = nowMs > lastDetectTimestamp ? nowMs : lastDetectTimestamp + 1;
  lastDetectTimestamp = nextTs;
  return nextTs;
}
