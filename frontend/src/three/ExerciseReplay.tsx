// src/three/ExerciseReplay.tsx
import { useState } from "react";
import { Pause, Play, X } from "lucide-react";
import Coach3D, { type CoachExerciseType } from "./Coach3D";

export interface ReplayFrame {
  abduction: number;
  issues: string[];
  timestamp: number;
}

interface Props {
  frames: ReplayFrame[];
  side: "LEFT" | "RIGHT";
  exerciseType?: CoachExerciseType;
  onClose: () => void;
}

export default function ExerciseReplay({
  frames,
  side,
  exerciseType = "leg_raise",
  onClose,
}: Props) {
  const [isPlaying, setIsPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [frameIdx, setFrameIdx] = useState(0);

  const current = frames[frameIdx];
  const issues = current?.issues ?? [];

  const titleLabel =
    exerciseType === "squat"
      ? "Squat"
      : exerciseType === "bicep_curl"
        ? `Bicep Curl (${side} arm)`
        : `${side} leg`;
  const angleLabel =
    exerciseType === "squat"
      ? "Knee angle"
      : exerciseType === "bicep_curl"
        ? "Elbow angle"
        : "Raise angle";

  return (
    <div className="fixed inset-0 bg-black/95 z-50 flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between p-4 bg-gray-900 border-b border-gray-700">
        <h2 className="text-xl font-bold text-white">
          Correction Replay — {titleLabel}{" "}
          <span className="text-white/50 text-sm font-normal">
            (mirrored view, same side as your live camera)
          </span>
        </h2>
        <button
          onClick={onClose}
          className="px-4 py-2 rounded-md bg-red-600 text-white font-medium hover:bg-red-700 inline-flex items-center gap-1.5"
        >
          <X className="w-4 h-4" /> Close
        </button>
      </div>

      {/* 3D viewport + HUD */}
      <div className="flex-1 min-h-0 relative">
        <Coach3D
          mode="replay"
          exerciseType={exerciseType}
          replayAngles={frames.map((f) => f.abduction)}
          replayIssues={frames.map((f) => f.issues)}
          replaySide={side}
          isPlaying={isPlaying}
          speed={speed}
          onFrameIndex={setFrameIdx}
        />

        <div className="absolute top-4 left-4 space-y-2 pointer-events-none">
          <div className="bg-black/70 text-white px-4 py-2 rounded-lg text-sm">
            Frame {frames.length > 0 ? frameIdx + 1 : 0}/{frames.length} • {angleLabel}:{" "}
            <b>{Math.round(current?.abduction ?? 0)}°</b>
          </div>
          {issues.length > 0 ? (
            <div className="bg-red-600/95 text-white px-4 py-2 rounded-lg font-bold animate-pulse shadow-lg flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-white inline-block"></span>
              Bad Form: {issues.join(" + ")} — Red glow indicates fault
            </div>
          ) : (
            <div className="bg-green-600/90 text-white px-4 py-2 rounded-lg font-medium shadow-lg flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-white inline-block"></span>
              Good Rep Form: Clean movement (Green)
            </div>
          )}
        </div>
      </div>

      {/* Controls */}
      <div className="p-4 bg-gray-900 border-t border-gray-700 flex items-center justify-center gap-3 flex-wrap">
        <button
          onClick={() => setIsPlaying((p) => !p)}
          className="px-5 py-2 rounded-md bg-blue-600 text-white font-medium hover:bg-blue-700 inline-flex items-center gap-1.5"
        >
          {isPlaying ? (
            <>
              <Pause className="w-4 h-4" /> Pause
            </>
          ) : (
            <>
              <Play className="w-4 h-4" /> Play
            </>
          )}
        </button>
        <button
          onClick={() => setSpeed(0.4)}
          className={`px-5 py-2 rounded-md font-medium ${
            speed === 0.4
              ? "bg-purple-600 text-white"
              : "bg-gray-700 text-gray-200 hover:bg-gray-600"
          }`}
        >
          0.4x Slow-mo
        </button>
        <button
          onClick={() => setSpeed(1)}
          className={`px-5 py-2 rounded-md font-medium ${
            speed === 1
              ? "bg-purple-600 text-white"
              : "bg-gray-700 text-gray-200 hover:bg-gray-600"
          }`}
        >
          1x
        </button>
        <div className="flex items-center gap-3 text-xs font-semibold ml-2 text-white/80">
          <span className="flex items-center gap-1 text-green-400">
            <span className="w-2 h-2 rounded-full bg-green-500 inline-block"></span>
            Green = Good Rep (Clean)
          </span>
          <span className="flex items-center gap-1 text-red-400">
            <span className="w-2 h-2 rounded-full bg-red-500 inline-block"></span>
            Red = Bad Rep (Fault)
          </span>
        </div>
      </div>
    </div>
  );
}
