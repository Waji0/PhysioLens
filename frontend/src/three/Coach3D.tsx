// src/three/Coach3D.tsx
import { Suspense, useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, useFBX } from "@react-three/drei";
import * as THREE from "three";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";

export type CoachExerciseType = "leg_raise" | "squat" | "bicep_curl";

interface Coach3DProps {
  mode?: "demo" | "replay";
  exerciseType?: CoachExerciseType;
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
  leftArm: ["mixamorigleftarm", "leftarm"],
  leftForeArm: ["mixamorigleftforearm", "leftforearm"],
  rightArm: ["mixamorigrightarm", "rightarm"],
  rightForeArm: ["mixamorigrightforearm", "rightforearm"],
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

interface LiveState {
  activeUp: string;
  activeKnee: string;
  activeElbow: string;
  issues: string[];
}

function GlowMarker({
  bone,
  stateRef,
  matchKey,
  field,
  code,
  alwaysMatch = false,
}: {
  bone?: THREE.Bone;
  stateRef: React.MutableRefObject<LiveState>;
  matchKey: string;
  field: "activeUp" | "activeKnee" | "activeElbow";
  code: string;
  alwaysMatch?: boolean;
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
    const matchesBone = alwaysMatch || stateRef.current[field] === matchKey;
    const active = matchesBone && stateRef.current.issues.includes(code);
    m.visible = active;
    if (active) m.scale.setScalar(1.4 + Math.sin(clock.elapsedTime * 10) * 0.4);
  });

  if (!bone) return null;
  return (
    <mesh ref={ref} visible={false}>
      <sphereGeometry args={[0.11, 16, 16]} />
      <meshStandardMaterial
        color="#ff1111"
        emissive="#ff0000"
        emissiveIntensity={2.2}
        transparent
        opacity={0.9}
      />
    </mesh>
  );
}

interface BoneRest {
  localQuat: THREE.Quaternion;
  worldQuat: THREE.Quaternion;
  parentWorldQuat: THREE.Quaternion;
  sign: number;
}

