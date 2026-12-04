// // src/three/Coach3D.tsx
// // import { useRef, useMemo, useEffect } from 'react';
// import { useRef } from 'react';
// import { Canvas, useFrame } from '@react-three/fiber';
// import { OrbitControls } from '@react-three/drei';
// // import * as THREE from 'three';

// // Simplified skeleton structure for side leg raise
// interface SkeletonPart {
//   name: string;
//   position: [number, number, number];
//   rotation: [number, number, number];
//   size: [number, number, number];
//   color: string;
// }

// interface Coach3DProps {
//   exercise: 'side_leg_raise' | 'squat' | 'shoulder_flexion';
//   mode: 'demonstration' | 'correction';
//   repCount?: number;
//   mistakeJoints?: string[]; // Joints to highlight in red during correction
//   onRepComplete?: () => void;
// }

// function HumanSkeleton({ mode, mistakeJoints = [], time }: { 
//   mode: string; 
//   mistakeJoints: string[]; 
//   time: number 
// }) {
//   // Calculate animation based on time (2 seconds per rep cycle)
//   const cycleProgress = (time % 2) / 2; // 0 to 1
  
//   // Side leg raise animation: leg swings from 0° to 45° and back
//   const legAngle = Math.sin(cycleProgress * Math.PI) * 45;
  
//   // Convert degrees to radians
//   const legRad = (legAngle * Math.PI) / 180;
  
//   // Define skeleton parts
//   const parts: SkeletonPart[] = [
//     // Torso
//     { name: 'torso', position: [0, 1.2, 0], rotation: [0, 0, 0], size: [0.3, 0.6, 0.2], color: '#3b82f6' },
    
//     // Head
//     { name: 'head', position: [0, 1.7, 0], rotation: [0, 0, 0], size: [0.2, 0.2, 0.2], color: '#60a5fa' },
    
//     // Left leg (stationary)
//     { name: 'left_thigh', position: [-0.15, 0.6, 0], rotation: [0, 0, 0], size: [0.15, 0.5, 0.15], color: '#10b981' },
//     { name: 'left_shin', position: [-0.15, 0.1, 0], rotation: [0, 0, 0], size: [0.12, 0.5, 0.12], color: '#10b981' },
    
//     // Right leg (animated - side leg raise)
//     { name: 'right_thigh', position: [0.15, 0.6, 0], rotation: [0, 0, legRad], size: [0.15, 0.5, 0.15], color: '#10b981' },
//     { name: 'right_shin', position: [0.15 + Math.sin(legRad) * 0.4, 0.1 + Math.cos(legRad) * 0.4, 0], 
//       rotation: [0, 0, legRad], size: [0.12, 0.5, 0.12], color: '#10b981' },
    
//     // Arms (hanging naturally)
//     { name: 'left_arm', position: [-0.3, 1.0, 0], rotation: [0, 0, 0.1], size: [0.1, 0.6, 0.1], color: '#f59e0b' },
//     { name: 'right_arm', position: [0.3, 1.0, 0], rotation: [0, 0, -0.1], size: [0.1, 0.6, 0.1], color: '#f59e0b' },
//   ];
  
//   return (
//     <group>
//       {parts.map((part) => {
//         // Check if this part should be highlighted as a mistake
//         const isMistake = mistakeJoints.some(joint => part.name.includes(joint));
//         const color = isMistake ? '#ef4444' : part.color;
//         const emissive = isMistake ? '#ef4444' : '#000000';
//         const emissiveIntensity = isMistake ? (mode === 'correction' ? 0.5 : 0) : 0;
        
//         return (
//           <mesh
//             key={part.name}
//             position={part.position}
//             rotation={part.rotation}
//           >
//             <boxGeometry args={part.size} />
//             <meshStandardMaterial 
//               color={color}
//               emissive={emissive}
//               emissiveIntensity={emissiveIntensity}
//             />
//           </mesh>
//         );
//       })}
      
