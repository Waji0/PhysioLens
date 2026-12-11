// src/pages/patient/WorkoutPlayer.tsx
import { memo, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Webcam from "react-webcam";
import { PoseLandmarker, DrawingUtils } from "@mediapipe/tasks-vision";
import { encodeFrame } from "@/lib/landmarkCodec";
import type { CompactFrame } from "@/lib/landmarkCodec";
import { getPoseLandmarker, nextDetectTimestamp } from "@/lib/poseLandmarkerSingleton";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Cpu,
  Info,
  Loader2,
  Pause,
  Play,
  SkipForward,
  Timer,
  Video,
  Volume2,
  VolumeX,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui";
import { api } from "@/api/client";
import { toast } from "sonner";
import Coach3D from "@/three/Coach3D";
import ExerciseReplay from "@/three/ExerciseReplay";
import type { ReplayFrame } from "@/three/ExerciseReplay";

const MemoCoach3D = memo(Coach3D);

// Neural-Stride constants
const RAISE_ANGLE_THRESHOLD = 45;
const SHALLOW_RAISE_THRESHOLD = 25;
const KNEE_STRAIGHT_THRESHOLD = 168;
const SQUAT_DOWN_THRESHOLD = 105;
const SQUAT_SHALLOW_START = 140;
const SQUAT_UP_THRESHOLD = 155;
const BACK_LEAN_THRESHOLD = 35;
const CURL_PEAK_THRESHOLD = 60;
const CURL_SHALLOW_START = 120;
const CURL_EXTENDED_THRESHOLD = 145;
const ELBOW_FLARE_RATIO = 0.22;
const MIN_UP_FRAMES = 5;
const DEFAULT_REST_SECONDS = 20;
const DEDUP_VIDEO_FRAMES = import.meta.env.VITE_DEDUP_VIDEO_FRAMES !== "false";

type ExerciseKind = "leg_raise" | "squat" | "bicep_curl";

function resolveExerciseKind(name?: string): ExerciseKind {
  const n = (name || "").toLowerCase();
  if (n.includes("squat")) return "squat";
  if (n.includes("bicep") || n.includes("curl")) return "bicep_curl";
  return "leg_raise";
}

interface WorkoutPlayerProps {
  planItem: any;
  onComplete: () => void;
}

interface LiveModelLastRep {
  repNumber: number;
  repQualityPercent: number;
  kneeBentPct: number;
  shallowPct: number;
  side: "LEFT" | "RIGHT" | null;
}

interface LiveModelState {
  lastRep: LiveModelLastRep | null;
  sessionAvgQuality: number | null;
  scoredCount: number;
  available: boolean;
}

export default function WorkoutPlayer({ planItem, onComplete }: WorkoutPlayerProps) {
  const webcamRef = useRef<Webcam>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [isRunning, setIsRunning] = useState(false);
  const [reps, setReps] = useState(0);
  const [goodReps, setGoodReps] = useState(0);
  const [badReps, setBadReps] = useState(0);
  const [lastRepQuality, setLastRepQuality] = useState<"good" | "bad" | null>(null);
  const [leftAngle, setLeftAngle] = useState(0);
  const [rightAngle, setRightAngle] = useState(0);
  const [avgAngle, setAvgAngle] = useState(0);
  const [exerciseState, setExerciseState] = useState<"UP" | "MID" | "DOWN" | "INVALID">("UP");
  const [activeSide, setActiveSide] = useState<"LEFT" | "RIGHT" | null>(null);
  const [leftReps, setLeftReps] = useState(0);
  const [rightReps, setRightReps] = useState(0);
  const [fps, setFps] = useState(0);
  const [liveModel, setLiveModel] = useState<LiveModelState>({
    lastRep: null,
    sessionAvgQuality: null,
    scoredCount: 0,
    available: true,
  });
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [visibility, setVisibility] = useState(1);
  const [backAngle, setBackAngle] = useState(0);
  const [poseStatus, setPoseStatus] = useState<"loading" | "ready" | "error">("loading");
  const [poseError, setPoseError] = useState<string | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [readyMsg, setReadyMsg] = useState("Stand facing the camera with feet together");
  const [cue, setCue] = useState("");
  const [cueType, setCueType] = useState<"good" | "bad" | "warning" | "neutral">("neutral");

  const [showResults, setShowResults] = useState(false);
  const [showReplay, setShowReplay] = useState(false);
  const [analysis, setAnalysis] = useState<any>(null);
  const [isTargetReached, setIsTargetReached] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [currentSet, setCurrentSet] = useState(1);
  const [currentSetReps, setCurrentSetReps] = useState(0);
  const [restSecondsLeft, setRestSecondsLeft] = useState<number | null>(null);

  const exerciseKind: ExerciseKind = resolveExerciseKind(planItem?.exercise?.name);
  const defaultStanceMsg =
    exerciseKind === "squat"
      ? "Stand with feet shoulder-width apart, full body in frame"
      : exerciseKind === "bicep_curl"
        ? "Stand facing the camera with upper body & arms in frame"
        : "Stand facing the camera with feet together";
  const targetReps = Math.max(1, Number(planItem?.target_reps) || 1);
  const targetSets = Math.max(1, Number(planItem?.target_sets) || 1);
  const totalTargetReps = targetReps * targetSets;
  const raiseAngleThreshold =
    typeof planItem?.target_angle_snapshot?.min === "number" &&
    planItem.target_angle_snapshot.min >= 20 &&
    planItem.target_angle_snapshot.min <= 85
      ? planItem.target_angle_snapshot.min
      : RAISE_ANGLE_THRESHOLD;

  const st = useRef({
    state: "UP",
    debCount: 0,
    repStarted: false,
    peak: 0,
    minAngle: 180,
    upFrames: 0,
    kneeBentDuringRep: false,
    formFaultDuringRep: false,
    smooth: 0,
    kneeSmooth: 180,
    side: "RIGHT" as "LEFT" | "RIGHT",
    reps: 0,
    setReps: 0,
    currentSet: 1,
    goodReps: 0,
    badReps: 0,
    leftReps: 0,
    rightReps: 0,
    repLeftFrames: 0,
    repRightFrames: 0,
    lastRepQuality: null as "good" | "bad" | null,
  });
  const landmarksBuf = useRef<CompactFrame[]>([]);
  const timestampsBuf = useRef<number[]>([]);
  const currentRepFramesRef = useRef<CompactFrame[]>([]);
  const scoredQualitiesRef = useRef<number[]>([]);
  const repPeaksRef = useRef<number[]>([]);
  const sessionMinVisRef = useRef<number>(1.0);
  const pendingPayloadRef = useRef<any>(null);
  const fpsFramesRef = useRef<number[]>([]);
  const replayFrames = useRef<ReplayFrame[]>([]);
  const replaySampleCountRef = useRef(0);
  const startTs = useRef(0);

  const voiceEnabledRef = useRef(true);
  const lastPostureVoiceRef = useRef<string | null>(null);
  const lastPostureVoiceTimeRef = useRef<number>(0);

  const poseRef = useRef<PoseLandmarker | null>(null);
  const drawingUtilsRef = useRef<DrawingUtils | null>(null);
  const lastHudSyncRef = useRef<number>(0);
  const lastVideoTimeRef = useRef<number>(-1);
  const rafRef = useRef<number | null>(null);

  const uiStateRef = useRef<{
    ready: boolean;
    readyMsg: string;
    exerciseState: "UP" | "MID" | "DOWN" | "INVALID";
    activeSide: "LEFT" | "RIGHT" | null;
    cue: string;
    cueType: "good" | "bad" | "warning" | "neutral";
  }>({
    ready: false,
    readyMsg: "Stand facing the camera with feet together",
    exerciseState: "UP",
    activeSide: null,
    cue: "",
    cueType: "neutral",
  });

  const setReadyIfChanged = (val: boolean) => {
    if (uiStateRef.current.ready !== val) {
      uiStateRef.current.ready = val;
      setReady(val);
    }
  };
  const setReadyMsgIfChanged = (val: string) => {
    if (uiStateRef.current.readyMsg !== val) {
      uiStateRef.current.readyMsg = val;
      setReadyMsg(val);
    }
  };
  const setExerciseStateIfChanged = (val: "UP" | "MID" | "DOWN" | "INVALID") => {
    if (uiStateRef.current.exerciseState !== val) {
      uiStateRef.current.exerciseState = val;
      setExerciseState(val);
    }
  };
  const setActiveSideIfChanged = (val: "LEFT" | "RIGHT" | null) => {
    if (uiStateRef.current.activeSide !== val) {
      uiStateRef.current.activeSide = val;
      setActiveSide(val);
    }
  };
  const setCueIfChanged = (
    text: string,
    type: "good" | "bad" | "warning" | "neutral"
  ) => {
    if (uiStateRef.current.cue !== text) {
      uiStateRef.current.cue = text;
      setCue(text);
    }
    if (uiStateRef.current.cueType !== type) {
      uiStateRef.current.cueType = type;
      setCueType(type);
    }
  };

  const runningRef = useRef(false);
  const pausedRef = useRef(false);
  const restingRef = useRef(false);
  const targetCompletedRef = useRef(false);
  const trailingFramesRef = useRef(0);
  const stoppingRef = useRef(false);
  const autoStopTimerRef = useRef<number | null>(null);
  const countdownTimerRef = useRef<number | null>(null);
  const restTimerRef = useRef<number | null>(null);

  const clearAutoStopTimer = () => {
    if (autoStopTimerRef.current !== null) {
      window.clearTimeout(autoStopTimerRef.current);
      autoStopTimerRef.current = null;
    }
  };
  const clearCountdownTimer = () => {
    if (countdownTimerRef.current !== null) {
      window.clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
  };
  const clearRestTimer = () => {
    if (restTimerRef.current !== null) {
      window.clearInterval(restTimerRef.current);
      restTimerRef.current = null;
    }
  };

  const stopWebcamStream = () => {
    const stream = webcamRef.current?.video?.srcObject as MediaStream | null | undefined;
    if (stream) {
      stream.getTracks().forEach((t) => t.stop());
    }
  };

  useEffect(() => {
    let mounted = true;
    setPoseStatus("loading");
    setPoseError(null);
    getPoseLandmarker()
      .then((landmarker) => {
        if (mounted) {
          poseRef.current = landmarker;
          setPoseStatus("ready");
        }
      })
      .catch((err) => {
        if (mounted) {
          setPoseStatus("error");
          setPoseError(
            err instanceof Error
              ? err.message
              : "Failed to load AI pose model. Check your internet connection and retry."
          );
        }
      });
    return () => {
      mounted = false;
      poseRef.current = null;
    };
  }, []);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
      clearAutoStopTimer();
      clearCountdownTimer();
      clearRestTimer();
      runningRef.current = false;
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      drawingUtilsRef.current = null;
      stopWebcamStream();
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const speakVoice = (message: string, priority: "rep" | "posture" = "posture") => {
    if (!voiceEnabledRef.current || typeof window === "undefined" || !("speechSynthesis" in window)) {
      return;
    }
    const nowMs = performance.now();
    if (priority === "posture") {
      if (window.speechSynthesis.speaking) return;
      if (nowMs - lastPostureVoiceTimeRef.current < 1800) return;
      if (message === lastPostureVoiceRef.current && nowMs - lastPostureVoiceTimeRef.current < 3500) return;
      lastPostureVoiceRef.current = message;
      lastPostureVoiceTimeRef.current = nowMs;
    } else {
      window.speechSynthesis.cancel();
      lastPostureVoiceRef.current = null;
      lastPostureVoiceTimeRef.current = nowMs;
    }

    const utterance = new SpeechSynthesisUtterance(message);
    utterance.lang = "en-US";
    utterance.rate = 1.05;
    utterance.pitch = 1.0;
    utterance.volume = 1.0;
    window.speechSynthesis.speak(utterance);
  };

  const toggleVoice = () => {
    const next = !voiceEnabledRef.current;
    voiceEnabledRef.current = next;
    setVoiceEnabled(next);
    if (!next && typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  };

  const scoreCompletedRep = (repNumber: number, frames: any[], side: "LEFT" | "RIGHT") => {
    if (frames.length === 0) return;
    api
      .post("/sessions/score-rep", {
        rep_number: repNumber,
        frames,
        side,
      })
      .then((res) => {
        const data = res.data;
        if (data?.available) {
          const quality = Math.round(data.rep_quality_percent ?? 0);
          const kneeBentPct = Math.round(data.fault_percentages?.knee_bent ?? 0);
          const shallowPct = Math.round(data.fault_percentages?.shallow ?? 0);
          scoredQualitiesRef.current.push(quality);
          const total = scoredQualitiesRef.current.reduce((sum, val) => sum + val, 0);
          const avg = Math.round(total / scoredQualitiesRef.current.length);
          setLiveModel({
            available: true,
            lastRep: {
              repNumber: data.rep_number ?? repNumber,
              repQualityPercent: quality,
              kneeBentPct,
              shallowPct,
              side: data.side ?? side,
            },
            sessionAvgQuality: avg,
            scoredCount: scoredQualitiesRef.current.length,
          });
        } else if (data?.available === false && data?.reason === "Classifier unavailable") {
          setLiveModel((prev) => ({ ...prev, available: false }));
        }
      })
      .catch(() => {
        // Live scoring is non-blocking; final /sessions/analyze will still score all reps.
      });
  };

  const abduction = (hip: any, ankle: any) => {
    const dx = ankle.x - hip.x;
    const dy = ankle.y - hip.y;
    if (Math.abs(dy) < 1e-6) return 90;
    return Math.abs((Math.atan2(Math.abs(dx), dy) * 180) / Math.PI);
  };

  const kneeAngle = (hip: any, knee: any, ankle: any, width: number, height: number) => {
    const a = [hip.x * width, hip.y * height],
      b = [knee.x * width, knee.y * height],
      c = [ankle.x * width, ankle.y * height];
    const rad = Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(a[1] - b[1], a[0] - b[0]);
    let ang = Math.abs((rad * 180) / Math.PI);
    if (ang > 180) ang = 360 - ang;
    return ang;
  };

  const triggerRestBetweenSets = (nextSetNum: number) => {
    clearRestTimer();
    restingRef.current = true;
    let remaining = DEFAULT_REST_SECONDS;
    setRestSecondsLeft(remaining);
    speakVoice(`Set complete! Rest for ${DEFAULT_REST_SECONDS} seconds before set ${nextSetNum}.`, "rep");
    restTimerRef.current = window.setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        clearRestTimer();
        restingRef.current = false;
        setRestSecondsLeft(null);
        st.current.currentSet = nextSetNum;
        st.current.setReps = 0;
        st.current.repStarted = false;
        setCurrentSet(nextSetNum);
        setCurrentSetReps(0);
        speakVoice(`Starting set ${nextSetNum}`, "rep");
      } else {
        setRestSecondsLeft(remaining);
      }
    }, 1000);
  };

  const skipRest = () => {
    if (!restingRef.current) return;
    clearRestTimer();
    restingRef.current = false;
    setRestSecondsLeft(null);
    const nextSetNum = Math.min(targetSets, st.current.currentSet + 1);
    st.current.currentSet = nextSetNum;
    st.current.setReps = 0;
    st.current.repStarted = false;
    setCurrentSet(nextSetNum);
    setCurrentSetReps(0);
    speakVoice(`Starting set ${nextSetNum}`, "rep");
  };

  const togglePause = () => {
    if (!runningRef.current || restingRef.current || isAnalyzing) return;
    const next = !pausedRef.current;
    pausedRef.current = next;
    setIsPaused(next);
    speakVoice(next ? "Workout paused" : "Workout resumed", "rep");
  };

  const completeOneRep = (
    isBad: boolean,
    badReason: string,
    badVoice: string,
    goodCue: string,
    goodVoice: string,
    repPeakOrMinAngle: number,
    completedSide: "LEFT" | "RIGHT" | null,
    repFramesSnapshot: CompactFrame[]
  ) => {
    st.current.reps += 1;
    st.current.setReps += 1;
    const completedRepNumber = st.current.reps;
    setReps(completedRepNumber);
    setCurrentSetReps(st.current.setReps);
    repPeaksRef.current.push(repPeakOrMinAngle);

    if (completedSide === "LEFT") {
      st.current.leftReps += 1;
      setLeftReps(st.current.leftReps);
    } else if (completedSide === "RIGHT") {
      st.current.rightReps += 1;
      setRightReps(st.current.rightReps);
    }

    if (exerciseKind === "leg_raise" && completedSide) {
      scoreCompletedRep(completedRepNumber, repFramesSnapshot, completedSide);
    }

    const finishedCurrentSet = st.current.setReps >= targetReps;
    const reachedFinalTarget = finishedCurrentSet && st.current.currentSet >= targetSets;

    if (isBad) {
      st.current.badReps += 1;
      st.current.lastRepQuality = "bad";
      setBadReps(st.current.badReps);
      setLastRepQuality("bad");
      if (!reachedFinalTarget && !finishedCurrentSet) {
        setCueIfChanged(`Fault detected: ${badReason}`, "bad");
        speakVoice(badVoice, "rep");
      }
    } else {
      st.current.goodReps += 1;
      st.current.lastRepQuality = "good";
      setGoodReps(st.current.goodReps);
      setLastRepQuality("good");
      if (!reachedFinalTarget && !finishedCurrentSet) {
        setCueIfChanged(goodCue, "good");
        speakVoice(goodVoice, "rep");
      }
    }

    st.current.repStarted = false;

    if (reachedFinalTarget) {
      targetCompletedRef.current = true;
      trailingFramesRef.current = 0;
      setIsTargetReached(true);
      setCueIfChanged("Target reached! Analyzing session...", "good");
      speakVoice("Target reached! Great job. Analyzing your session.", "rep");
      clearAutoStopTimer();
      autoStopTimerRef.current = window.setTimeout(() => {
        autoStopTimerRef.current = null;
        void handleStop();
      }, 1500);
    } else if (finishedCurrentSet) {
      triggerRestBetweenSets(st.current.currentSet + 1);
    }
  };

  const processFrame = () => {
    if (!runningRef.current) return;
    if (pausedRef.current || restingRef.current) {
      rafRef.current = requestAnimationFrame(processFrame);
      return;
    }

    const video = webcamRef.current?.video;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");

    if (video && canvas && ctx && video.readyState >= 2 && poseRef.current) {
      if (DEDUP_VIDEO_FRAMES && video.currentTime === lastVideoTimeRef.current) {
        if (runningRef.current) rafRef.current = requestAnimationFrame(processFrame);
        return;
      }
      lastVideoTimeRef.current = video.currentTime;

      const nowMs = performance.now();
      const shouldSyncHud = nowMs - lastHudSyncRef.current >= 100;
      if (shouldSyncHud) {
        lastHudSyncRef.current = nowMs;
      }

      fpsFramesRef.current.push(nowMs);
      if (fpsFramesRef.current.length > 15) {
        fpsFramesRef.current.shift();
      }
      if (shouldSyncHud && fpsFramesRef.current.length >= 2) {
        const spanMs = fpsFramesRef.current[fpsFramesRef.current.length - 1] - fpsFramesRef.current[0];
        if (spanMs > 0) {
          setFps(Math.round(((fpsFramesRef.current.length - 1) * 1000) / spanMs));
        }
      }

      const detectTs = nextDetectTimestamp(nowMs);
      const results = poseRef.current.detectForVideo(video, detectTs);

      if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        drawingUtilsRef.current = new DrawingUtils(ctx);
      } else if (!drawingUtilsRef.current) {
        drawingUtilsRef.current = new DrawingUtils(ctx);
      }

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      if (results.landmarks && results.landmarks.length > 0) {
        const lm = results.landmarks[0];

        let skeletonColor = "#22c55e";
        let landmarkColor = "#4ade80";

        if (st.current.repStarted) {
          if (st.current.kneeBentDuringRep) {
            skeletonColor = "#ef4444";
            landmarkColor = "#f87171";
          } else {
            skeletonColor = "#22c55e";
            landmarkColor = "#4ade80";
          }
        } else if (st.current.lastRepQuality === "bad") {
          skeletonColor = "#ef4444";
          landmarkColor = "#f87171";
        } else if (st.current.lastRepQuality === "good") {
          skeletonColor = "#22c55e";
          landmarkColor = "#4ade80";
        }

        drawingUtilsRef.current.drawConnectors(lm, PoseLandmarker.POSE_CONNECTIONS, {
          color: skeletonColor,
          lineWidth: 3,
        });
        drawingUtilsRef.current.drawLandmarks(lm, { color: landmarkColor, radius: 3 });

        const ls = lm[11],
          rs = lm[12],
          le = lm[13],
          re = lm[14],
          lw = lm[15],
          rw = lm[16],
          lh = lm[23],
          rh = lm[24],
          lk = lm[25],
          rk = lm[26],
          la = lm[27],
          ra = lm[28];
        const inFrame =
          exerciseKind === "bicep_curl"
            ? ([ls, le, lw].every((p) => p.visibility >= 0.5 && p.y >= 0 && p.y <= 1) ||
               [rs, re, rw].every((p) => p.visibility >= 0.5 && p.y >= 0 && p.y <= 1))
            : [lh, rh, la, ra].every((p) => p.visibility >= 0.5 && p.y >= 0 && p.y <= 1);
        const minVis =
          exerciseKind === "bicep_curl"
            ? Math.max(
                Math.min(ls.visibility, le.visibility, lw.visibility),
                Math.min(rs.visibility, re.visibility, rw.visibility)
              )
            : Math.min(lh.visibility, rh.visibility, la.visibility, ra.visibility);
        sessionMinVisRef.current = Math.min(sessionMinVisRef.current, minVis);
        // Compute trunk lean angle from vertical (shoulders midpoint -> hips midpoint)
        const midShoulderX = (ls.x + rs.x) / 2;
        const midShoulderY = (ls.y + rs.y) / 2;
        const midHipX = (lh.x + rh.x) / 2;
        const midHipY = (lh.y + rh.y) / 2;
        const trunkDx = midShoulderX - midHipX;
        const trunkDy = midHipY - midShoulderY;
        const trunkLeanDeg =
          trunkDy > 1e-6 ? Math.abs((Math.atan2(Math.abs(trunkDx), trunkDy) * 180) / Math.PI) : 0;
        if (shouldSyncHud) {
          setVisibility(minVis);
          setBackAngle(Math.round(trunkLeanDeg));
        }

        const upright =
          exerciseKind === "bicep_curl"
            ? true
            : Math.abs(ls.y - rs.y) < 0.08 && Math.abs(lh.y - rh.y) < 0.08;
        setReadyIfChanged(inFrame && upright);
        if (!inFrame) {
          setReadyMsgIfChanged(
            exerciseKind === "bicep_curl"
              ? "Keep your upper body and arms visible in frame"
              : "Step back — get your FULL body in frame"
          );
          setExerciseStateIfChanged("INVALID");
          setActiveSideIfChanged(null);
        } else if (!upright) {
          setReadyMsgIfChanged("Stand upright, facing the camera");
        }

        if (inFrame && exerciseKind === "squat") {
          const w = video.videoWidth || 640;
          const h = video.videoHeight || 480;
          const lKnee = kneeAngle(lh, lk, la, w, h);
          const rKnee = kneeAngle(rh, rk, ra, w, h);
          const avgKnee = (lKnee + rKnee) / 2;
          st.current.smooth = st.current.smooth === 0 ? avgKnee : st.current.smooth * 0.6 + avgKnee * 0.4;
          const smooth = st.current.smooth;
          if (shouldSyncHud) {
            setLeftAngle(Math.round(lKnee));
            setRightAngle(Math.round(rKnee));
            setAvgAngle(Math.round(smooth));
          }
          setActiveSideIfChanged(null);

          const raw =
            smooth <= SQUAT_DOWN_THRESHOLD
              ? "DOWN"
              : smooth < SQUAT_UP_THRESHOLD
                ? "MID"
                : "UP";
          if (raw === st.current.state) st.current.debCount = 0;
          else if (++st.current.debCount >= 3) {
            st.current.state = raw;
            st.current.debCount = 0;
          }
          setExerciseStateIfChanged(st.current.state as "UP" | "MID" | "DOWN");

          const frameIssues: string[] = [];
          if (!targetCompletedRef.current) {
            if (!st.current.repStarted && (st.current.state === "MID" || st.current.state === "DOWN")) {
              st.current.repStarted = true;
              st.current.minAngle = smooth;
              st.current.formFaultDuringRep = false;
              st.current.kneeBentDuringRep = false;
            }
            if (st.current.repStarted) {
              st.current.minAngle = Math.min(st.current.minAngle, smooth);
              if (trunkLeanDeg > BACK_LEAN_THRESHOLD) {
                st.current.formFaultDuringRep = true;
                st.current.kneeBentDuringRep = true;
                frameIssues.push("BACK_LEAN");
                setCueIfChanged("Keep your chest up", "bad");
                speakVoice("Keep your chest up", "posture");
              } else if (smooth <= SQUAT_DOWN_THRESHOLD) {
                setCueIfChanged("Good depth — stand back up", "good");
              } else {
                setCueIfChanged("Squat deeper", "neutral");
              }
            }
            if (st.current.state === "UP") {
              st.current.upFrames += 1;
              if (st.current.repStarted && st.current.upFrames >= MIN_UP_FRAMES) {
                if (st.current.minAngle <= SQUAT_SHALLOW_START) {
                  const isShallow = st.current.minAngle > SQUAT_DOWN_THRESHOLD;
                  const isLean = st.current.formFaultDuringRep;
                  const isBad = isShallow || isLean;
                  const reason =
                    isLean && isShallow
                      ? "Back lean & shallow squat"
                      : isLean
                        ? "Keep your chest up"
                        : "Squat deeper";
                  completeOneRep(
                    isBad,
                    reason,
                    `Rep counted, ${reason.toLowerCase()}`,
                    `Clean squat (Depth: ${Math.round(st.current.minAngle)}°)`,
                    "Good squat",
                    st.current.minAngle,
                    null,
                    []
                  );
                } else {
                  st.current.repStarted = false;
                }
              }
            } else {
              st.current.upFrames = 0;
            }
          }

          const t = (performance.now() - startTs.current) / 1000;
          if (!targetCompletedRef.current) {
            if (replaySampleCountRef.current++ % 2 === 0) {
              replayFrames.current.push({ abduction: smooth, issues: frameIssues, timestamp: t });
            }
            if (landmarksBuf.current.length < 5980) {
              landmarksBuf.current.push(encodeFrame(lm));
              timestampsBuf.current.push(t);
            }
          } else if (trailingFramesRef.current < 15 && landmarksBuf.current.length < 6000) {
            trailingFramesRef.current += 1;
            landmarksBuf.current.push(encodeFrame(lm));
            timestampsBuf.current.push(t);
          }
        } else if (inFrame && exerciseKind === "bicep_curl") {
          const w = video.videoWidth || 640;
          const h = video.videoHeight || 480;
          const lElbow = kneeAngle(ls, le, lw, w, h);
          const rElbow = kneeAngle(rs, re, rw, w, h);
          const detectedSide: "LEFT" | "RIGHT" | null =
            Math.abs(lElbow - rElbow) < 10 ? null : lElbow < rElbow ? "LEFT" : "RIGHT";
          setActiveSideIfChanged(detectedSide);
          if (detectedSide) st.current.side = detectedSide;

          const activeAng =
            detectedSide === "LEFT"
              ? lElbow
              : detectedSide === "RIGHT"
                ? rElbow
                : (lElbow + rElbow) / 2;
          st.current.smooth = st.current.smooth === 0 ? activeAng : st.current.smooth * 0.6 + activeAng * 0.4;
          const smooth = st.current.smooth;
          if (shouldSyncHud) {
            setLeftAngle(Math.round(lElbow));
            setRightAngle(Math.round(rElbow));
            setAvgAngle(Math.round(smooth));
          }

          const elbowFlared =
            detectedSide === "LEFT"
              ? Math.abs(le.x - ls.x) > ELBOW_FLARE_RATIO
              : detectedSide === "RIGHT"
                ? Math.abs(re.x - rs.x) > ELBOW_FLARE_RATIO
                : Math.abs(le.x - ls.x) > ELBOW_FLARE_RATIO || Math.abs(re.x - rs.x) > ELBOW_FLARE_RATIO;

          const raw =
            smooth <= CURL_PEAK_THRESHOLD
              ? "DOWN"
              : smooth < CURL_EXTENDED_THRESHOLD
                ? "MID"
                : "UP";
          if (raw === st.current.state) st.current.debCount = 0;
          else if (++st.current.debCount >= 3) {
            st.current.state = raw;
            st.current.debCount = 0;
          }
          setExerciseStateIfChanged(st.current.state as "UP" | "MID" | "DOWN");

          if (!targetCompletedRef.current) {
            if (!st.current.repStarted && (st.current.state === "MID" || st.current.state === "DOWN")) {
              st.current.repStarted = true;
              st.current.minAngle = smooth;
              st.current.formFaultDuringRep = false;
              st.current.kneeBentDuringRep = false;
              st.current.repLeftFrames = 0;
              st.current.repRightFrames = 0;
            }
            if (st.current.repStarted) {
              st.current.minAngle = Math.min(st.current.minAngle, smooth);
              if (detectedSide === "LEFT") st.current.repLeftFrames += 1;
              else if (detectedSide === "RIGHT") st.current.repRightFrames += 1;
              if (elbowFlared) {
                st.current.formFaultDuringRep = true;
                st.current.kneeBentDuringRep = true;
                setCueIfChanged("Keep your elbow tucked", "bad");
                speakVoice("Keep your elbow tucked", "posture");
              } else if (smooth <= CURL_PEAK_THRESHOLD) {
                setCueIfChanged("Good curl — lower slowly", "good");
              } else {
                setCueIfChanged("Curl higher toward shoulder", "neutral");
              }
            }
            if (st.current.state === "UP") {
              st.current.upFrames += 1;
              if (st.current.repStarted && st.current.upFrames >= MIN_UP_FRAMES) {
                if (st.current.minAngle <= CURL_SHALLOW_START) {
                  const isShallow = st.current.minAngle > CURL_PEAK_THRESHOLD;
                  const isFlare = st.current.formFaultDuringRep;
                  const isBad = isShallow || isFlare;
                  const reason =
                    isFlare && isShallow
                      ? "Elbow flare & shallow curl"
                      : isFlare
                        ? "Keep your elbow tucked"
                        : "Curl higher";
                  const completedSide: "LEFT" | "RIGHT" =
                    st.current.repLeftFrames >= st.current.repRightFrames ? "LEFT" : "RIGHT";
                  st.current.repLeftFrames = 0;
                  st.current.repRightFrames = 0;
                  completeOneRep(
                    isBad,
                    reason,
                    `Rep counted, ${reason.toLowerCase()}`,
                    `Clean curl (Peak: ${Math.round(st.current.minAngle)}°)`,
                    "Good bicep curl",
                    st.current.minAngle,
                    completedSide,
                    []
                  );
                } else {
                  st.current.repStarted = false;
                }
              }
            } else {
              st.current.upFrames = 0;
            }
          }

          const t = (performance.now() - startTs.current) / 1000;
          if (!targetCompletedRef.current) {
            if (replaySampleCountRef.current++ % 2 === 0) {
              const curlIssues: string[] = elbowFlared ? ["ELBOW_FLARE"] : [];
              replayFrames.current.push({ abduction: smooth, issues: curlIssues, timestamp: t });
            }
            if (landmarksBuf.current.length < 5980) {
              landmarksBuf.current.push(encodeFrame(lm));
              timestampsBuf.current.push(t);
            }
          } else if (trailingFramesRef.current < 15 && landmarksBuf.current.length < 6000) {
            trailingFramesRef.current += 1;
            landmarksBuf.current.push(encodeFrame(lm));
            timestampsBuf.current.push(t);
          }
        } else if (inFrame) {
          const leftAbd = abduction(lh, la);
          const rightAbd = abduction(rh, ra);
          if (shouldSyncHud) {
            setLeftAngle(Math.round(leftAbd));
            setRightAngle(Math.round(rightAbd));
          }

          const detectedSide: "LEFT" | "RIGHT" | null =
            Math.abs(leftAbd - rightAbd) < 5 ? null : leftAbd > rightAbd ? "LEFT" : "RIGHT";
          setActiveSideIfChanged(detectedSide);
          if (detectedSide) {
            st.current.side = detectedSide;
          }

          const activeAbd =
            detectedSide === "LEFT"
              ? leftAbd
              : detectedSide === "RIGHT"
                ? rightAbd
                : (leftAbd + rightAbd) / 2;

          st.current.smooth = st.current.smooth * 0.6 + activeAbd * 0.4;
          const smooth = st.current.smooth;
          if (shouldSyncHud) {
            setAvgAngle(Math.round(smooth));
          }

          let kneeStraight = true;
          let kAng = 180;
          if (detectedSide === "LEFT" || detectedSide === "RIGHT") {
            const kHip = detectedSide === "LEFT" ? lh : rh;
            const kKnee = detectedSide === "LEFT" ? lk : rk;
            const kAnkle = detectedSide === "LEFT" ? la : ra;
            kAng = kneeAngle(kHip, kKnee, kAnkle, video.videoWidth || 640, video.videoHeight || 480);
            st.current.kneeSmooth = st.current.kneeSmooth * 0.5 + kAng * 0.5;
            kneeStraight = st.current.kneeSmooth >= KNEE_STRAIGHT_THRESHOLD;
          }

          const raw = smooth >= raiseAngleThreshold ? "DOWN" : smooth >= 15 ? "MID" : "UP";
          if (raw === st.current.state) {
            st.current.debCount = 0;
          } else {
            st.current.debCount += 1;
            if (st.current.debCount >= 3) {
              st.current.state = raw;
              st.current.debCount = 0;
            }
          }
          setExerciseStateIfChanged(st.current.state as "UP" | "MID" | "DOWN");

          const frameIssues: string[] = [];
          if (!targetCompletedRef.current) {
            if (!kneeStraight && smooth >= 15) {
              frameIssues.push("KNEE_BENT");
              if (st.current.repStarted) {
                st.current.kneeBentDuringRep = true;
                setCueIfChanged("Keep your knee straight", "bad");
                speakVoice("Straighten your knee", "posture");
              }
            } else if (st.current.repStarted && st.current.peak < raiseAngleThreshold) {
              frameIssues.push("SHALLOW");
              if (!st.current.kneeBentDuringRep) {
                setCueIfChanged("Raise your leg higher", "neutral");
              }
            } else if (
              st.current.repStarted &&
              !st.current.kneeBentDuringRep &&
              smooth >= raiseAngleThreshold
            ) {
              setCueIfChanged("Good height — lower slowly", "good");
            } else if (!st.current.repStarted && !st.current.lastRepQuality) {
              setCueIfChanged("", "neutral");
            }

            if (!st.current.repStarted && (st.current.state === "MID" || st.current.state === "DOWN")) {
              st.current.repStarted = true;
              st.current.peak = 0;
              st.current.kneeBentDuringRep = false;
              st.current.repLeftFrames = 0;
              st.current.repRightFrames = 0;
              currentRepFramesRef.current = [];
            }
            if (st.current.repStarted) {
              st.current.peak = Math.max(st.current.peak, smooth);
              if (detectedSide === "LEFT") {
                st.current.repLeftFrames += 1;
              } else if (detectedSide === "RIGHT") {
                st.current.repRightFrames += 1;
              }
              if (currentRepFramesRef.current.length < 600) {
                currentRepFramesRef.current.push(encodeFrame(lm));
              }
            }

            if (st.current.state === "UP") {
              st.current.upFrames += 1;
              if (
                st.current.repStarted &&
                st.current.upFrames >= MIN_UP_FRAMES &&
                st.current.peak >= SHALLOW_RAISE_THRESHOLD
              ) {
                const completedSide: "LEFT" | "RIGHT" =
                  st.current.repLeftFrames >= st.current.repRightFrames ? "LEFT" : "RIGHT";
                const repFramesSnapshot = [...currentRepFramesRef.current];
                currentRepFramesRef.current = [];
                st.current.repLeftFrames = 0;
                st.current.repRightFrames = 0;

                const isKneeBent = st.current.kneeBentDuringRep;
                const isShallow = st.current.peak < raiseAngleThreshold;
                const isBad = isKneeBent || isShallow;
                const reason =
                  isKneeBent && isShallow
                    ? "Knee bent & shallow raise"
                    : isKneeBent
                      ? "Keep your knee straight"
                      : `Raise leg higher (reach ${raiseAngleThreshold} deg)`;
                const badVoice =
                  isKneeBent && isShallow
                    ? "Rep counted, straighten your knee and raise higher"
                    : isKneeBent
                      ? "Rep counted, straighten your knee"
                      : "Rep counted, raise your leg higher";

                completeOneRep(
                  isBad,
                  reason,
                  badVoice,
                  `Clean rep (Peak: ${Math.round(st.current.peak)}°)`,
                  "Good leg raise",
                  st.current.peak,
                  completedSide,
                  repFramesSnapshot
                );
              } else if (
                st.current.repStarted &&
                st.current.upFrames >= MIN_UP_FRAMES &&
                st.current.peak < SHALLOW_RAISE_THRESHOLD
              ) {
                st.current.repStarted = false;
                st.current.repLeftFrames = 0;
                st.current.repRightFrames = 0;
                currentRepFramesRef.current = [];
                setCueIfChanged("Raise your leg higher", "warning");
                speakVoice("Raise your leg higher", "posture");
              }
            } else {
              st.current.upFrames = 0;
            }
          }

          const t = (performance.now() - startTs.current) / 1000;
          if (!targetCompletedRef.current) {
            if (replaySampleCountRef.current++ % 2 === 0) {
              replayFrames.current.push({ abduction: smooth, issues: frameIssues, timestamp: t });
            }
            if (landmarksBuf.current.length < 5980) {
              landmarksBuf.current.push(encodeFrame(lm));
              timestampsBuf.current.push(t);
            }
          } else if (trailingFramesRef.current < 15 && landmarksBuf.current.length < 6000) {
            // Capture a short tail of UP frames so the backend's 7-frame smoother registers the final rep cleanly.
            trailingFramesRef.current += 1;
            landmarksBuf.current.push(encodeFrame(lm));
            timestampsBuf.current.push(t);
          }
        }
      }
    }

    if (runningRef.current) rafRef.current = requestAnimationFrame(processFrame);
  };

  const beginTrackingNow = () => {
    clearAutoStopTimer();
    clearCountdownTimer();
    clearRestTimer();
    setSubmitError(null);
    pendingPayloadRef.current = null;
    targetCompletedRef.current = false;
    trailingFramesRef.current = 0;
    stoppingRef.current = false;
    pausedRef.current = false;
    restingRef.current = false;
    runningRef.current = true;
    st.current = {
      state: "UP",
      debCount: 0,
      repStarted: false,
      peak: 0,
      minAngle: 180,
      upFrames: 0,
      kneeBentDuringRep: false,
      formFaultDuringRep: false,
      smooth: 0,
      kneeSmooth: 180,
      side: "RIGHT",
      reps: 0,
      setReps: 0,
      currentSet: 1,
      goodReps: 0,
      badReps: 0,
      leftReps: 0,
      rightReps: 0,
      repLeftFrames: 0,
      repRightFrames: 0,
      lastRepQuality: null,
    };
    landmarksBuf.current = [];
    timestampsBuf.current = [];
    currentRepFramesRef.current = [];
    scoredQualitiesRef.current = [];
    repPeaksRef.current = [];
    sessionMinVisRef.current = 1.0;
    fpsFramesRef.current = [];
    replayFrames.current = [];
    replaySampleCountRef.current = 0;
    lastVideoTimeRef.current = -1;
    startTs.current = performance.now();
    lastPostureVoiceRef.current = null;
    lastPostureVoiceTimeRef.current = 0;
    uiStateRef.current = {
      ready: false,
      readyMsg: "Stand facing the camera with feet together",
      exerciseState: "UP",
      activeSide: null,
      cue: "",
      cueType: "neutral",
    };
    setReps(0);
    setCurrentSetReps(0);
    setCurrentSet(1);
    setRestSecondsLeft(null);
    setIsPaused(false);
    setGoodReps(0);
    setBadReps(0);
    setLeftReps(0);
    setRightReps(0);
    setLeftAngle(0);
    setRightAngle(0);
    setAvgAngle(0);
    setBackAngle(0);
    setExerciseState("UP");
    setActiveSide(null);
    setFps(0);
    setLiveModel({
      lastRep: null,
      sessionAvgQuality: null,
      scoredCount: 0,
      available: exerciseKind === "leg_raise",
    });
    setLastRepQuality(null);
    setCue("");
    setCueType("neutral");
    setIsTargetReached(false);
    setIsAnalyzing(false);
    setIsRunning(true);
    speakVoice("Exercise started", "rep");
    rafRef.current = requestAnimationFrame(processFrame);
  };

  const handleStart = () => {
    if (cameraError) {
      toast.error(cameraError);
      return;
    }
    if (!poseRef.current) {
      toast.error(
        poseStatus === "error"
          ? poseError || "AI pose model failed to load."
          : "AI pose model is still loading. Please wait a moment."
      );
      return;
    }
    if (countdown !== null) return;
    // 3-2-1 pre-workout calibration countdown so patient can step into frame
    let count = 3;
    setCountdown(count);
    speakVoice("Get ready. 3", "rep");
    countdownTimerRef.current = window.setInterval(() => {
      count -= 1;
      if (count <= 0) {
        clearCountdownTimer();
        setCountdown(null);
        beginTrackingNow();
      } else {
        setCountdown(count);
        speakVoice(String(count), "rep");
      }
    }, 1000);
  };

  const submitAnalysisPayload = async (payload: any) => {
    setSubmitError(null);
    setIsAnalyzing(true);
    try {
      const res = await api.post("/sessions/analyze", payload);
      pendingPayloadRef.current = null;
      setAnalysis(res.data);
      setShowResults(true);
      toast.success(
        `Session analyzed. Form accuracy: ${res.data.analysis?.clean_percentage ?? res.data.daily_score}%`
      );
    } catch (err: any) {
      const detail = err.response?.data?.detail;
      const msg =
        typeof detail === "string"
          ? detail
          : Array.isArray(detail)
            ? detail.map((d: any) => d.msg || String(d)).join("; ")
            : "Network or server error while analyzing session. You can retry without losing your workout.";
      setSubmitError(msg);
      toast.error(msg);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleStop = async () => {
    if (stoppingRef.current) return;
    stoppingRef.current = true;
    clearAutoStopTimer();
    clearCountdownTimer();
    clearRestTimer();
    restingRef.current = false;
    pausedRef.current = false;
    setCountdown(null);
    setRestSecondsLeft(null);
    setIsPaused(false);
    runningRef.current = false;
    setIsRunning(false);
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    drawingUtilsRef.current = null;
    stopWebcamStream();
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }

    const peaks = repPeaksRef.current;
    const meanPeak =
      peaks.length > 0
        ? peaks.reduce((sum, v) => sum + v, 0) / peaks.length
        : st.current.peak;
    const clampedVis = Math.max(0, Math.min(1, Math.round(sessionMinVisRef.current * 100) / 100));

    const payload = {
      exercise_id: planItem.exercise_id,
      plan_item_id: planItem.id,
      reps_completed: st.current.reps,
      target_reps: totalTargetReps,
      avg_joint_angle: Math.round(meanPeak * 10) / 10,
      min_landmark_visibility: clampedVis,
      landmarks_list: landmarksBuf.current,
      timestamps: timestampsBuf.current,
    };

    pendingPayloadRef.current = payload;
    await submitAnalysisPayload(payload);
  };

  const handleCancel = () => {
    if (isAnalyzing) return;
    clearAutoStopTimer();
    stoppingRef.current = true;
    runningRef.current = false;
    setIsRunning(false);
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    drawingUtilsRef.current = null;
    stopWebcamStream();
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    onComplete();
  };

  if (showReplay) {
    return createPortal(
      <ExerciseReplay
        frames={replayFrames.current}
        side={st.current.side}
        exerciseType={exerciseKind}
        onClose={() => {
          setShowReplay(false);
          onComplete();
        }}
      />,
      document.body
    );
  }

  if (showResults && analysis) {
    const a = analysis.analysis ?? analysis;
    const ruleEngine = a.rule_engine ?? a;
    const classifier = a.classifier;
    const classifierSummary = classifier?.session_summary;
    const legBreakdown = ruleEngine.leg_breakdown ?? a.leg_breakdown;
    const classifierRepResults: any[] = classifier?.rep_results ?? [];

    return createPortal(
      <div className="fixed inset-0 bg-gray-950 z-[100] flex items-center justify-center p-4">
        <div className="bg-white rounded-xl p-8 max-w-2xl w-full space-y-6 max-h-[90vh] overflow-y-auto">
          <h2 className="text-3xl font-bold text-gray-900">Workout Complete</h2>

          {/* Main Stats */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="bg-blue-50 p-4 rounded-lg">
              <p className="text-sm text-gray-600">Daily Score</p>
              <p className="text-3xl font-bold text-blue-600">
                {analysis.daily_score ?? a.recommended_score ?? 0}%
              </p>
            </div>
            <div className="bg-gray-50 p-4 rounded-lg">
              <p className="text-sm text-gray-600">Total Reps</p>
              <p className="text-3xl font-bold text-gray-800">
                {ruleEngine.total_reps ?? 0} / {planItem.target_reps}
              </p>
            </div>
            <div className="bg-green-50 p-4 rounded-lg border border-green-200">
              <p className="text-sm text-green-700 font-semibold flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" /> Good Reps
              </p>
              <p className="text-3xl font-bold text-green-600">
                {ruleEngine.clean_reps ?? 0}
              </p>
            </div>
            <div className="bg-red-50 p-4 rounded-lg border border-red-200">
              <p className="text-sm text-red-700 font-semibold flex items-center gap-1.5">
                <XCircle className="w-4 h-4" /> Bad Reps
              </p>
              <p className="text-3xl font-bold text-red-600">
                {(ruleEngine.total_reps ?? 0) - (ruleEngine.clean_reps ?? 0)}
              </p>
            </div>
          </div>

          {/* Leg Breakdown */}
          {legBreakdown && (
            <div className="bg-indigo-50 p-4 rounded-lg border border-indigo-200">
              <p className="text-sm font-medium text-indigo-900 mb-2">
                Leg Breakdown (Left vs. Right)
              </p>
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-white p-3 rounded border border-indigo-100 flex items-center justify-between">
                  <div>
                    <p className="text-xs text-gray-500 font-semibold uppercase">Left Leg</p>
                    <p className="text-lg font-bold text-indigo-700">
                      {legBreakdown.left_reps ?? 0} reps
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-green-700 bg-green-50 px-2 py-1 rounded">
                    {legBreakdown.left_clean_reps ?? 0} clean
                  </span>
                </div>
                <div className="bg-white p-3 rounded border border-indigo-100 flex items-center justify-between">
                  <div>
                    <p className="text-xs text-gray-500 font-semibold uppercase">Right Leg</p>
                    <p className="text-lg font-bold text-indigo-700">
                      {legBreakdown.right_reps ?? 0} reps
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-green-700 bg-green-50 px-2 py-1 rounded">
                    {legBreakdown.right_clean_reps ?? 0} clean
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Rule Engine Issues */}
          <div className="bg-yellow-50 p-4 rounded-lg border border-yellow-200">
            <p className="text-sm font-medium text-gray-700 mb-2 flex items-center gap-1.5">
              <ClipboardList className="w-4 h-4 text-yellow-700" />
              Rule Engine Analysis (Neural-Stride)
            </p>
            <p className="text-sm text-gray-600">
              {ruleEngine.form_issues || "None — ideal form"}
            </p>
            {ruleEngine.rep_details && ruleEngine.rep_details.length > 0 && (
              <div className="mt-3 space-y-1">
                <p className="text-xs font-medium text-gray-500">
                  Per-Rep Breakdown (Green = Good Rep, Red = Bad Rep):
                </p>
                <div className="max-h-56 overflow-y-auto pr-1 space-y-1">
                  {ruleEngine.rep_details.map((rep: any, idx: number) => {
                    const matchedModelRep =
                      classifierRepResults.find((m: any) => m.rep_id === rep.rep) ??
                      classifierRepResults[idx];
                    const repSide = rep.side ?? matchedModelRep?.side;
                    const sideLabel =
                      repSide === "LEFT"
                        ? "Left Leg"
                        : repSide === "RIGHT"
                          ? "Right Leg"
                          : null;

                    return (
                      <div
                        key={idx}
                        className="text-xs text-gray-600 flex items-center justify-between py-1 border-b border-yellow-100 last:border-0 gap-2"
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-gray-800">Rep {rep.rep}:</span>
                          {sideLabel && (
                            <span className="px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-700 font-semibold text-[11px]">
                              {sideLabel}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          {matchedModelRep?.rep_quality_percent !== undefined && (
                            <span className="px-1.5 py-0.5 rounded bg-purple-100 text-purple-700 font-semibold text-[11px]">
                              ML: {Math.round(matchedModelRep.rep_quality_percent)}%
                            </span>
                          )}
                          <span
                            className={
                              rep.clean
                                ? "text-green-600 font-semibold"
                                : "text-red-600 font-semibold"
                            }
                          >
                            {rep.clean
                              ? "Good Rep (Clean)"
                              : `Bad Rep (${rep.issues.join(", ")})`}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* CNN-LSTM Classifier Results */}
          {classifier?.available && classifierSummary && (
            <div className="bg-purple-50 p-4 rounded-lg border-2 border-purple-200">
              <p className="text-sm font-medium text-gray-700 mb-2 flex items-center gap-1.5">
                <Cpu className="w-4 h-4 text-purple-700" />
                CNN-LSTM ML Quality Analysis
              </p>

              <div className="grid grid-cols-3 gap-3 mb-3">
                <div className="bg-white p-3 rounded">
                  <p className="text-xs text-gray-500">Avg Quality</p>
                  <p className="text-xl font-bold text-purple-600">
                    {classifierSummary.avg_rep_quality_percent}%
                  </p>
                </div>
                <div className="bg-white p-3 rounded">
                  <p className="text-xs text-gray-500">Knee Bend Likelihood</p>
                  <p className="text-xl font-bold text-red-600">
                    {classifierSummary.avg_fault_percent?.knee_bent}%
                  </p>
                </div>
                <div className="bg-white p-3 rounded">
                  <p className="text-xs text-gray-500">Shallow Raise Likelihood</p>
                  <p className="text-xl font-bold text-orange-600">
                    {classifierSummary.avg_fault_percent?.shallow}%
                  </p>
                </div>
              </div>

              <div className="text-xs text-gray-500 bg-white p-2 rounded">
                <p className="mb-1">
                  <strong>Flagged Reps:</strong> Knee bent:{" "}
                  {classifierSummary.flagged_reps?.knee_bent ?? 0}, Shallow:{" "}
                  {classifierSummary.flagged_reps?.shallow ?? 0}
                </p>
                <p>
                  <strong>Clean Reps:</strong> {classifierSummary.clean_reps ?? 0} /{" "}
                  {classifierSummary.total_reps ?? 0}
                </p>
              </div>

              <p className="text-xs text-gray-500 mt-2 italic flex items-center gap-1">
                <Info className="w-3.5 h-3.5 shrink-0" />
                These are probability scores (likelihood faults occurred), not severity percentages.
              </p>
            </div>
          )}

          {!classifier?.available && (
            <div className="bg-gray-50 p-4 rounded-lg border border-gray-200">
              <p className="text-sm text-gray-600 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                CNN-LSTM classifier not available. Using rule-engine analysis only.
              </p>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex gap-3">
            <Button onClick={() => setShowReplay(true)} className="flex-1 gap-1.5">
              <Play className="w-4 h-4" />
              Show Me How to Fix It (3D Replay)
            </Button>
            <Button onClick={onComplete} variant="outline" className="flex-1">
              Done
            </Button>
          </div>
        </div>
      </div>,
      document.body
    );
  }

  const repProgressPct = Math.min(100, Math.round((reps / targetReps) * 100));

  return createPortal(
    <div className="fixed inset-0 z-[100] bg-gray-950 w-screen h-screen flex flex-col p-2.5 gap-2 overflow-hidden">
      <div className="flex-1 min-h-0 w-full flex flex-col lg:flex-row gap-2.5 overflow-y-auto lg:overflow-hidden">
        {/* LEFT SCREEN (32%): Y-Bot 3D Coach */}
        <div className="w-full min-h-[280px] lg:min-h-0 lg:h-full lg:flex-[32_1_0%] min-w-0 bg-white rounded-xl overflow-hidden shadow-2xl border border-gray-800 flex flex-col">
          <div className="h-11 bg-gray-900 flex items-center px-4 shrink-0 border-b border-gray-800">
            <span className="text-white font-medium text-sm">
              Ideal Form — Y-Bot Coach
            </span>
          </div>
          <div className="flex-1 min-h-0">
            <MemoCoach3D mode="demo" exerciseType={exerciseKind} />
          </div>
        </div>

        {/* CENTER SCREEN (42%): Patient Live Webcam + MediaPipe */}
        <div
          className={`w-full min-h-[340px] lg:min-h-0 lg:h-full lg:flex-[42_1_0%] min-w-0 relative bg-gray-900 rounded-xl overflow-hidden shadow-2xl border transition-all duration-300 flex flex-col ${lastRepQuality === "good"
              ? "border-green-500 shadow-[0_0_25px_rgba(34,197,94,0.35)]"
              : lastRepQuality === "bad"
                ? "border-red-500 shadow-[0_0_25px_rgba(239,68,68,0.35)]"
                : "border-gray-700"
            }`}
        >
          <div className="h-11 bg-gray-900 flex items-center justify-between px-4 border-b border-gray-800 shrink-0">
            <span className="text-white font-medium text-sm flex items-center gap-2">
              <Video className="w-4 h-4 text-blue-400" />
              Your Form (Live)
            </span>
            <div className="flex items-center gap-3 text-xs font-semibold">
              <button
                type="button"
                onClick={toggleVoice}
                className={`px-2.5 py-1 rounded-full border transition-colors inline-flex items-center gap-1.5 ${voiceEnabled
                    ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/50 hover:bg-emerald-500/30"
                    : "bg-gray-700/60 text-gray-400 border-gray-600 hover:bg-gray-700"
                  }`}
                title={voiceEnabled ? "Mute voice correction" : "Enable voice correction"}
              >
                {voiceEnabled ? (
                  <>
                    <Volume2 className="w-3.5 h-3.5" /> Voice On
                  </>
                ) : (
                  <>
                    <VolumeX className="w-3.5 h-3.5" /> Voice Off
                  </>
                )}
              </button>
              <span className="hidden sm:flex items-center gap-1 text-green-400">
                <span className="w-2.5 h-2.5 rounded-full bg-green-500 inline-block shadow-[0_0_6px_#22c55e]"></span>
                Good Rep
              </span>
              <span className="hidden sm:flex items-center gap-1 text-red-400">
                <span className="w-2.5 h-2.5 rounded-full bg-red-500 inline-block shadow-[0_0_6px_#ef4444]"></span>
                Bad Rep
              </span>
            </div>
          </div>

          <div className="flex-1 min-h-0 relative bg-black">
            <Webcam
              ref={webcamRef}
              audio={false}
              mirrored={true}
              onUserMedia={() => setCameraError(null)}
              onUserMediaError={(err) => {
                const msg =
                  typeof err === "string"
                    ? err
                    : err?.name === "NotAllowedError"
                      ? "Camera permission denied. Please allow camera access in your browser settings."
                      : "Unable to access camera. Ensure a webcam is connected and not in use by another app.";
                setCameraError(msg);
              }}
              className="absolute inset-0 w-full h-full object-cover opacity-100 pointer-events-none"
              videoConstraints={{
                facingMode: "user",
                width: 640,
                height: 480,
                frameRate: { ideal: 30, max: 30 },
              }}
            />
            <canvas
              ref={canvasRef}
              className="absolute inset-0 w-full h-full object-cover pointer-events-none"
              style={{ transform: "scaleX(-1)" }}
            />

            {/* Top-Left: Set Badge (when multi-set) */}
            {targetSets > 1 && (
              <div className="absolute top-3 left-3 z-10 bg-black/75 text-cyan-300 px-2.5 py-1 rounded-lg text-xs font-mono font-bold border border-white/15 backdrop-blur-md">
                Set {currentSet}/{targetSets} ({currentSetReps}/{targetReps})
              </div>
            )}

            {/* Top-Center: Front-view / Ready / Target Reached Guidance */}
            <div className="absolute top-3 left-1/2 -translate-x-1/2 z-10 pointer-events-none max-w-[52%]">
              {isTargetReached && !isAnalyzing ? (
                <div className="px-3.5 py-1.5 rounded-full text-xs font-semibold backdrop-blur-md border shadow-md truncate inline-flex items-center gap-1.5 bg-emerald-600/95 text-white border-emerald-300 max-w-full">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span className="truncate">
                    Target reached ({reps} / {totalTargetReps}) — Analyzing...
                  </span>
                </div>
              ) : (
                <div
                  className={`px-3 py-1 rounded-full text-xs font-semibold backdrop-blur-md border shadow-md inline-flex items-center gap-1.5 max-w-full ${!ready
                      ? "bg-yellow-500/90 text-black border-yellow-300"
                      : "bg-black/70 text-gray-200 border-white/15"
                    }`}
                >
                  {!ready && <AlertTriangle className="w-3.5 h-3.5 shrink-0" />}
                  <span className="truncate">{!ready ? readyMsg : defaultStanceMsg}</span>
                </div>
              )}
            </div>

            {/* Camera / Pose Model Error Overlay */}
            {(cameraError || poseStatus === "error") && !isAnalyzing && !submitError && (
              <div className="absolute inset-0 z-20 bg-black/85 backdrop-blur-sm flex flex-col items-center justify-center gap-3 text-white p-6 text-center">
                <AlertTriangle className="w-10 h-10 text-amber-400" />
                <div className="max-w-md space-y-1">
                  <p className="text-base font-semibold">
                    {cameraError ? "Camera Unavailable" : "AI Pose Model Failed to Load"}
                  </p>
                  <p className="text-xs text-gray-300">{cameraError || poseError}</p>
                </div>
                <Button variant="outline" onClick={handleCancel}>
                  Return to Dashboard
                </Button>
              </div>
            )}

            {/* Analysis Submit Failure & Retry Overlay */}
            {submitError && !isAnalyzing && (
              <div className="absolute inset-0 z-20 bg-black/85 backdrop-blur-sm flex flex-col items-center justify-center gap-3 text-white p-6 text-center">
                <XCircle className="w-10 h-10 text-red-400" />
                <div className="max-w-md space-y-1">
                  <p className="text-base font-semibold">Could Not Save &amp; Analyze Session</p>
                  <p className="text-xs text-gray-300">{submitError}</p>
                </div>
                <div className="flex items-center gap-3 mt-1">
                  <Button
                    onClick={() => {
                      if (pendingPayloadRef.current) {
                        void submitAnalysisPayload(pendingPayloadRef.current);
                      }
                    }}
                    className="!bg-emerald-600 !text-white hover:!bg-emerald-700"
                  >
                    Retry Analysis
                  </Button>
                  <Button variant="outline" onClick={onComplete}>
                    Discard &amp; Exit
                  </Button>
                </div>
              </div>
            )}

            {/* Analyzing Overlay */}
            {isAnalyzing && (
              <div className="absolute inset-0 z-20 bg-black/75 backdrop-blur-sm flex flex-col items-center justify-center gap-3 text-white p-6 text-center">
                <Loader2 className="w-9 h-9 animate-spin text-emerald-400" />
                <div>
                  <p className="text-base font-semibold">Analyzing Your Workout...</p>
                  <p className="text-xs text-gray-300 mt-1">
                    Running NeuralStride rule engine &amp; CNN-LSTM quality evaluation
                  </p>
                </div>
              </div>
            )}

            {/* 3-2-1 Calibration Countdown Overlay */}
            {countdown !== null && (
              <div className="absolute inset-0 z-20 bg-black/65 backdrop-blur-sm flex flex-col items-center justify-center gap-2 text-white p-6 text-center">
                <p className="text-xs uppercase tracking-widest text-emerald-300 font-semibold">
                  Step Back Into Frame
                </p>
                <div className="text-7xl font-black text-white drop-shadow-lg tabular-nums">
                  {countdown}
                </div>
                <p className="text-xs text-gray-300">
                  {exerciseKind === "bicep_curl"
                    ? "Keep your upper body and arms clearly visible"
                    : "Ensure your full body from shoulders to ankles is visible"}
                </p>
              </div>
            )}

            {/* Between-Sets Rest Timer Overlay */}
            {restSecondsLeft !== null && !isAnalyzing && (
              <div className="absolute inset-0 z-20 bg-black/80 backdrop-blur-sm flex flex-col items-center justify-center gap-3 text-white p-6 text-center">
                <Timer className="w-9 h-9 text-cyan-400" />
                <div>
                  <p className="text-xs uppercase tracking-widest text-cyan-300 font-semibold">
                    Set {currentSet} of {targetSets} Complete — Rest
                  </p>
                  <div className="text-6xl font-black text-white mt-1 tabular-nums">
                    {restSecondsLeft}s
                  </div>
                  <p className="text-xs text-gray-300 mt-1">
                    Next up: Set {Math.min(targetSets, currentSet + 1)} of {targetSets} ({targetReps} reps)
                  </p>
                </div>
                <Button
                  onClick={skipRest}
                  className="!bg-cyan-600 !text-white hover:!bg-cyan-700 gap-1.5 mt-1"
                >
                  <SkipForward className="w-4 h-4" /> Skip Rest &amp; Start Set {Math.min(targetSets, currentSet + 1)}
                </Button>
              </div>
            )}

            {/* Paused Overlay */}
            {isPaused && isRunning && restSecondsLeft === null && !isAnalyzing && (
              <div className="absolute inset-0 z-20 bg-black/65 backdrop-blur-sm flex flex-col items-center justify-center gap-3 text-white p-6 text-center">
                <Pause className="w-10 h-10 text-amber-400" />
                <p className="text-lg font-semibold">Workout Paused</p>
                <Button
                  onClick={togglePause}
                  className="!bg-emerald-600 !text-white hover:!bg-emerald-700 gap-1.5"
                >
                  <Play className="w-4 h-4" /> Resume
                </Button>
              </div>
            )}

            {/* Top-Right: FPS Badge */}
            <div className="absolute top-3 right-3 z-10 bg-black/75 text-emerald-300 px-2.5 py-1 rounded-lg text-xs font-mono font-bold border border-white/15 backdrop-blur-md">
              FPS: {fps}
            </div>

            {/* Bottom-Right Controls */}
            <div className="absolute bottom-4 right-4 z-10 flex items-center gap-2">
              {!isRunning && !isAnalyzing ? (
                <Button
                  onClick={handleStart}
                  disabled={poseStatus !== "ready" || Boolean(cameraError) || countdown !== null}
                  className="!bg-green-600 !text-white hover:!bg-green-700 shadow-lg gap-1.5"
                >
                  {poseStatus === "loading" && <Loader2 className="w-4 h-4 animate-spin" />}
                  {poseStatus === "loading"
                    ? "Loading AI Model..."
                    : countdown !== null
                      ? `Starting in ${countdown}...`
                      : "Start Exercise"}
                </Button>
              ) : (
                <>
                  {!isAnalyzing && restSecondsLeft === null && (
                    <Button
                      onClick={togglePause}
                      variant="outline"
                      className="!bg-gray-900/90 !text-white !border-gray-600 hover:!bg-gray-800 shadow-lg gap-1.5"
                    >
                      {isPaused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                      {isPaused ? "Resume" : "Pause"}
                    </Button>
                  )}
                  <Button
                    onClick={handleStop}
                    disabled={isAnalyzing}
                    className="!bg-red-600 !text-white hover:!bg-red-700 shadow-lg gap-1.5"
                  >
                    {isAnalyzing && <Loader2 className="w-4 h-4 animate-spin" />}
                    {isAnalyzing ? "Analyzing..." : "Finish & Analyze"}
                  </Button>
                </>
              )}
            </div>
          </div>
        </div>

        {/* RIGHT SCREEN (26%): Live Telemetry, Reps & Model (Last Rep) */}
        <div className="w-full lg:h-full lg:flex-[26_1_0%] min-w-0 bg-gray-900 rounded-xl overflow-hidden shadow-2xl border border-gray-800 flex flex-col">
          <div className="h-11 bg-gray-900 flex items-center justify-between px-4 border-b border-gray-800 shrink-0">
            <span className="text-white font-medium text-sm flex items-center gap-2">
              <Activity className="w-4 h-4 text-emerald-400" />
              Session Metrics
            </span>
            <span className="text-xs font-medium text-gray-300 bg-gray-800 px-2.5 py-0.5 rounded-full border border-gray-700 truncate max-w-[150px]">
              {planItem?.exercise?.name || "Leg Raise"}
            </span>
          </div>

          <div className="flex-1 p-3.5 flex flex-col gap-3 overflow-y-auto bg-gray-950/70">
            {/* Telemetry & Form Card */}
            <div
              className={`bg-gray-900/90 rounded-xl p-3.5 border transition-all duration-300 space-y-2.5 ${lastRepQuality === "good"
                  ? "border-green-500/60 shadow-[0_0_16px_rgba(34,197,94,0.12)]"
                  : lastRepQuality === "bad"
                    ? "border-red-500/60 shadow-[0_0_16px_rgba(239,68,68,0.12)]"
                    : "border-gray-800"
                }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold tracking-wider uppercase text-cyan-300">
                  Live Telemetry
                </span>
                <div className="flex items-center gap-2 text-xs">
                  <span
                    className={`px-2 py-0.5 rounded font-bold tracking-wide text-[11px] ${activeSide === "LEFT"
                        ? "bg-indigo-500/30 text-indigo-200 border border-indigo-400/50"
                        : activeSide === "RIGHT"
                          ? "bg-purple-500/30 text-purple-200 border border-purple-400/50"
                          : "bg-gray-700/60 text-gray-300 border border-gray-600"
                      }`}
                  >
                    {activeSide === "LEFT"
                      ? "LEFT LEG"
                      : activeSide === "RIGHT"
                        ? "RIGHT LEG"
                        : "IDLE"}
                  </span>
                  <span className="font-semibold text-gray-300">
                    State:{" "}
                    <b
                      className={
                        exerciseState === "DOWN"
                          ? "text-green-400"
                          : exerciseState === "MID"
                            ? "text-yellow-300"
                            : exerciseState === "INVALID"
                              ? "text-red-400"
                              : "text-cyan-300"
                      }
                    >
                      {exerciseState}
                    </b>
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 text-xs font-mono">
                <div className="bg-gray-950/80 border border-gray-800 rounded-lg px-2.5 py-2 text-center">
                  <span className="block text-[10px] text-gray-400 uppercase font-sans">
                    Left
                  </span>
                  <span className="text-sm font-bold text-cyan-300">{leftAngle}°</span>
                </div>
                <div className="bg-gray-950/80 border border-gray-800 rounded-lg px-2.5 py-2 text-center">
                  <span className="block text-[10px] text-gray-400 uppercase font-sans">
                    Right
                  </span>
                  <span className="text-sm font-bold text-cyan-300">{rightAngle}°</span>
                </div>
                <div className="bg-gray-950/80 border border-gray-800 rounded-lg px-2.5 py-2 text-center">
                  <span className="block text-[10px] text-gray-400 uppercase font-sans">
                    Avg
                  </span>
                  <span className="text-sm font-bold text-cyan-300">{avgAngle}°</span>
                </div>
              </div>

              <div className="bg-gray-950/70 border border-gray-800/80 rounded-lg px-3 py-2 text-xs flex items-center justify-between gap-2">
                <span className="text-gray-400 shrink-0">Feedback:</span>
                <b
                  className={`truncate ${cueType === "good"
                      ? "text-green-300"
                      : cueType === "bad"
                        ? "text-red-300"
                        : cueType === "warning"
                          ? "text-yellow-300"
                          : "text-cyan-300"
                    }`}
                >
                  {cue || `${avgAngle}°`}
                </b>
              </div>

              <div className="flex items-center justify-between text-[11px] text-gray-400 pt-0.5">
                <span>
                  Back Angle: <b className="text-gray-200">{backAngle}°</b>
                </span>
                <span>
                  Visibility:{" "}
                  <b className={visibility > 0.5 ? "text-green-300" : "text-red-400"}>
                    {Math.round(visibility * 100)}%
                  </b>
                </span>
              </div>
            </div>

            {/* Reps Card */}
            <div
              className={`bg-gray-900/90 rounded-xl p-3.5 border transition-all duration-300 space-y-3 ${lastRepQuality === "good"
                  ? "border-green-500/60 shadow-[0_0_18px_rgba(34,197,94,0.12)]"
                  : lastRepQuality === "bad"
                    ? "border-red-500/60 shadow-[0_0_18px_rgba(239,68,68,0.12)]"
                    : "border-gray-800"
                }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold tracking-wider uppercase text-gray-400">
                  Repetitions
                </span>
                {lastRepQuality === "good" && (
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-green-500/15 text-green-400 border border-green-500/40 inline-flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" /> Good Rep
                  </span>
                )}
                {lastRepQuality === "bad" && (
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-red-500/15 text-red-400 border border-red-500/40 inline-flex items-center gap-1">
                    <XCircle className="w-3 h-3" /> Bad Rep
                  </span>
                )}
              </div>

              <div>
                <div className="flex items-baseline justify-between">
                  <div className="text-3xl font-extrabold text-white tracking-tight">
                    {reps}{" "}
                    <span className="text-sm font-normal text-gray-400">
                      / {planItem.target_reps}
                    </span>
                  </div>
                  <span className="text-xs font-mono text-gray-400">{repProgressPct}%</span>
                </div>
                <div className="mt-1.5 h-2 w-full rounded-full bg-gray-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-blue-500 to-emerald-400 transition-all duration-300"
                    style={{ width: `${repProgressPct}%` }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-4 gap-2">
                <div className="bg-gray-950/80 border border-gray-800 rounded-lg p-2 text-center">
                  <p className="text-[10px] text-gray-400 font-medium">Good</p>
                  <p className="text-base font-bold text-green-400">{goodReps}</p>
                </div>
                <div className="bg-gray-950/80 border border-gray-800 rounded-lg p-2 text-center">
                  <p className="text-[10px] text-gray-400 font-medium">Bad</p>
                  <p className="text-base font-bold text-red-400">{badReps}</p>
                </div>
                <div className="bg-gray-950/80 border border-gray-800 rounded-lg p-2 text-center">
                  <p className="text-[10px] text-gray-400 font-medium">Left</p>
                  <p className="text-base font-bold text-indigo-300">{leftReps}</p>
                </div>
                <div className="bg-gray-950/80 border border-gray-800 rounded-lg p-2 text-center">
                  <p className="text-[10px] text-gray-400 font-medium">Right</p>
                  <p className="text-base font-bold text-purple-300">{rightReps}</p>
                </div>
              </div>
            </div>

            {/* MODEL (Last Rep) Card */}
            <div className="bg-gray-900/90 rounded-xl p-3.5 border border-gray-800 space-y-2.5 flex-1 flex flex-col justify-between">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold tracking-wider uppercase text-purple-300 flex items-center gap-1.5">
                    <Cpu className="w-3.5 h-3.5" />
                    Model (Last Rep)
                  </span>
                  {liveModel.lastRep?.side && (
                    <span className="text-[11px] px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-400/30 font-semibold">
                      {liveModel.lastRep.side} LEG
                    </span>
                  )}
                </div>

                {liveModel.lastRep ? (
                  <div className="space-y-2.5">
                    <div className="bg-gray-950/80 border border-gray-800 rounded-lg p-2.5 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 text-xs font-semibold text-gray-200">
                          <span
                            className={`w-2.5 h-2.5 rounded-full inline-block ${liveModel.lastRep.repQualityPercent >= 75
                                ? "bg-green-500 shadow-[0_0_6px_#22c55e]"
                                : liveModel.lastRep.repQualityPercent >= 50
                                  ? "bg-orange-400 shadow-[0_0_6px_#fb923c]"
                                  : "bg-red-500 shadow-[0_0_6px_#ef4444]"
                              }`}
                          />
                          <span>Rep {liveModel.lastRep.repNumber} Quality</span>
                        </div>
                        <span className="text-lg font-bold text-white">
                          {liveModel.lastRep.repQualityPercent}%
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-gray-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${liveModel.lastRep.repQualityPercent >= 75
                              ? "bg-green-500"
                              : liveModel.lastRep.repQualityPercent >= 50
                                ? "bg-orange-400"
                                : "bg-red-500"
                            }`}
                          style={{ width: `${liveModel.lastRep.repQualityPercent}%` }}
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5 text-xs">
                      <div className="flex items-center justify-between bg-gray-950/60 border border-gray-800/80 rounded-lg px-3 py-1.5">
                        <span className="text-gray-400">Knee-bend likelihood</span>
                        <span className="font-mono font-bold text-red-300">
                          {liveModel.lastRep.kneeBentPct}%
                        </span>
                      </div>
                      <div className="flex items-center justify-between bg-gray-950/60 border border-gray-800/80 rounded-lg px-3 py-1.5">
                        <span className="text-gray-400">Shallow likelihood</span>
                        <span className="font-mono font-bold text-orange-300">
                          {liveModel.lastRep.shallowPct}%
                        </span>
                      </div>
                    </div>
                  </div>
                ) : !liveModel.available ? (
                  <div className="bg-gray-950/60 border border-gray-800 rounded-lg p-2.5 text-xs text-gray-400">
                    Classifier unavailable. Rule-engine scoring remains active.
                  </div>
                ) : (
                  <div className="bg-gray-950/60 border border-gray-800 rounded-lg p-2.5 text-xs text-gray-400">
                    {exerciseKind === "leg_raise"
                      ? "Complete a rep for live CNN-LSTM quality evaluation."
                      : "Biomechanical rule-engine tracking active (CNN-LSTM model is Side Leg Raise only)."}
                  </div>
                )}
              </div>

              <div className="pt-2.5 border-t border-gray-800 space-y-1 text-xs">
                <div className="flex items-center justify-between text-gray-400">
                  <span>Session avg quality</span>
                  <span className="font-semibold text-purple-300">
                    {liveModel.sessionAvgQuality !== null
                      ? `${liveModel.sessionAvgQuality}% (${liveModel.scoredCount} scored)`
                      : "—"}
                  </span>
                </div>
                {planItem?.target_angle_snapshot && (
                  <div className="flex items-center justify-between text-gray-500 text-[11px]">
                    <span>Target Angle Range</span>
                    <span>
                      {planItem.target_angle_snapshot.min}° – {planItem.target_angle_snapshot.max}°
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="shrink-0 flex justify-center py-0.5">
        <button
          onClick={handleCancel}
          disabled={isAnalyzing}
          className="text-white/60 hover:text-white text-xs underline disabled:opacity-40 disabled:pointer-events-none"
        >
          Cancel Workout
        </button>
      </div>
    </div>,
    document.body
  );
}
