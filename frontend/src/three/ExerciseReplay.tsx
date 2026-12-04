// // src/three/ExerciseReplay.tsx
// // import { useRef, useState, useEffect } from 'react';
// import { useState } from 'react';
// import { Canvas, useFrame } from '@react-three/fiber';
// import { OrbitControls, Html } from '@react-three/drei';
// import * as THREE from 'three';
// import { Button } from '@/components/ui';

// interface FrameData {
//   landmarks: Array<{ x: number; y: number; z: number }>;
//   timestamp: number;
//   issues?: string[];
// }

// interface ExerciseReplayProps {
//   frames: FrameData[];
//   mistakeJoints: string[];
//   onClose: () => void;
// }

// function ReplaySkeleton({ 
//   frame, 
//   mistakeJoints 
// }: { 
//   frame: FrameData | null; 
//   mistakeJoints: string[];
// }) {
//   if (!frame) return null;
  
//   const { landmarks } = frame;
  
//   // Map MediaPipe landmark indices to body parts
//   // Based on MediaPipe pose landmarks: https://google.github.io/mediapipe/solutions/pose
//   const landmarkMap = {
//     nose: landmarks[0],
//     left_shoulder: landmarks[11],
//     right_shoulder: landmarks[12],
//     left_elbow: landmarks[13],
//     right_elbow: landmarks[14],
//     left_wrist: landmarks[15],
//     right_wrist: landmarks[16],
//     left_hip: landmarks[23],
//     right_hip: landmarks[24],
//     left_knee: landmarks[25],
//     right_knee: landmarks[26],
//     left_ankle: landmarks[27],
//     right_ankle: landmarks[28],
//   };
  
//   // Convert normalized coordinates (0-1) to 3D space
//   // MediaPipe: x, y are normalized, z is relative depth
//   const to3D = (lm: any) => {
//     if (!lm) return [0, 0, 0];
//     return [
//       (lm.x - 0.5) * 3, // Center at 0, scale to -1.5 to 1.5
//       (0.5 - lm.y) * 3, // Flip y, scale
//       lm.z * 2, // Depth
//     ] as [number, number, number];
//   };
  
//   // Create skeleton bones (connections between landmarks)
//   const bones = [
//     { from: 'left_shoulder', to: 'left_elbow', name: 'left_upper_arm' },
//     { from: 'left_elbow', to: 'left_wrist', name: 'left_forearm' },
//     { from: 'right_shoulder', to: 'right_elbow', name: 'right_upper_arm' },
//     { from: 'right_elbow', to: 'right_wrist', name: 'right_forearm' },
//     { from: 'left_shoulder', to: 'left_hip', name: 'left_torso' },
//     { from: 'right_shoulder', to: 'right_hip', name: 'right_torso' },
//     { from: 'left_hip', to: 'right_hip', name: 'hips' },
//     { from: 'left_hip', to: 'left_knee', name: 'left_thigh' },
//     { from: 'left_knee', to: 'left_ankle', name: 'left_shin' },
//     { from: 'right_hip', to: 'right_knee', name: 'right_thigh' },
//     { from: 'right_knee', to: 'right_ankle', name: 'right_shin' },
//   ];
  
//   return (
//     <group>
//       {/* Draw joints as spheres */}
//       {Object.entries(landmarkMap).map(([name, lm]) => {
//         const pos = to3D(lm);
//         const isMistake = mistakeJoints.some(joint => name.includes(joint));
        
//         return (
//           <mesh key={name} position={pos}>
//             <sphereGeometry args={[0.05, 16, 16]} />
//             <meshStandardMaterial 
//               color={isMistake ? '#ef4444' : '#3b82f6'}
//               emissive={isMistake ? '#ef4444' : '#000000'}
//               emissiveIntensity={isMistake ? 0.8 : 0}
//             />
//           </mesh>
//         );
//       })}
      
//       {/* Draw bones as cylinders */}
//       {bones.map((bone) => {
//         const from = landmarkMap[bone.from as keyof typeof landmarkMap];
//         const to = landmarkMap[bone.to as keyof typeof landmarkMap];
        
//         if (!from || !to) return null;
        
//         const fromPos = to3D(from);
//         const toPos = to3D(to);
        
//         // Calculate bone position and rotation
//         const midX = (fromPos[0] + toPos[0]) / 2;
//         const midY = (fromPos[1] + toPos[1]) / 2;
//         const midZ = (fromPos[2] + toPos[2]) / 2;
        
//         const dx = toPos[0] - fromPos[0];
//         const dy = toPos[1] - fromPos[1];
//         const dz = toPos[2] - fromPos[2];
//         const length = Math.sqrt(dx * dx + dy * dy + dz * dz);
        
//         // Direction vector
//         const dir = new THREE.Vector3(dx, dy, dz).normalize();
//         const up = new THREE.Vector3(0, 1, 0);
//         const quat = new THREE.Quaternion().setFromUnitVectors(up, dir);
//         const euler = new THREE.Euler().setFromQuaternion(quat);
        
//         const isMistake = mistakeJoints.some(joint => bone.name.includes(joint));
        