//       {/* Ground plane */}
//       <mesh position={[0, -0.15, 0]} rotation={[-Math.PI / 2, 0, 0]}>
//         <planeGeometry args={[3, 3]} />
//         <meshStandardMaterial color="#1f2937" opacity={0.3} transparent />
//       </mesh>
//     </group>
//   );
// }

// function AnimatedCoach({ mode, mistakeJoints }: { mode: string; mistakeJoints: string[] }) {
//   const timeRef = useRef(0);
  
// //   useFrame((state, delta) => {
// useFrame((_, delta) => {
//     timeRef.current += delta;
//   });
  
//   return <HumanSkeleton mode={mode} mistakeJoints={mistakeJoints} time={timeRef.current} />;
// }

// export default function Coach3D({ 
// //   exercise, 
//   mode, 
//   mistakeJoints = [],
// }: Coach3DProps) {
//   return (
//     // In the Canvas component, add gl prop:
//     <Canvas
//       camera={{ position: [0, 1.5, 4], fov: 50 }}
//       style={{ background: "#f3f4f6" }}
//       gl={{
//         preserveDrawingBuffer: true,
//         powerPreference: "high-performance",
//         antialias: true,
//         alpha: false,
//       }}
//     >
//       <ambientLight intensity={0.6} />
//       <directionalLight position={[5, 5, 5]} intensity={0.8} />
//       <directionalLight position={[-5, 5, -5]} intensity={0.3} />

//       <AnimatedCoach mode={mode} mistakeJoints={mistakeJoints} />

//       <OrbitControls
//         enablePan={false}
//         enableZoom={mode === "demonstration"}
//         minDistance={2}
//         maxDistance={6}
//       />
//     </Canvas>
//   );
// }



// // src/three/Coach3D.tsx
// import { Suspense, useMemo, useRef } from "react";
// import { Canvas, useFrame } from "@react-three/fiber";
// import { OrbitControls, useFBX } from "@react-three/drei";
// import * as THREE from "three";

// interface Coach3DProps {
//   mode?: "demo" | "replay";
//   replayAngles?: number[];      // per-frame abduction angle (deg) from patient session
//   replayIssues?: string[][];    // per-frame issue codes (SHALLOW / KNEE_BENT)
//   replaySide?: "LEFT" | "RIGHT";
//   isPlaying?: boolean;
//   speed?: number;
// }

// // Mixamo bone-name candidates (same idea as Threejs-demo config.js BONE_NAME_CANDIDATES)
// const CANDIDATES: Record<string, string[]> = {
//   hips: ["mixamorighips", "hips"],
//   spine: ["mixamorigspine2", "spine2", "mixamorigspine1", "spine1", "mixamorigspine", "spine"],
//   leftUpLeg: ["mixamorigleftupleg", "leftupleg"],
//   leftLeg: ["mixamorigleftleg", "leftleg"],
//   rightUpLeg: ["mixamorigrightupleg", "rightupleg"],
//   rightLeg: ["mixamorigrightleg", "rightleg"],
// };

// const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

// function findBone(root: THREE.Object3D, keys: string[]): THREE.Bone | null {
//   let found: THREE.Bone | null = null;
//   root.traverse((o) => {
//     const b = o as THREE.Bone;
//     if (found || !b.isBone) return;
//     const n = norm(b.name);
//     if (keys.some((k) => n.endsWith(k))) found = b;
//   });
//   return found;
// }

// function GlowMarker({ bone, stateRef, side, code }: {
//   bone?: THREE.Bone;
//   stateRef: React.MutableRefObject<{ side: string; issues: string[] }>;
//   side: "LEFT" | "RIGHT";
//   code: string;
// }) {
//   const ref = useRef<THREE.Mesh>(null);

//   useFrame(({ clock }) => {
//     const m = ref.current;
//     if (!m) return;
//     const active = stateRef.current.side === side && stateRef.current.issues.includes(code);
//     m.visible = active;
//     if (active) m.scale.setScalar(1 + Math.sin(clock.elapsedTime * 10) * 0.3);
//   });