function YBotRig(props: Required<Pick<Coach3DProps, "mode">> & Coach3DProps) {
  const {
    mode,
    exerciseType = "leg_raise",
    replayAngles,
    replayIssues,
    replaySide,
    isPlaying = true,
    speed = 1,
    mirror = true,
    onFrameIndex,
  } = props;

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

    const rest: Record<string, BoneRest> = {};
    for (const [key, b] of Object.entries(bones)) {
      const wp = b.getWorldPosition(new THREE.Vector3());
      const sign = Math.sign(wp.x) || (key.startsWith("left") ? 1 : key.startsWith("right") ? -1 : 1);
      rest[key] = {
        localQuat: b.quaternion.clone(),
        worldQuat: b.getWorldQuaternion(new THREE.Quaternion()),
        parentWorldQuat: b.parent
          ? b.parent.getWorldQuaternion(new THREE.Quaternion())
          : new THREE.Quaternion(),
        sign,
      };
    }

    const restHipsPos = bones.hips ? bones.hips.position.clone() : new THREE.Vector3();
    return { bones, rest, restHipsPos };
  }, [fbx]);

  const live = useRef<LiveState>({
    activeUp: "rightUpLeg",
    activeKnee: "rightLeg",
    activeElbow: "rightForeArm",
    issues: [],
  });
  const clock = useRef(0);
  const lastIdx = useRef(-1);

  const AXIS_X = useMemo(() => new THREE.Vector3(1, 0, 0), []);
  const AXIS_Z = useMemo(() => new THREE.Vector3(0, 0, 1), []);
  const qA = useMemo(() => new THREE.Quaternion(), []);
  const qB = useMemo(() => new THREE.Quaternion(), []);
  const qT = useMemo(() => new THREE.Quaternion(), []);
  const tmpParentQ = useMemo(() => new THREE.Quaternion(), []);

  useFrame((_, delta) => {
    if (!isPlaying) return;
    clock.current += delta * speed;

    // Reset all tracked bones & hips height to rest pose before applying exercise pose
    for (const [key, b] of Object.entries(rig.bones)) {
      const r = rig.rest[key];
      if (r) b.quaternion.copy(r.localQuat);
    }
    if (rig.bones.hips) {
      rig.bones.hips.position.copy(rig.restHipsPos);
    }

    const setWorldDelta = (key: string, qWorldDelta: THREE.Quaternion) => {
      const b = rig.bones[key];
      const r = rig.rest[key];
      if (!b || !r) return;
      if (b.parent) {
        b.parent.updateWorldMatrix(true, false);
        b.parent.getWorldQuaternion(tmpParentQ);
        qT.copy(tmpParentQ).invert().multiply(qWorldDelta).multiply(r.worldQuat);
      } else {
        qT.copy(qWorldDelta).multiply(r.worldQuat);
      }
      b.quaternion.copy(qT);
    };

    let replayAngle = 0;
    let issues: string[] = [];
    if (mode === "replay" && replayAngles && replayAngles.length > 0) {
      const idx = Math.floor(clock.current * 10) % replayAngles.length;
      replayAngle = replayAngles[idx] ?? 0;
      issues = replayIssues?.[idx] ?? [];
      if (idx !== lastIdx.current) {
        lastIdx.current = idx;
        onFrameIndex?.(idx);
      }
    }

    // ---------------------------------------------------------------
    // 1. SQUAT
    // ---------------------------------------------------------------
    if (exerciseType === "squat") {
      let phase = 0;
      if (mode === "demo") {
        const cycle = (clock.current % 3.2) / 3.2;
        phase = Math.sin(cycle * Math.PI);
      } else {
        // Replay angle is knee angle (175° standing -> 90° deep squat)
        phase = THREE.MathUtils.clamp((175 - replayAngle) / 85, 0, 1);
      }

      if (rig.bones.hips) {
        const drop = Math.abs(rig.restHipsPos.y) * 0.34 * phase;
        rig.bones.hips.position.y = rig.restHipsPos.y - drop;
      }

      // Slight forward torso lean (+X leans +Y toward +Z)
      qA.setFromAxisAngle(AXIS_X, THREE.MathUtils.degToRad(18 * phase));
      setWorldDelta("spine", qA);

      // Bilateral hip flexion (thighs swing forward toward +Z = -X)
      const hipFlexRad = THREE.MathUtils.degToRad(-70 * phase);
      qA.setFromAxisAngle(AXIS_X, hipFlexRad);
      setWorldDelta("leftUpLeg", qA);
      setWorldDelta("rightUpLeg", qA);

      // Bilateral knee flexion (shins angle slightly back = +X in world space)
      const shinWorldRad = THREE.MathUtils.degToRad(42 * phase);
      qA.setFromAxisAngle(AXIS_X, shinWorldRad);
      setWorldDelta("leftLeg", qA);
      setWorldDelta("rightLeg", qA);

      // Lower arms from T-pose and raise forward for counterbalance
      for (const armKey of ["leftArm", "rightArm"] as const) {
        const r = rig.rest[armKey];
        if (!r) continue;
        const downZ = THREE.MathUtils.degToRad(-r.sign * 72);
        const forwardX = THREE.MathUtils.degToRad(-75 * phase);
        qA.setFromAxisAngle(AXIS_Z, downZ);
        qB.setFromAxisAngle(AXIS_X, forwardX);
        qB.multiply(qA);
        setWorldDelta(armKey, qB);
      }

      live.current = {
        activeUp: "leftUpLeg",
        activeKnee: "leftLeg",
        activeElbow: "rightForeArm",
        issues,
      };
      return;
    }

    // ---------------------------------------------------------------
    // 2. BICEP CURL
    // ---------------------------------------------------------------
    if (exerciseType === "bicep_curl") {
      let phase = 0;
      if (mode === "demo") {
        const cycle = (clock.current % 2.8) / 2.8;
        phase = Math.sin(cycle * Math.PI);
      } else {
        // Replay angle is elbow angle (165° extended -> 50° curled)
        phase = THREE.MathUtils.clamp((165 - replayAngle) / 115, 0, 1);
      }

      const curlRad = THREE.MathUtils.degToRad(-120 * phase);

      // Lower both upper arms from T-pose down alongside torso
      for (const [armKey, foreKey] of [
        ["leftArm", "leftForeArm"],
        ["rightArm", "rightForeArm"],
      ] as const) {
        const rArm = rig.rest[armKey];
        if (!rArm) continue;
        const downZ = THREE.MathUtils.degToRad(-rArm.sign * 78);
        qA.setFromAxisAngle(AXIS_Z, downZ);
        setWorldDelta(armKey, qA);

        // Curl forearm forward and up toward shoulder around world X
        qB.setFromAxisAngle(AXIS_X, curlRad);
        qB.multiply(qA);
        setWorldDelta(foreKey, qB);
      }

      const activeElbow = replaySide === "LEFT" ? "leftForeArm" : "rightForeArm";
      live.current = {
        activeUp: "rightUpLeg",
        activeKnee: "rightLeg",
        activeElbow,
        issues,
      };
      return;
    }

    // ---------------------------------------------------------------
    // 3. SIDE LEG RAISE (default)
    // ---------------------------------------------------------------
    let thetaDeg = 0;
    let side: "LEFT" | "RIGHT" = replaySide ?? "RIGHT";
    if (mode === "demo") {
      const cycle = (clock.current % 3) / 3;
      thetaDeg = Math.sin(cycle * Math.PI) * 45;
      side = "RIGHT";
    } else {
      thetaDeg = replayAngle;
    }

    thetaDeg = Math.max(0, thetaDeg);
    const theta = THREE.MathUtils.degToRad(thetaDeg);

    // Lower arms slightly from T-pose into a relaxed standing A-pose
    for (const armKey of ["leftArm", "rightArm"] as const) {
      const r = rig.rest[armKey];
      if (!r) continue;
      qA.setFromAxisAngle(AXIS_Z, THREE.MathUtils.degToRad(-r.sign * 68));
      setWorldDelta(armKey, qA);
    }

    // Geometry-based side selection (screen-right = +X)
    const screenLeftUp =
      rig.rest.leftUpLeg && rig.rest.leftUpLeg.sign < 0 ? "leftUpLeg" : "rightUpLeg";
    const screenRightUp = screenLeftUp === "leftUpLeg" ? "rightUpLeg" : "leftUpLeg";

    const upKey = mirror
      ? side === "LEFT"
        ? screenLeftUp
        : screenRightUp
      : side === "LEFT"
        ? "leftUpLeg"
        : "rightUpLeg";
    const kneeKey = upKey === "leftUpLeg" ? "leftLeg" : "rightLeg";

    live.current = {
      activeUp: upKey,
      activeKnee: kneeKey,
      activeElbow: "rightForeArm",
      issues,
    };

    const sign = rig.rest[upKey]?.sign ?? 1;
    qA.setFromAxisAngle(AXIS_Z, sign * theta);
    setWorldDelta(upKey, qA);
    qA.setFromAxisAngle(AXIS_Z, -sign * theta * 0.25);
    setWorldDelta("spine", qA);
  });

  return (
    <group>
      <primitive object={fbx} />
      <GlowMarker bone={rig.bones.leftLeg} stateRef={live} field="activeKnee" matchKey="leftLeg" code="KNEE_BENT" />
      <GlowMarker bone={rig.bones.rightLeg} stateRef={live} field="activeKnee" matchKey="rightLeg" code="KNEE_BENT" />
      <GlowMarker bone={rig.bones.leftUpLeg} stateRef={live} field="activeUp" matchKey="leftUpLeg" code="SHALLOW" />
      <GlowMarker bone={rig.bones.rightUpLeg} stateRef={live} field="activeUp" matchKey="rightUpLeg" code="SHALLOW" />
      <GlowMarker bone={rig.bones.spine} stateRef={live} field="activeUp" matchKey="spine" code="BACK_LEAN" alwaysMatch />
      <GlowMarker bone={rig.bones.leftForeArm} stateRef={live} field="activeElbow" matchKey="leftForeArm" code="ELBOW_FLARE" />
      <GlowMarker bone={rig.bones.rightForeArm} stateRef={live} field="activeElbow" matchKey="rightForeArm" code="ELBOW_FLARE" />
    </group>
  );
}

export default function Coach3D(props: Coach3DProps) {
  const exerciseType = props.exerciseType ?? "leg_raise";
  const cameraPos: [number, number, number] =
    exerciseType === "squat"
      ? [1.15, 1.0, 3.3]
      : exerciseType === "bicep_curl"
        ? [0.65, 1.15, 2.8]
        : [0, 1, 3.6];

  return (
    <Canvas
      key={exerciseType}
      camera={{ position: cameraPos, fov: 45 }}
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