//         return (
//           <mesh 
//             key={bone.name}
//             position={[midX, midY, midZ]}
//             rotation={[euler.x, euler.y, euler.z]}
//           >
//             <cylinderGeometry args={[0.02, 0.02, length, 8]} />
//             <meshStandardMaterial 
//               color={isMistake ? '#ef4444' : '#60a5fa'}
//               emissive={isMistake ? '#ef4444' : '#000000'}
//               emissiveIntensity={isMistake ? 0.5 : 0}
//             />
//           </mesh>
//         );
//       })}
      
//       {/* Mistake label */}
//       {frame.issues && frame.issues.length > 0 && (
//         <Html position={[0, 2.5, 0]} center>
//           <div className="bg-red-500 text-white px-4 py-2 rounded-lg font-bold text-lg shadow-lg">
//             {frame.issues.join(', ')}
//           </div>
//         </Html>
//       )}
//     </group>
//   );
// }

// function ReplayAnimation({ 
//   frames, 
//   mistakeJoints,
//   isPlaying,
// //   playbackSpeed,
// }: { 
//   frames: FrameData[]; 
//   mistakeJoints: string[];
//   isPlaying: boolean;
//   playbackSpeed: number;
// }) {
//   const [currentIndex, setCurrentIndex] = useState(0);
  
// //   useFrame((state, delta) => {
//    useFrame((_state, _delta) => {
//     if (isPlaying && frames.length > 0) {
//       setCurrentIndex((prev) => (prev + 1) % frames.length);
//     }
//   });
  
//   const currentFrame = frames[currentIndex] || null;
  
//   return <ReplaySkeleton frame={currentFrame} mistakeJoints={mistakeJoints} />;
// }

// export default function ExerciseReplay({ 
//   frames, 
//   mistakeJoints,
//   onClose 
// }: ExerciseReplayProps) {
//   const [isPlaying, setIsPlaying] = useState(true);
//   const [playbackSpeed, setPlaybackSpeed] = useState(1);
  
//   return (
//     <div className="fixed inset-0 bg-black/90 z-50 flex flex-col">
//       <div className="flex items-center justify-between p-4 bg-gray-900 border-b border-gray-700">
//         <h2 className="text-xl font-bold text-white">
//           Exercise Replay - Correction Mode
//         </h2>
//         <Button
//           onClick={onClose}
//           variant="outline"
//           className="!text-white !border-white"
//         >
//           Close
//         </Button>
//       </div>

//       <div className="flex-1 relative">
//         <Canvas
//           camera={{ position: [0, 1.5, 4], fov: 50 }}
//           style={{ background: "#111827" }}
//           gl={{
//             preserveDrawingBuffer: true,
//             powerPreference: "high-performance",
//             antialias: true,
//             alpha: false,
//           }}
//         >
//           <ambientLight intensity={0.5} />
//           <directionalLight position={[5, 5, 5]} intensity={0.8} />
//           <directionalLight position={[-5, 5, -5]} intensity={0.3} />

//           <ReplayAnimation
//             frames={frames}
//             mistakeJoints={mistakeJoints}
//             isPlaying={isPlaying}
//             playbackSpeed={playbackSpeed}
//           />

//           <OrbitControls
//             enablePan={false}
//             enableZoom={true}
//             minDistance={2}
//             maxDistance={6}
//           />
//         </Canvas>
//       </div>

//       <div className="p-4 bg-gray-900 border-t border-gray-700 flex items-center justify-center gap-4">
//         <Button
//           onClick={() => setIsPlaying(!isPlaying)}
//           variant="outline"
//           className="!text-white !border-white"
//         >
//           {isPlaying ? "⏸ Pause" : "▶ Play"}
//         </Button>

//         <Button
//           onClick={() => setPlaybackSpeed(0.5)}
//           variant="outline"
//           className={`!text-white !border-white ${playbackSpeed === 0.5 ? "!bg-blue-600" : ""}`}
//         >
//           0.5x (Slow-mo)
//         </Button>

//         <Button
//           onClick={() => setPlaybackSpeed(1)}
//           variant="outline"
//           className={`!text-white !border-white ${playbackSpeed === 1 ? "!bg-blue-600" : ""}`}
//         >
//           1x
//         </Button>

//         <div className="text-white text-sm ml-4">
//           Mistakes highlighted in{" "}
//           <span className="text-red-500 font-bold">RED</span>
//         </div>
//       </div>
//     </div>
//   );
// }








// // src/three/ExerciseReplay.tsx
// import { useState } from "react";
// import { Button } from "@/components/ui";
// import Coach3D from "./Coach3D";

// export interface ReplayFrame {
//   abduction: number;
//   issues: string[];
//   timestamp: number;
// }

// interface Props {
//   frames: ReplayFrame[];
//   side: "LEFT" | "RIGHT";
//   onClose: () => void;
// }

// export default function ExerciseReplay({ frames, side, onClose }: Props) {
//   const [isPlaying, setIsPlaying] = useState(true);
//   const [speed, setSpeed] = useState(1);