//   if (!bone) return null;
//   return (
//     <mesh
//       ref={(m: any) => {
//         if (m && m.parent !== bone) bone.add(m);
//         (ref as any).current = m;
//       }}
//       visible={false}
//     >
//       <sphereGeometry args={[0.08, 16, 16]} />
//       <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={1.5} transparent opacity={0.85} />
//     </mesh>
//   );
// }

// function YBotRig(props: Required<Pick<Coach3DProps, "mode">> & Coach3DProps) {
//   const { mode, replayAngles, replayIssues, replaySide, isPlaying = true, speed = 1 } = props;
//   const fbx = useFBX("/models/character.fbx");

//   const rig = useMemo(() => {
//     const size = new THREE.Box3().setFromObject(fbx).getSize(new THREE.Vector3());
//     fbx.scale.setScalar(1.8 / Math.max(size.y, 0.01));
//     fbx.updateMatrixWorld(true);

//     const bones: Record<string, THREE.Bone> = {};
//     for (const [key, cands] of Object.entries(CANDIDATES)) {
//       const b = findBone(fbx, cands);
//       if (b) bones[key] = b;
//     }

//     const rest: Record<string, { localQuat: THREE.Quaternion; parentWorldQuat: THREE.Quaternion; sign: number }> = {};
//     for (const [key, b] of Object.entries(bones)) {
//       const wp = b.getWorldPosition(new THREE.Vector3());
//       const sideSign = key.startsWith("left") ? 1 : key.startsWith("right") ? -1 : 0;
//       rest[key] = {
//         localQuat: b.quaternion.clone(),
//         parentWorldQuat: b.parent ? b.parent.getWorldQuaternion(new THREE.Quaternion()) : new THREE.Quaternion(),
//         sign: sideSign * (Math.sign(wp.x) || sideSign || 1),
//       };
//     }
//     return { bones, rest };
//   }, [fbx]);

//   const live = useRef<{ side: "LEFT" | "RIGHT"; issues: string[] }>({ side: "RIGHT", issues: [] });
//   const clock = useRef(0);

//   const AXIS = useMemo(() => new THREE.Vector3(0, 0, 1), []);
//   const qR = useMemo(() => new THREE.Quaternion(), []);
//   const qT = useMemo(() => new THREE.Quaternion(), []);

//   useFrame((_, delta) => {
//     if (!isPlaying) return;
//     clock.current += delta * speed;

//     let thetaDeg = 0;
//     let side: "LEFT" | "RIGHT" = replaySide ?? "RIGHT";
//     let issues: string[] = [];

//     if (mode === "demo") {
//       const cycle = (clock.current % 3) / 3;          // 3s per ideal rep
//       thetaDeg = Math.sin(cycle * Math.PI) * 45;      // 0 → 45° → 0
//       side = "RIGHT";
//     } else if (replayAngles && replayAngles.length > 0) {
//       const idx = Math.floor(clock.current * 10) % replayAngles.length; // frames stored ~10fps
//       thetaDeg = replayAngles[idx] ?? 0;
//       issues = replayIssues?.[idx] ?? [];
//       side = replaySide ?? "RIGHT";
//     }

//     live.current = { side, issues };

//     const theta = THREE.MathUtils.degToRad(thetaDeg);
//     const upKey = side === "LEFT" ? "leftUpLeg" : "rightUpLeg";
//     const otherKey = side === "LEFT" ? "rightUpLeg" : "leftUpLeg";

//     const aim = (key: string, angle: number, factor = 1) => {
//       const b = rig.bones[key];
//       const r = rig.rest[key];
//       if (!b || !r) return;
//       const sign = (key === "spine") ? 1 : r.sign;
//       qR.setFromAxisAngle(AXIS, sign * angle * factor);
//       qT.copy(r.parentWorldQuat).invert().multiply(qR).multiply(r.parentWorldQuat).multiply(r.localQuat);
//       b.quaternion.copy(qT);
//     };

//     aim(upKey, theta);
//     aim("spine", theta, -0.25); // natural counter-lean
//     if (rig.bones[otherKey] && rig.rest[otherKey]) {
//       rig.bones[otherKey].quaternion.copy(rig.rest[otherKey].localQuat);
//     }
//   });

//   return (
//     <group>
//       <primitive object={fbx} />
//       <GlowMarker bone={rig.bones.leftLeg} stateRef={live} side="LEFT" code="KNEE_BENT" />
//       <GlowMarker bone={rig.bones.rightLeg} stateRef={live} side="RIGHT" code="KNEE_BENT" />
//       <GlowMarker bone={rig.bones.leftUpLeg} stateRef={live} side="LEFT" code="SHALLOW" />
//       <GlowMarker bone={rig.bones.rightUpLeg} stateRef={live} side="RIGHT" code="SHALLOW" />
//     </group>
//   );
// }

// export default function Coach3D(props: Coach3DProps) {
//   return (
//     <Canvas
//       camera={{ position: [0, 1, 3.6], fov: 45 }}
//       gl={{ antialias: true, alpha: false, powerPreference: "high-performance" }}
//       style={{ background: "#0b1220" }}
//     >
//       <ambientLight intensity={0.7} />
//       <directionalLight position={[3, 5, 4]} intensity={1.1} />
//       <directionalLight position={[-3, 3, -3]} intensity={0.4} />
//       <Suspense fallback={null}>
//         <YBotRig mode={props.mode ?? "demo"} {...props} />
//       </Suspense>
//       <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}>
//         <planeGeometry args={[8, 8]} />
//         <meshStandardMaterial color="#111827" />
//       </mesh>
//       <OrbitControls enablePan={false} minDistance={1.5} maxDistance={7} target={[0, 0.9, 0]} />
//     </Canvas>
//   );
// }



// // src/three/Coach3D.tsx
// import { Suspense, useMemo, useRef } from "react";
// import { Canvas, useFrame } from "@react-three/fiber";
// import { OrbitControls, useFBX } from "@react-three/drei";
// import * as THREE from "three";

// interface Coach3DProps {
//   mode?: "demo" | "replay";
//   replayAngles?: number[];
//   replayIssues?: string[][];
//   replaySide?: "LEFT" | "RIGHT";
//   isPlaying?: boolean;
//   speed?: number;
//   mirror?: boolean; // default true → coach leg moves on same SCREEN side as mirrored webcam
// }

// const CANDIDATES: Record<string, string[]> = {
//   hips: ["mixamorighips", "hips"],
//   spine: ["mixamorigspine2", "spine2", "mixamorigspine1", "spine1", "mixamorigspine", "spine"],
//   leftUpLeg: ["mixamorigleftupleg", "leftupleg"],
//   leftLeg: ["mixamorigleftleg", "leftleg"],
//   rightUpLeg: ["mixamorigrightupleg", "rightupleg"],
//   rightLeg: ["mixamorigrightleg", "rightleg"],
// };

// const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

// function findBone(root: THREE.Object3D, keys: string[]): THREE.Bone | null {
//   let found: THREE.Bone | null = null;
//   root.traverse((o) => {
//     const b = o as THREE.Bone;
//     if (found || !b.isBone) return;
//     const n = norm(b.name);
//     if (keys.some((k) => n.endsWith(k))) found = b;
//   });
//   return found;
// }

// interface LiveState {
//   activeUp: string;   // bone key of raised leg
//   activeKnee: string; // bone key of raised knee
//   issues: string[];
// }

// function GlowMarker({ bone, stateRef, matchKey, field, code }: {
//   bone?: THREE.Bone;
//   stateRef: React.MutableRefObject<LiveState>;
//   matchKey: string;
//   field: "activeUp" | "activeKnee";
//   code: string;
// }) {
//   const ref = useRef<THREE.Mesh>(null);