//   return (
//     <div className="fixed inset-0 bg-black/95 z-50 flex flex-col">
//       <div className="flex items-center justify-between p-4 bg-gray-900 border-b border-gray-700">
//         <h2 className="text-xl font-bold text-white">
//           Correction Replay — {side} leg (your actual movement)
//         </h2>
//         <Button onClick={onClose} variant="outline" className="!text-white !border-white">Close</Button>
//       </div>

//       <div className="flex-1 min-h-0">
//         <Coach3D
//           mode="replay"
//           replayAngles={frames.map((f) => f.abduction)}
//           replayIssues={frames.map((f) => f.issues)}
//           replaySide={side}
//           isPlaying={isPlaying}
//           speed={speed}
//         />
//       </div>

//       <div className="p-4 bg-gray-900 border-t border-gray-700 flex items-center justify-center gap-3 flex-wrap">
//         <Button onClick={() => setIsPlaying(!isPlaying)} variant="outline" className="!text-white !border-white">
//           {isPlaying ? "⏸ Pause" : "▶ Play"}
//         </Button>
//         <Button onClick={() => setSpeed(0.4)} variant="outline"
//           className={`!text-white !border-white ${speed === 0.4 ? "!bg-blue-600" : ""}`}>
//           0.4× Slow-mo
//         </Button>
//         <Button onClick={() => setSpeed(1)} variant="outline"
//           className={`!text-white !border-white ${speed === 1 ? "!bg-blue-600" : ""}`}>
//           1×
//         </Button>
//         <span className="text-white/80 text-sm ml-2">
//           🔴 Red glow = <b>KNEE_BENT</b> (knee) / <b>SHALLOW</b> (hip/thigh) at that exact moment
//         </span>
//       </div>
//     </div>
//   );
// }










// src/three/ExerciseReplay.tsx
import { useState } from "react";
import Coach3D from "./Coach3D";

export interface ReplayFrame {
  abduction: number;
  issues: string[];
  timestamp: number;
}

interface Props {
  frames: ReplayFrame[];
  side: "LEFT" | "RIGHT";
  onClose: () => void;
}

export default function ExerciseReplay({ frames, side, onClose }: Props) {
  const [isPlaying, setIsPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [frameIdx, setFrameIdx] = useState(0);

  const current = frames[frameIdx];
  const issues = current?.issues ?? [];

  return (
    <div className="fixed inset-0 bg-black/95 z-50 flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between p-4 bg-gray-900 border-b border-gray-700">
        <h2 className="text-xl font-bold text-white">
          Correction Replay — {side} leg <span className="text-white/50 text-sm">(mirrored view, same side as your live camera)</span>
        </h2>
        <button onClick={onClose} className="px-4 py-2 rounded-md bg-red-600 text-white font-medium hover:bg-red-700">
          ✕ Close
        </button>
      </div>

      {/* 3D viewport + HUD */}
      <div className="flex-1 min-h-0 relative">
        <Coach3D
          mode="replay"
          replayAngles={frames.map((f) => f.abduction)}
          replayIssues={frames.map((f) => f.issues)}
          replaySide={side}
          isPlaying={isPlaying}
          speed={speed}
          onFrameIndex={setFrameIdx}
        />

        <div className="absolute top-4 left-4 space-y-2 pointer-events-none">
          <div className="bg-black/70 text-white px-4 py-2 rounded-lg text-sm">
            Frame {frameIdx + 1}/{frames.length} • Raise angle: <b>{Math.round(current?.abduction ?? 0)}°</b>
          </div>
          {issues.length > 0 ? (
            <div className="bg-red-600/95 text-white px-4 py-2 rounded-lg font-bold animate-pulse shadow-lg flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-white inline-block"></span>
              ✗ Bad Form: {issues.join(" + ")} — Red glow indicates fault
            </div>
          ) : (
            <div className="bg-green-600/90 text-white px-4 py-2 rounded-lg font-medium shadow-lg flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-white inline-block"></span>
              ✓ Good Rep Form: Clean movement (Green)
            </div>
          )}
        </div>
      </div>

      {/* Controls — plain buttons, guaranteed visible */}
      <div className="p-4 bg-gray-900 border-t border-gray-700 flex items-center justify-center gap-3 flex-wrap">
        <button
          onClick={() => setIsPlaying((p) => !p)}
          className="px-5 py-2 rounded-md bg-blue-600 text-white font-medium hover:bg-blue-700"
        >
          {isPlaying ? "⏸ Pause" : "▶ Play"}
        </button>
        <button
          onClick={() => setSpeed(0.4)}
          className={`px-5 py-2 rounded-md font-medium ${speed === 0.4 ? "bg-purple-600 text-white" : "bg-gray-700 text-gray-200 hover:bg-gray-600"}`}
        >
          0.4× Slow-mo
        </button>
        <button
          onClick={() => setSpeed(1)}
          className={`px-5 py-2 rounded-md font-medium ${speed === 1 ? "bg-purple-600 text-white" : "bg-gray-700 text-gray-200 hover:bg-gray-600"}`}
        >
          1×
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