//   useFrame(({ clock }) => {
//     const m = ref.current;
//     if (!m) return;
//     const active = stateRef.current[field] === matchKey && stateRef.current.issues.includes(code);
//     m.visible = active;
//     if (active) m.scale.setScalar(1 + Math.sin(clock.elapsedTime * 10) * 0.3);
//   });

//   if (!bone) return null;
//   return (
//     <mesh
//       ref={(m: any) => {
//         if (m && m.parent !== bone) bone.add(m);
//         (ref as any).current = m;
//       }}
//       visible={false}
//     >
//       <sphereGeometry args={[0.08, 16, 16]} />
//       <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={1.5} transparent opacity={0.85} />
//     </mesh>
//   );
// }

// function YBotRig(props: Required<Pick<Coach3DProps, "mode">> & Coach3DProps) {
//   const { mode, replayAngles, replayIssues, replaySide, isPlaying = true, speed = 1, mirror = true } = props;
//   const fbx = useFBX("/models/character.fbx");

//   const rig = useMemo(() => {
//     const size = new THREE.Box3().setFromObject(fbx).getSize(new THREE.Vector3());
//     fbx.scale.setScalar(1.8 / Math.max(size.y, 0.01));
//     fbx.updateMatrixWorld(true);

//     const bones: Record<string, THREE.Bone> = {};
//     for (const [key, cands] of Object.entries(CANDIDATES)) {
//       const b = findBone(fbx, cands);
//       if (b) bones[key] = b;
//     }

//     const rest: Record<string, { localQuat: THREE.Quaternion; parentWorldQuat: THREE.Quaternion; sign: number }> = {};
//     for (const [key, b] of Object.entries(bones)) {
//       const wp = b.getWorldPosition(new THREE.Vector3());
//       // FIX: outward direction = actual world-X side of the hip (no double negation)
//       const sign =
//         Math.sign(wp.x) ||
//         (key.startsWith("left") ? 1 : key.startsWith("right") ? -1 : 1);
//       rest[key] = {
//         localQuat: b.quaternion.clone(),
//         parentWorldQuat: b.parent ? b.parent.getWorldQuaternion(new THREE.Quaternion()) : new THREE.Quaternion(),
//         sign,
//       };
//     }
//     return { bones, rest };
//   }, [fbx]);

//   const live = useRef<LiveState>({ activeUp: "rightUpLeg", activeKnee: "rightLeg", issues: [] });
//   const clock = useRef(0);

//   const AXIS = useMemo(() => new THREE.Vector3(0, 0, 1), []);
//   const qR = useMemo(() => new THREE.Quaternion(), []);
//   const qT = useMemo(() => new THREE.Quaternion(), []);

//   useFrame((_, delta) => {
//     if (!isPlaying) return;
//     clock.current += delta * speed;

//     let thetaDeg = 0;
//     let side: "LEFT" | "RIGHT" = replaySide ?? "RIGHT";
//     let issues: string[] = [];

//     if (mode === "demo") {
//       const cycle = (clock.current % 3) / 3;
//       thetaDeg = Math.sin(cycle * Math.PI) * 45;
//       side = "RIGHT";
//     } else if (replayAngles && replayAngles.length > 0) {
//       const idx = Math.floor(clock.current * 10) % replayAngles.length;
//       thetaDeg = replayAngles[idx] ?? 0;
//       issues = replayIssues?.[idx] ?? [];
//     }

//     thetaDeg = Math.max(0, thetaDeg);
//     const theta = THREE.MathUtils.degToRad(thetaDeg);

//     // Mirror mapping: patient/mirror screen side ↔ bone whose outward swing appears on that side
//     const upKey = mirror
//       ? side === "LEFT" ? "rightUpLeg" : "leftUpLeg"
//       : side === "LEFT" ? "leftUpLeg" : "rightUpLeg";
//     const kneeKey = upKey === "leftUpLeg" ? "leftLeg" : "rightLeg";
//     const otherUpKey = upKey === "leftUpLeg" ? "rightUpLeg" : "leftUpLeg";

//     live.current = { activeUp: upKey, activeKnee: kneeKey, issues };

//     const aim = (key: string, angle: number, sign: number) => {
//       const b = rig.bones[key];
//       const r = rig.rest[key];
//       if (!b || !r) return;
//       qR.setFromAxisAngle(AXIS, sign * angle);
//       qT.copy(r.parentWorldQuat).invert().multiply(qR).multiply(r.parentWorldQuat).multiply(r.localQuat);
//       b.quaternion.copy(qT);
//     };

//     const sign = rig.rest[upKey]?.sign ?? 1;
//     aim(upKey, theta, sign);            // raised leg swings OUTWARD
//     aim("spine", theta * 0.25, -sign);  // natural counter-lean
//     if (rig.bones[otherUpKey] && rig.rest[otherUpKey]) {
//       rig.bones[otherUpKey].quaternion.copy(rig.rest[otherUpKey].localQuat); // support leg stays planted
//     }
//   });

//   return (
//     <group>
//       <primitive object={fbx} />
//       <GlowMarker bone={rig.bones.leftLeg}    stateRef={live} field="activeKnee" matchKey="leftLeg"    code="KNEE_BENT" />
//       <GlowMarker bone={rig.bones.rightLeg}   stateRef={live} field="activeKnee" matchKey="rightLeg"   code="KNEE_BENT" />
//       <GlowMarker bone={rig.bones.leftUpLeg}  stateRef={live} field="activeUp"   matchKey="leftUpLeg"  code="SHALLOW" />
//       <GlowMarker bone={rig.bones.rightUpLeg} stateRef={live} field="activeUp"   matchKey="rightUpLeg" code="SHALLOW" />
//     </group>
//   );
// }

// export default function Coach3D(props: Coach3DProps) {
//   return (
//     <Canvas
//       camera={{ position: [0, 1, 3.6], fov: 45 }}
//       gl={{ antialias: true, alpha: false, powerPreference: "high-performance" }}
//       style={{ background: "#0b1220" }}
//     >
//       <ambientLight intensity={0.7} />
//       <directionalLight position={[3, 5, 4]} intensity={1.1} />
//       <directionalLight position={[-3, 3, -3]} intensity={0.4} />
//       <Suspense fallback={null}>
//         <YBotRig mode={props.mode ?? "demo"} {...props} />
//       </Suspense>
//       <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}>
//         <planeGeometry args={[8, 8]} />
//         <meshStandardMaterial color="#111827" />
//       </mesh>
//       <OrbitControls enablePan={false} minDistance={1.5} maxDistance={7} target={[0, 0.9, 0]} />
//     </Canvas>
//   );
// }







// src/three/Coach3D.tsx
import { Suspense, useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, useFBX } from "@react-three/drei";
import * as THREE from "three";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";

interface Coach3DProps {
  mode?: "demo" | "replay";
  replayAngles?: number[];
  replayIssues?: string[][];
  replaySide?: "LEFT" | "RIGHT";
  isPlaying?: boolean;
  speed?: number;
  mirror?: boolean;
  onFrameIndex?: (idx: number) => void;
}

const CANDIDATES: Record<string, string[]> = {
  hips: ["mixamorighips", "hips"],
  spine: ["mixamorigspine2", "spine2", "mixamorigspine1", "spine1", "mixamorigspine", "spine"],
  leftUpLeg: ["mixamorigleftupleg", "leftupleg"],
  leftLeg: ["mixamorigleftleg", "leftleg"],
  rightUpLeg: ["mixamorigrightupleg", "rightupleg"],
  rightLeg: ["mixamorigrightleg", "rightleg"],
};

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

function findBone(root: THREE.Object3D, keys: string[]): THREE.Bone | null {
  let found: THREE.Bone | null = null;
  root.traverse((o) => {
    const b = o as THREE.Bone;
    if (found || !b.isBone) return;
    const n = norm(b.name);
    if (keys.some((k) => n.endsWith(k))) found = b;
  });
  return found;
}

interface LiveState { activeUp: string; activeKnee: string; issues: string[] }

function GlowMarker({ bone, stateRef, matchKey, field, code }: {
  bone?: THREE.Bone;
  stateRef: React.MutableRefObject<LiveState>;
  matchKey: string;
  field: "activeUp" | "activeKnee";
  code: string;
}) {
  const ref = useRef<THREE.Mesh>(null);

  useEffect(() => {
    const m = ref.current;
    if (bone && m && m.parent !== bone) {
      bone.add(m);
    }
    return () => {
      if (m && m.parent) {
        m.parent.remove(m);
      }
    };
  }, [bone]);

  useFrame(({ clock }) => {
    const m = ref.current;
    if (!m) return;
    const active = stateRef.current[field] === matchKey && stateRef.current.issues.includes(code);
    m.visible = active;
    if (active) m.scale.setScalar(1.4 + Math.sin(clock.elapsedTime * 10) * 0.4);
  });

  if (!bone) return null;
  return (
    <mesh ref={ref} visible={false}>
      <sphereGeometry args={[0.11, 16, 16]} />
      <meshStandardMaterial color="#ff1111" emissive="#ff0000" emissiveIntensity={2.2} transparent opacity={0.9} />
    </mesh>
  );
}

function YBotRig(props: Required<Pick<Coach3DProps, "mode">> & Coach3DProps) {
  const { mode, replayAngles, replayIssues, replaySide, isPlaying = true, speed = 1, mirror = true, onFrameIndex } = props;
  const rawFbx = useFBX("/models/character.fbx");
  const fbx = useMemo(() => cloneSkinned(rawFbx), [rawFbx]);

  const rig = useMemo(() => {
    const size = new THREE.Box3().setFromObject(fbx).getSize(new THREE.Vector3());
    fbx.scale.setScalar(1.8 / Math.max(size.y, 0.01));
    fbx.updateMatrixWorld(true);

    const bones: Record<string, THREE.Bone> = {};
    for (const [key, cands] of Object.entries(CANDIDATES)) {
      const b = findBone(fbx, cands);
      if (b) bones[key] = b;
    }

    const rest: Record<string, { localQuat: THREE.Quaternion; parentWorldQuat: THREE.Quaternion; sign: number }> = {};
    for (const [key, b] of Object.entries(bones)) {
      const wp = b.getWorldPosition(new THREE.Vector3());
      const sign = Math.sign(wp.x) || (key.startsWith("left") ? 1 : key.startsWith("right") ? -1 : 1);
      rest[key] = {
        localQuat: b.quaternion.clone(),
        parentWorldQuat: b.parent ? b.parent.getWorldQuaternion(new THREE.Quaternion()) : new THREE.Quaternion(),
        sign,
      };
    }
    return { bones, rest };
  }, [fbx]);

  const live = useRef<LiveState>({ activeUp: "rightUpLeg", activeKnee: "rightLeg", issues: [] });
  const clock = useRef(0);
  const lastIdx = useRef(-1);

  const AXIS = useMemo(() => new THREE.Vector3(0, 0, 1), []);
  const qR = useMemo(() => new THREE.Quaternion(), []);
  const qT = useMemo(() => new THREE.Quaternion(), []);

  useFrame((_, delta) => {
    if (!isPlaying) return;
    clock.current += delta * speed;

    let thetaDeg = 0;
    let side: "LEFT" | "RIGHT" = replaySide ?? "RIGHT";
    let issues: string[] = [];
    let idx = -1;

    if (mode === "demo") {
      const cycle = (clock.current % 3) / 3;
      thetaDeg = Math.sin(cycle * Math.PI) * 45;
      side = "RIGHT";
    } else if (replayAngles && replayAngles.length > 0) {
      idx = Math.floor(clock.current * 10) % replayAngles.length;
      thetaDeg = replayAngles[idx] ?? 0;
      issues = replayIssues?.[idx] ?? [];
      if (idx !== lastIdx.current) {
        lastIdx.current = idx;
        onFrameIndex?.(idx);
      }
    }

    thetaDeg = Math.max(0, thetaDeg);
    const theta = THREE.MathUtils.degToRad(thetaDeg);

    // GEOMETRY-BASED side selection (no orientation assumptions):
    // screen-right = +X. Pick the bone whose outward swing goes to the wanted screen side.
    const screenLeftUp = rig.rest.leftUpLeg && rig.rest.leftUpLeg.sign < 0 ? "leftUpLeg" : "rightUpLeg";
    const screenRightUp = screenLeftUp === "leftUpLeg" ? "rightUpLeg" : "leftUpLeg";

    let upKey: string;
    if (mirror) upKey = side === "LEFT" ? screenLeftUp : screenRightUp;
    else upKey = side === "LEFT" ? "leftUpLeg" : "rightUpLeg";

    const kneeKey = upKey === "leftUpLeg" ? "leftLeg" : "rightLeg";
    const otherUpKey = upKey === "leftUpLeg" ? "rightUpLeg" : "leftUpLeg";

    live.current = { activeUp: upKey, activeKnee: kneeKey, issues };

    const aim = (key: string, angle: number, sign: number) => {
      const b = rig.bones[key];
      const r = rig.rest[key];
      if (!b || !r) return;
      qR.setFromAxisAngle(AXIS, sign * angle);
      qT.copy(r.parentWorldQuat).invert().multiply(qR).multiply(r.parentWorldQuat).multiply(r.localQuat);
      b.quaternion.copy(qT);
    };

    const sign = rig.rest[upKey]?.sign ?? 1;
    aim(upKey, theta, sign);
    aim("spine", theta * 0.25, -sign);
    if (rig.bones[otherUpKey] && rig.rest[otherUpKey]) {
      rig.bones[otherUpKey].quaternion.copy(rig.rest[otherUpKey].localQuat);
    }
  });

  return (
    <group>
      <primitive object={fbx} />
      <GlowMarker bone={rig.bones.leftLeg}    stateRef={live} field="activeKnee" matchKey="leftLeg"    code="KNEE_BENT" />
      <GlowMarker bone={rig.bones.rightLeg}   stateRef={live} field="activeKnee" matchKey="rightLeg"   code="KNEE_BENT" />
      <GlowMarker bone={rig.bones.leftUpLeg}  stateRef={live} field="activeUp"   matchKey="leftUpLeg"  code="SHALLOW" />
      <GlowMarker bone={rig.bones.rightUpLeg} stateRef={live} field="activeUp"   matchKey="rightUpLeg" code="SHALLOW" />
    </group>
  );
}

export default function Coach3D(props: Coach3DProps) {
  return (
    <Canvas
      camera={{ position: [0, 1, 3.6], fov: 45 }}
      gl={{ antialias: true, alpha: false, powerPreference: "high-performance" }}
      style={{ background: "#0b1220" }}
      onCreated={({ gl }) => {
        const canvas = gl.domElement;
        const handleLost = (e: Event) => {
          e.preventDefault();
          console.warn("[Coach3D] WebGL context lost — awaiting restore");
        };
        const handleRestored = () => {
          console.info("[Coach3D] WebGL context restored");
        };
        canvas.addEventListener("webglcontextlost", handleLost, false);
        canvas.addEventListener("webglcontextrestored", handleRestored, false);
      }}
    >
      <ambientLight intensity={0.7} />
      <directionalLight position={[3, 5, 4]} intensity={1.1} />
      <directionalLight position={[-3, 3, -3]} intensity={0.4} />
      <Suspense fallback={null}>
        <YBotRig mode={props.mode ?? "demo"} {...props} />
      </Suspense>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}>
        <planeGeometry args={[8, 8]} />
        <meshStandardMaterial color="#111827" />
      </mesh>
      <OrbitControls enablePan={false} minDistance={1.5} maxDistance={7} target={[0, 0.9, 0]} />
    </Canvas>
  );
}