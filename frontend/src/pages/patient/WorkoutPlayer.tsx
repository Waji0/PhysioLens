// // src/pages/patient/WorkoutPlayer.tsx
// import { useEffect, useRef, useState } from "react";
// import Webcam from "react-webcam";
// import { PoseLandmarker, FilesetResolver, DrawingUtils } from "@mediapipe/tasks-vision";
// import { Button } from "@/components/ui";
// import { api } from "@/api/client";
// import { toast } from "sonner";

// interface WorkoutPlayerProps {
//   planItem: any;
//   onComplete: () => void;
// }

// export default function WorkoutPlayer({ planItem, onComplete }: WorkoutPlayerProps) {
//   const webcamRef = useRef<Webcam>(null);
//   const canvasRef = useRef<HTMLCanvasElement>(null);
//   const [isRunning, setIsRunning] = useState(false);
//   const [reps, setReps] = useState(0);
//   const [angle, setAngle] = useState(0);
//   const [visibility, setVisibility] = useState(1);

//   // Refs to persist state across animation frames without re-rendering
//   const stageRef = useRef<"up" | "down" | null>(null);
//   const repsRef = useRef(0);
//   const anglesRef = useRef<number[]>([]);
//   const minVisRef = useRef(1);

//   const poseLandmarkerRef = useRef<PoseLandmarker | null>(null);
//   const rafIdRef = useRef<number | null>(null);

//   // 1. Initialize MediaPipe
//   useEffect(() => {
//     let mounted = true;
//     const initMediaPipe = async () => {
//       const vision = await FilesetResolver.forVisionTasks(
//         "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm"
//       );
//       const landmarker = await PoseLandmarker.createFromOptions(vision, {
//         baseOptions: {
//           modelAssetPath: "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task",
//           delegate: "GPU"
//         },
//         runningMode: "VIDEO",
//         numPoses: 1
//       });
//       if (mounted) poseLandmarkerRef.current = landmarker;
//     };
//     initMediaPipe();
//     return () => { mounted = false; };
//   }, []);

//   // 2. Math for joint angles
//   const calculateAngle = (a: any, b: any, c: any) => {
//     const radians = Math.atan2(c.y - b.y, c.x - b.x) - Math.atan2(a.y - b.y, a.x - b.x);
//     let angle = Math.abs(radians * 180.0 / Math.PI);
//     if (angle > 180.0) angle = 360.0 - angle;
//     return angle;
//   };

//   // 3. Animation Loop
//   const processFrame = () => {
//     if (!webcamRef.current || !canvasRef.current || !poseLandmarkerRef.current) {
//       if (isRunning) rafIdRef.current = requestAnimationFrame(processFrame);
//       return;
//     }

//     const video = webcamRef.current.video;
//     const canvas = canvasRef.current;
//     const ctx = canvas.getContext("2d");

//     if (video && video.readyState >= 2 && poseLandmarkerRef.current) {
//       const results = poseLandmarkerRef.current.detectForVideo(video, performance.now());

//       ctx?.clearRect(0, 0, canvas.width, canvas.height);
//       canvas.width = video.videoWidth;
//       canvas.height = video.videoHeight;

//       if (results.landmarks && results.landmarks.length > 0) {
//         const drawingUtils = new DrawingUtils(ctx!);
//         for (const landmark of results.landmarks) {
//           drawingUtils.drawLandmarks(landmark, { color: '#10b981', radius: 2 });
//           drawingUtils.drawConnectors(landmark, PoseLandmarker.POSE_CONNECTIONS, { color: '#3b82f6', lineWidth: 2 });
//         }

//         // MediaPipe Pose Landmarks: Left Hip (23), Left Knee (25), Left Ankle (27)
//         const hip = results.landmarks[0][23];
//         const knee = results.landmarks[0][25];
//         const ankle = results.landmarks[0][27];

//         const minVis = Math.min(hip.visibility, knee.visibility, ankle.visibility);
//         setVisibility(minVis);
//         if (minVis < minVisRef.current) minVisRef.current = minVis;

//         // Only count reps if the camera can clearly see the joints (Visibility Guard)
//         if (minVis > 0.5) {
//           const currentAngle = calculateAngle(hip, knee, ankle);
//           setAngle(Math.round(currentAngle));
//           anglesRef.current.push(currentAngle);

//           // Rep Counting Logic (Flexion/Extension)
//           const FLEX_THRESHOLD = 110;   // Knee bent
//           const EXTEND_THRESHOLD = 160; // Knee straight

//           if (currentAngle > EXTEND_THRESHOLD) {
//             stageRef.current = "up";
//           } else if (currentAngle < FLEX_THRESHOLD && stageRef.current === "up") {
//             stageRef.current = "down";
//             repsRef.current += 1;
//             setReps(repsRef.current);
//           }
//         }
//       }
//     }

//     if (isRunning) {
//       rafIdRef.current = requestAnimationFrame(processFrame);
//     }
//   };

//   const handleStart = () => {
//     setIsRunning(true);
//     stageRef.current = null;
//     repsRef.current = 0;
//     anglesRef.current = [];
//     minVisRef.current = 1;
//     setReps(0);
//     rafIdRef.current = requestAnimationFrame(processFrame);
//   };

//   // 4. Submit ML Payload to FastAPI
//   const handleStop = async () => {
//     setIsRunning(false);
//     if (rafIdRef.current) cancelAnimationFrame(rafIdRef.current);

//     const avgAngle = anglesRef.current.length > 0 
//       ? anglesRef.current.reduce((a, b) => a + b, 0) / anglesRef.current.length 
//       : 0;

//     const payload = {
//       exercise_id: planItem.exercise_id,
//       plan_item_id: planItem.id,
//       reps_completed: repsRef.current,
//       target_reps: planItem.target_reps,
//       avg_joint_angle: Math.round(avgAngle * 10) / 10,
//       min_landmark_visibility: minVisRef.current
//     };

//     try {
//       const res = await api.post("/sessions/", payload);
//       toast.success(`Workout complete! Daily Score: ${res.data.daily_score}%`);
//       onComplete();
//     } catch (err) {
//       toast.error("Failed to save session");
//     }
//   };

//   return (
//     <div className="fixed inset-0 bg-black/90 z-50 flex flex-col items-center justify-center p-4">
//       <div className="relative w-full max-w-3xl aspect-video bg-gray-900 rounded-xl overflow-hidden shadow-2xl border border-gray-700">
//         <Webcam
//           ref={webcamRef}
//           mirrored={true}
//           className="absolute inset-0 w-full h-full object-cover"
//           videoConstraints={{ facingMode: "user", width: 640, height: 480 }}
//         />
//         <canvas ref={canvasRef} className="absolute inset-0 w-full h-full object-cover pointer-events-none" />

//         {/* Overlay UI */}
//         <div className="absolute top-4 left-4 bg-black/60 text-white p-4 rounded-lg backdrop-blur-sm space-y-2 border border-white/10">
//           <div className="text-4xl font-bold text-green-400">{reps} <span className="text-lg font-normal text-gray-300">/ {planItem.target_reps} reps</span></div>
//           <div className="text-sm">Angle: <b className="text-blue-300">{angle}°</b></div>
//           <div className="text-sm">Visibility: <b className={visibility > 0.5 ? "text-green-300" : "text-red-400"}>{Math.round(visibility * 100)}%</b></div>
//         </div>

//         <div className="absolute bottom-4 right-4 flex gap-2">
//           {!isRunning ? (
//             <Button onClick={handleStart} className="!bg-green-600 !text-white hover:!bg-green-700 shadow-lg">Start Exercise</Button>
//           ) : (
//             <Button onClick={handleStop} className="!bg-red-600 !text-white hover:!bg-red-700 shadow-lg">Finish & Submit</Button>
//           )}
//         </div>
//       </div>

//       <button onClick={onComplete} className="mt-6 text-white/50 hover:text-white text-sm underline">
//         Cancel Workout
//       </button>
//     </div>
//   );
// }











// // Replace the entire WorkoutPlayer.tsx with this updated version
// import { useEffect, useRef, useState } from "react";
// import Webcam from "react-webcam";
// import { PoseLandmarker, FilesetResolver, DrawingUtils } from "@mediapipe/tasks-vision";
// import { Button } from "@/components/ui";
// import { api } from "@/api/client";
// import { toast } from "sonner";
// import Coach3D from "@/three/Coach3D";
// import ExerciseReplay from "@/three/ExerciseReplay";

// interface WorkoutPlayerProps {
//   planItem: any;
//   onComplete: () => void;
// }

// export default function WorkoutPlayer({ planItem, onComplete }: WorkoutPlayerProps) {
//   const webcamRef = useRef<Webcam>(null);
//   const canvasRef = useRef<HTMLCanvasElement>(null);
//   const [isRunning, setIsRunning] = useState(false);
//   const [reps, setReps] = useState(0);
//   const [angle, setAngle] = useState(0);
//   const [visibility, setVisibility] = useState(1);

//   // Refs to persist state across animation frames
//   const stageRef = useRef<"up" | "down" | null>(null);
//   const repsRef = useRef(0);
//   const anglesRef = useRef<number[]>([]);
//   const minVisRef = useRef(1);

//   // NEW: Store landmarks for replay
//   const landmarksBuffer = useRef<Array<{ landmarks: any[]; timestamp: number }>>([]);
//   const frameTimestamps = useRef<number[]>([]);
//   const sessionStartTime = useRef<number>(0);

//   // Results state
//   const [showResults, setShowResults] = useState(false);
//   const [sessionAnalysis, setSessionAnalysis] = useState<any>(null);
//   const [showReplay, setShowReplay] = useState(false);
//   const [mistakeJoints, setMistakeJoints] = useState<string[]>([]);

//   const poseLandmarkerRef = useRef<PoseLandmarker | null>(null);
//   const rafIdRef = useRef<number | null>(null);

//   // Initialize MediaPipe
//   useEffect(() => {
//     let mounted = true;
//     const initMediaPipe = async () => {
//       const vision = await FilesetResolver.forVisionTasks(
//         "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm"
//       );
//       const landmarker = await PoseLandmarker.createFromOptions(vision, {
//         baseOptions: {
//           modelAssetPath: "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task",
//           delegate: "GPU"
//         },
//         runningMode: "VIDEO",
//         numPoses: 1
//       });
//       if (mounted) poseLandmarkerRef.current = landmarker;
//     };
//     initMediaPipe();
//     return () => { mounted = false; };
//   }, []);

//   const calculateAngle = (a: any, b: any, c: any) => {
//     const radians = Math.atan2(c.y - b.y, c.x - b.x) - Math.atan2(a.y - b.y, a.x - b.x);
//     let angle = Math.abs(radians * 180.0 / Math.PI);
//     if (angle > 180.0) angle = 360.0 - angle;
//     return angle;
//   };

//   const processFrame = () => {
//     if (!webcamRef.current || !canvasRef.current || !poseLandmarkerRef.current) {
//       if (isRunning) rafIdRef.current = requestAnimationFrame(processFrame);
//       return;
//     }

//     const video = webcamRef.current.video;
//     const canvas = canvasRef.current;
//     const ctx = canvas.getContext("2d");

//     if (video && video.readyState >= 2 && poseLandmarkerRef.current) {
//       const results = poseLandmarkerRef.current.detectForVideo(video, performance.now());

//       ctx?.clearRect(0, 0, canvas.width, canvas.height);
//       canvas.width = video.videoWidth;
//       canvas.height = video.videoHeight;

//       if (results.landmarks && results.landmarks.length > 0) {
//         const drawingUtils = new DrawingUtils(ctx!);
//         for (const landmark of results.landmarks) {
//           drawingUtils.drawLandmarks(landmark, { color: '#10b981', radius: 2 });
//           drawingUtils.drawConnectors(landmark, PoseLandmarker.POSE_CONNECTIONS, { color: '#3b82f6', lineWidth: 2 });
//         }

//         // Store landmarks for replay (every 3rd frame to save memory)
//         if (landmarksBuffer.current.length % 3 === 0) {
//           const currentTime = (performance.now() - sessionStartTime.current) / 1000;
//           landmarksBuffer.current.push({
//             landmarks: results.landmarks[0],
//             timestamp: currentTime
//           });
//         }

//         const hip = results.landmarks[0][23];
//         const knee = results.landmarks[0][25];
//         const ankle = results.landmarks[0][27];

//         const minVis = Math.min(hip.visibility, knee.visibility, ankle.visibility);
//         setVisibility(minVis);
//         if (minVis < minVisRef.current) minVisRef.current = minVis;

//         if (minVis > 0.5) {
//           const currentAngle = calculateAngle(hip, knee, ankle);
//           setAngle(Math.round(currentAngle));
//           anglesRef.current.push(currentAngle);

//           const FLEX_THRESHOLD = 110;
//           const EXTEND_THRESHOLD = 160;

//           if (currentAngle > EXTEND_THRESHOLD) {
//             stageRef.current = "up";
//           } else if (currentAngle < FLEX_THRESHOLD && stageRef.current === "up") {
//             stageRef.current = "down";
//             repsRef.current += 1;
//             setReps(repsRef.current);
//           }
//         }
//       }
//     }

//     if (isRunning) {
//       rafIdRef.current = requestAnimationFrame(processFrame);
//     }
//   };

//   const handleStart = () => {
//     setIsRunning(true);
//     stageRef.current = null;
//     repsRef.current = 0;
//     anglesRef.current = [];
//     minVisRef.current = 1;
//     landmarksBuffer.current = [];
//     frameTimestamps.current = [];
//     sessionStartTime.current = performance.now();
//     setReps(0);
//     rafIdRef.current = requestAnimationFrame(processFrame);
//   };

//   const handleStop = async () => {
//     setIsRunning(false);
//     if (rafIdRef.current) cancelAnimationFrame(rafIdRef.current);

//     const avgAngle = anglesRef.current.length > 0 
//       ? anglesRef.current.reduce((a, b) => a + b, 0) / anglesRef.current.length 
//       : 0;

//     // Prepare payload with landmarks for Neural-Stride analysis
//     const payload = {
//       exercise_id: planItem.exercise_id,
//       plan_item_id: planItem.id,
//       reps_completed: repsRef.current,
//       target_reps: planItem.target_reps,
//       avg_joint_angle: Math.round(avgAngle * 10) / 10,
//       min_landmark_visibility: minVisRef.current,
//       // NEW: Send landmarks to backend
//       landmarks_list: landmarksBuffer.current.map(f => 
//         f.landmarks.map((lm: any) => ({
//           x: lm.x,
//           y: lm.y,
//           z: lm.z,
//           visibility: lm.visibility
//         }))
//       ),
//       timestamps: landmarksBuffer.current.map(f => f.timestamp)
//     };

//     try {
//       const res = await api.post("/sessions/analyze", payload);
//       setSessionAnalysis(res.data);

//       // Extract mistake joints from Neural-Stride analysis
//       const issues = res.data.issues_summary || [];
//       const joints = issues.map((issue: any) => {
//         if (issue.code === 'KNEE_BENT') return 'knee';
//         if (issue.code === 'SHALLOW') return 'thigh';
//         return '';
//       }).filter((j: string) => j);
//       setMistakeJoints(joints);

//       toast.success(`Workout complete! Daily Score: ${res.data.daily_score}%`);
//       setShowResults(true);
//     } catch (err: any) {
//       toast.error(err.response?.data?.detail || "Failed to save session");
//       onComplete();
//     }
//   };

//   const handleShowReplay = () => {
//     setShowResults(false);
//     setShowReplay(true);
//   };

//   if (showReplay && sessionAnalysis) {
//     return (
//       <ExerciseReplay
//         frames={landmarksBuffer.current}
//         mistakeJoints={mistakeJoints}
//         onClose={() => {
//           setShowReplay(false);
//           onComplete();
//         }}
//       />
//     );
//   }

//   if (showResults && sessionAnalysis) {
//     return (
//       <div className="fixed inset-0 bg-black/90 z-50 flex items-center justify-center p-4">
//         <div className="bg-white rounded-xl p-8 max-w-2xl w-full space-y-6">
//           <h2 className="text-3xl font-bold text-gray-900">Workout Complete! 🎉</h2>

//           <div className="grid grid-cols-2 gap-4">
//             <div className="bg-blue-50 p-4 rounded-lg">
//               <p className="text-sm text-gray-600">Daily Score</p>
//               <p className="text-3xl font-bold text-blue-600">{sessionAnalysis.daily_score}%</p>
//             </div>
//             <div className="bg-green-50 p-4 rounded-lg">
//               <p className="text-sm text-gray-600">Reps Completed</p>
//               <p className="text-3xl font-bold text-green-600">{sessionAnalysis.reps_completed} / {planItem.target_reps}</p>
//             </div>
//           </div>

//           {sessionAnalysis.issues_summary && sessionAnalysis.issues_summary.length > 0 && (
//             <div className="bg-yellow-50 p-4 rounded-lg">
//               <p className="text-sm font-medium text-gray-700 mb-2">Form Issues Detected:</p>
//               <ul className="space-y-1">
//                 {sessionAnalysis.issues_summary.map((issue: any, idx: number) => (
//                   <li key={idx} className="text-sm text-gray-600">
//                     • {issue.display_text} ({issue.count} times)
//                   </li>
//                 ))}
//               </ul>
//             </div>
//           )}

//           <div className="flex gap-3">
//             <Button onClick={handleShowReplay} className="flex-1">
//               Show Me How to Fix It (3D Replay)
//             </Button>
//             <Button onClick={onComplete} variant="outline" className="flex-1">
//               Done
//             </Button>
//           </div>
//         </div>
//       </div>
//     );
//   }

//   return (
//     <div className="fixed inset-0 bg-black/90 z-50 flex flex-col items-center justify-center p-4">
//       <div className="w-full max-w-6xl h-[calc(100vh-8rem)] flex gap-4">
//         {/* LEFT: 3D Coach Demonstration */}
//         <div className="flex-1 bg-white rounded-xl overflow-hidden shadow-2xl border border-gray-200">
//           <div className="h-12 bg-gray-900 flex items-center px-4">
//             <span className="text-white font-medium">💪 Ideal Form (3D Coach)</span>
//           </div>
//           <div className="h-[calc(100%-3rem)]">
//             <Coach3D 
//               exercise="side_leg_raise" 
//               mode="demonstration"
//             />
//           </div>
//         </div>

//         {/* RIGHT: Webcam with MediaPipe */}
//         <div className="flex-1 relative bg-gray-900 rounded-xl overflow-hidden shadow-2xl border border-gray-700">
//           <div className="h-12 bg-gray-900 flex items-center px-4">
//             <span className="text-white font-medium">📹 Your Form (Live)</span>
//           </div>
//           <div className="h-[calc(100%-3rem)] relative">
//             <Webcam
//               ref={webcamRef}
//               mirrored={true}
//               className="absolute inset-0 w-full h-full object-cover"
//               videoConstraints={{ facingMode: "user", width: 640, height: 480 }}
//             />
//             <canvas ref={canvasRef} className="absolute inset-0 w-full h-full object-cover pointer-events-none" />

//             {/* Overlay UI */}
//             <div className="absolute top-4 left-4 bg-black/60 text-white p-4 rounded-lg backdrop-blur-sm space-y-2 border border-white/10">
//               <div className="text-4xl font-bold text-green-400">{reps} <span className="text-lg font-normal text-gray-300">/ {planItem.target_reps} reps</span></div>
//               <div className="text-sm">Angle: <b className="text-blue-300">{angle}°</b></div>
//               <div className="text-sm">Visibility: <b className={visibility > 0.5 ? "text-green-300" : "text-red-400"}>{Math.round(visibility * 100)}%</b></div>
//             </div>

//             <div className="absolute bottom-4 right-4 flex gap-2">
//               {!isRunning ? (
//                 <Button onClick={handleStart} className="!bg-green-600 !text-white hover:!bg-green-700 shadow-lg">Start Exercise</Button>
//               ) : (
//                 <Button onClick={handleStop} className="!bg-red-600 !text-white hover:!bg-red-700 shadow-lg">Finish & Submit</Button>
//               )}
//             </div>
//           </div>
//         </div>
//       </div>

//       <button onClick={onComplete} className="mt-6 text-white/50 hover:text-white text-sm underline">
//         Cancel Workout
//       </button>
//     </div>
//   );
// }







// // src/pages/patient/WorkoutPlayer.tsx
// import { useEffect, useRef, useState } from "react";
// import Webcam from "react-webcam";
// import { PoseLandmarker, FilesetResolver, DrawingUtils } from "@mediapipe/tasks-vision";
// import { Button } from "@/components/ui";
// import { api } from "@/api/client";
// import { toast } from "sonner";
// import Coach3D from "@/three/Coach3D";
// // import ExerciseReplay, { ReplayFrame } from "@/three/ExerciseReplay";
// import ExerciseReplay from "@/three/ExerciseReplay";
// import type { ReplayFrame } from "@/three/ExerciseReplay";

// // Neural-Stride constants (kept identical)
// const RAISE_ANGLE_THRESHOLD = 45;
// const SHALLOW_RAISE_THRESHOLD = 25;
// const KNEE_STRAIGHT_THRESHOLD = 168;
// const MIN_UP_FRAMES = 5;

// interface WorkoutPlayerProps {
//   planItem: any;
//   onComplete: () => void;
// }

// export default function WorkoutPlayer({ planItem, onComplete }: WorkoutPlayerProps) {
//   const webcamRef = useRef<Webcam>(null);
//   const canvasRef = useRef<HTMLCanvasElement>(null);

//   const [isRunning, setIsRunning] = useState(false);
//   const [reps, setReps] = useState(0);
//   const [angle, setAngle] = useState(0);
//   const [visibility, setVisibility] = useState(1);
//   const [ready, setReady] = useState(false);
//   const [readyMsg, setReadyMsg] = useState("Stand facing the camera with feet together");
//   const [cue, setCue] = useState("");

//   const [showResults, setShowResults] = useState(false);
//   const [showReplay, setShowReplay] = useState(false);
//   const [analysis, setAnalysis] = useState<any>(null);

//   // Neural-Stride state machine (mirrors leg_raise.py)
//   const st = useRef({
//     state: "UP", debCount: 0, debLast: "UP",
//     repStarted: false, peak: 0, upFrames: 0, kneeBentDuringRep: false,
//     smooth: 0, side: "RIGHT" as "LEFT" | "RIGHT",
//     reps: 0,
//   });
//   const landmarksBuf = useRef<any[]>([]);
//   const timestampsBuf = useRef<number[]>([]);
//   const replayFrames = useRef<ReplayFrame[]>([]);
//   const startTs = useRef(0);

//   const poseRef = useRef<PoseLandmarker | null>(null);
//   const rafRef = useRef<number | null>(null);

//   useEffect(() => {
//     let mounted = true;
//     (async () => {
//       const vision = await FilesetResolver.forVisionTasks(
//         "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm"
//       );
//       const landmarker = await PoseLandmarker.createFromOptions(vision, {
//         baseOptions: {
//           modelAssetPath: "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task",
//           delegate: "GPU",
//         },
//         runningMode: "VIDEO",
//         numPoses: 1,
//       });
//       if (mounted) poseRef.current = landmarker;
//     })();
//     return () => { mounted = false; };
//   }, []);

//   const abduction = (hip: any, ankle: any) => {
//     const dx = ankle.x - hip.x;
//     const dy = ankle.y - hip.y;
//     if (Math.abs(dy) < 1e-6) return 90;
//     return Math.abs((Math.atan2(Math.abs(dx), dy) * 180) / Math.PI);
//   };

//   const kneeAngle = (hip: any, knee: any, ankle: any) => {
//     const a = [hip.x * 640, hip.y * 480], b = [knee.x * 640, knee.y * 480], c = [ankle.x * 640, ankle.y * 480];
//     const rad = Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(a[1] - b[1], a[0] - b[0]);
//     let ang = Math.abs((rad * 180) / Math.PI);
//     if (ang > 180) ang = 360 - ang;
//     return ang;
//   };

//   const processFrame = () => {
//     const video = webcamRef.current?.video;
//     const canvas = canvasRef.current;
//     const ctx = canvas?.getContext("2d");

//     if (video && canvas && ctx && video.readyState >= 2 && poseRef.current) {
//       const results = poseRef.current.detectForVideo(video, performance.now());

//       canvas.width = video.videoWidth;
//       canvas.height = video.videoHeight;
//       ctx.clearRect(0, 0, canvas.width, canvas.height);

//       if (results.landmarks && results.landmarks.length > 0) {
//         const lm = results.landmarks[0];
//         new DrawingUtils(ctx).drawConnectors(lm, PoseLandmarker.POSE_CONNECTIONS, { color: "#22d3ee", lineWidth: 2 });
//         new DrawingUtils(ctx).drawLandmarks(lm, { color: "#4ade80", radius: 2 });

//         const ls = lm[11], rs = lm[12], lh = lm[23], rh = lm[24], lk = lm[25], rk = lm[26], la = lm[27], ra = lm[28];
//         const inFrame = [lh, rh, la, ra].every((p) => p.visibility >= 0.5 && p.y >= 0 && p.y <= 1);
//         const minVis = Math.min(lh.visibility, rh.visibility, la.visibility, ra.visibility);
//         setVisibility(minVis);

//         const upright = Math.abs(ls.y - rs.y) < 0.06 && Math.abs(lh.y - rh.y) < 0.06;
//         setReady(inFrame && upright);
//         if (!inFrame) setReadyMsg("Step back — get your FULL body in frame");
//         else if (!upright) setReadyMsg("Stand upright, facing the camera");

//         if (inFrame) {
//           const leftAbd = abduction(lh, la);
//           const rightAbd = abduction(rh, ra);
//           const side: "LEFT" | "RIGHT" = Math.abs(leftAbd - rightAbd) < 5
//             ? st.current.side
//             : leftAbd > rightAbd ? "LEFT" : "RIGHT";
//           const activeAbd = side === "LEFT" ? leftAbd : rightAbd;

//           st.current.side = side;
//           st.current.smooth = st.current.smooth * 0.6 + activeAbd * 0.4;
//           const smooth = st.current.smooth;
//           setAngle(Math.round(smooth));

//           const kHip = side === "LEFT" ? lh : rh;
//           const kKnee = side === "LEFT" ? lk : rk;
//           const kAnkle = side === "LEFT" ? la : ra;
//           const kAng = kneeAngle(kHip, kKnee, kAnkle);

//           // --- Neural-Stride state machine ---
//           const raw = smooth >= RAISE_ANGLE_THRESHOLD ? "DOWN" : smooth >= 15 ? "MID" : "UP";
//           if (raw === st.current.debLast) st.current.debCount = 0;
//           else {
//             st.current.debCount += 1;
//             if (st.current.debCount >= 3) { st.current.state = raw; st.current.debCount = 0; }
//           }
//           st.current.debLast = raw;

//           const frameIssues: string[] = [];
//           if (kAng < KNEE_STRAIGHT_THRESHOLD && smooth >= 15) {
//             frameIssues.push("KNEE_BENT");
//             if (st.current.repStarted) st.current.kneeBentDuringRep = true;
//             setCue("Keep your knee straight!");
//           } else if (st.current.repStarted && st.current.peak < RAISE_ANGLE_THRESHOLD) {
//             frameIssues.push("SHALLOW");
//             setCue("Raise your leg higher!");
//           } else if (!st.current.repStarted) {
//             setCue("");
//           }

//           if (!st.current.repStarted && (st.current.state === "MID" || st.current.state === "DOWN")) {
//             st.current.repStarted = true;
//             st.current.peak = 0;
//             st.current.kneeBentDuringRep = false;
//           }
//           if (st.current.repStarted) st.current.peak = Math.max(st.current.peak, smooth);

//           if (st.current.state === "UP") {
//             st.current.upFrames += 1;
//             if (st.current.repStarted && st.current.upFrames >= MIN_UP_FRAMES && st.current.peak >= SHALLOW_RAISE_THRESHOLD) {
//               st.current.reps += 1;
//               setReps(st.current.reps);
//               st.current.repStarted = false;
//               setCue(st.current.peak < RAISE_ANGLE_THRESHOLD || st.current.kneeBentDuringRep ? "" : "Good rep! 👍");
//             }
//           } else {
//             st.current.upFrames = 0;
//           }

//           // Record for replay + backend (every 2nd frame)
//           const t = (performance.now() - startTs.current) / 1000;
//           if (replayFrames.current.length % 2 === 0) {
//             replayFrames.current.push({ abduction: smooth, issues: frameIssues, timestamp: t });
//           }
//           if (landmarksBuf.current.length < 3000) {
//             landmarksBuf.current.push(lm.map((p: any) => ({ x: p.x, y: p.y, z: p.z, visibility: p.visibility })));
//             timestampsBuf.current.push(t);
//           }
//         }
//       }
//     }

//     if (isRunning) rafRef.current = requestAnimationFrame(processFrame);
//   };

//   const handleStart = () => {
//     st.current = { state: "UP", debCount: 0, debLast: "UP", repStarted: false, peak: 0, upFrames: 0, kneeBentDuringRep: false, smooth: 0, side: "RIGHT", reps: 0 };
//     landmarksBuf.current = [];
//     timestampsBuf.current = [];
//     replayFrames.current = [];
//     startTs.current = performance.now();
//     setReps(0);
//     setIsRunning(true);
//     rafRef.current = requestAnimationFrame(processFrame);
//   };

//   const handleStop = async () => {
//     setIsRunning(false);
//     if (rafRef.current) cancelAnimationFrame(rafRef.current);

//     const payload = {
//       exercise_id: planItem.exercise_id,
//       plan_item_id: planItem.id,
//       reps_completed: st.current.reps,
//       target_reps: planItem.target_reps,
//       avg_joint_angle: Math.round(st.current.peak * 10) / 10,
//       min_landmark_visibility: 1.0,
//       landmarks_list: landmarksBuf.current,
//       timestamps: timestampsBuf.current,
//     };

//     try {
//       const res = await api.post("/sessions/analyze", payload);
//       setAnalysis(res.data);
//       setShowResults(true);
//       toast.success(`Session analyzed! Form accuracy: ${res.data.analysis?.clean_percentage ?? res.data.daily_score}%`);
//     } catch (err: any) {
//       toast.error(err.response?.data?.detail || "Analysis failed");
//       onComplete();
//     }
//   };

//   if (showReplay) {
//     return (
//       <ExerciseReplay
//         frames={replayFrames.current}
//         side={st.current.side}
//         onClose={() => { setShowReplay(false); onComplete(); }}
//       />
//     );
//   }

//   // if (showResults && analysis) {
//   //   const a = analysis.analysis ?? analysis;
//   //   return (
//   //     <div className="fixed inset-0 bg-black/90 z-50 flex items-center justify-center p-4">
//   //       <div className="bg-white rounded-xl p-8 max-w-2xl w-full space-y-6 max-h-[90vh] overflow-y-auto">
//   //         <h2 className="text-3xl font-bold text-gray-900">Workout Complete! 🎉</h2>

//   //         <div className="grid grid-cols-3 gap-4">
//   //           <div className="bg-blue-50 p-4 rounded-lg">
//   //             <p className="text-sm text-gray-600">Form Accuracy</p>
//   //             <p className="text-3xl font-bold text-blue-600">{a.clean_percentage ?? 0}%</p>
//   //           </div>
//   //           <div className="bg-green-50 p-4 rounded-lg">
//   //             <p className="text-sm text-gray-600">Reps</p>
//   //             <p className="text-3xl font-bold text-green-600">{a.total_reps ?? 0} / {planItem.target_reps}</p>
//   //           </div>
//   //           <div className="bg-purple-50 p-4 rounded-lg">
//   //             <p className="text-sm text-gray-600">Clean Reps</p>
//   //             <p className="text-3xl font-bold text-purple-600">{a.clean_reps ?? 0}</p>
//   //           </div>
//   //         </div>

//   //         <div className="bg-yellow-50 p-4 rounded-lg">
//   //           <p className="text-sm font-medium text-gray-700 mb-2">Neural-Stride Form Report:</p>
//   //           <p className="text-sm text-gray-600">{a.form_issues || "None — perfect form!"}</p>
//   //         </div>

//   //         <div className="flex gap-3">
//   //           <Button onClick={() => setShowReplay(true)} className="flex-1">
//   //              Show Me How to Fix It (3D Replay)
//   //           </Button>
//   //           <Button onClick={onComplete} variant="outline" className="flex-1">Done</Button>
//   //         </div>
//   //       </div>
//   //     </div>
//   //   );
//   // }

//   if (showResults && analysis) {
//   const a = analysis.analysis ?? analysis;
//   const ruleEngine = a.rule_engine ?? a;
//   const classifier = a.classifier;
//   const classifierSummary = classifier?.session_summary;

//   return (
//     <div className="fixed inset-0 bg-black/90 z-50 flex items-center justify-center p-4">
//       <div className="bg-white rounded-xl p-8 max-w-2xl w-full space-y-6 max-h-[90vh] overflow-y-auto">
//         <h2 className="text-3xl font-bold text-gray-900">Workout Complete! 🎉</h2>

//         {/* Main Stats */}
//         <div className="grid grid-cols-3 gap-4">
//           <div className="bg-blue-50 p-4 rounded-lg">
//             <p className="text-sm text-gray-600">Daily Score</p>
//             <p className="text-3xl font-bold text-blue-600">
//               {analysis.daily_score ?? a.recommended_score ?? 0}%
//             </p>
//           </div>
//           <div className="bg-green-50 p-4 rounded-lg">
//             <p className="text-sm text-gray-600">Reps</p>
//             <p className="text-3xl font-bold text-green-600">
//               {ruleEngine.total_reps ?? 0} / {planItem.target_reps}
//             </p>
//           </div>
//           <div className="bg-purple-50 p-4 rounded-lg">
//             <p className="text-sm text-gray-600">Clean Reps</p>
//             <p className="text-3xl font-bold text-purple-600">
//               {ruleEngine.clean_reps ?? 0}
//             </p>
//           </div>
//         </div>

//         {/* Rule Engine Issues */}
//         <div className="bg-yellow-50 p-4 rounded-lg">
//           <p className="text-sm font-medium text-gray-700 mb-2">
//             📋 Rule Engine Analysis (Neural-Stride)
//           </p>
//           <p className="text-sm text-gray-600">
//             {ruleEngine.form_issues || "None — perfect form!"}
//           </p>
//           {ruleEngine.rep_details && ruleEngine.rep_details.length > 0 && (
//             <div className="mt-3 space-y-1">
//               <p className="text-xs font-medium text-gray-500">Per-Rep Breakdown:</p>
//               {ruleEngine.rep_details.slice(0, 5).map((rep: any, idx: number) => (
//                 <div key={idx} className="text-xs text-gray-600 flex justify-between">
//                   <span>Rep {rep.rep}:</span>
//                   <span className={rep.clean ? "text-green-600" : "text-red-600"}>
//                     {rep.clean ? "✓ Clean" : `✗ ${rep.issues.join(", ")}`}
//                   </span>
//                 </div>
//               ))}
//               {ruleEngine.rep_details.length > 5 && (
//                 <p className="text-xs text-gray-400 italic">
//                   ...and {ruleEngine.rep_details.length - 5} more reps
//                 </p>
//               )}
//             </div>
//           )}
//         </div>

//         {/* CNN-LSTM Classifier Results */}
//         {classifier?.available && classifierSummary && (
//           <div className="bg-purple-50 p-4 rounded-lg border-2 border-purple-200">
//             <p className="text-sm font-medium text-gray-700 mb-2">
//               🤖 CNN-LSTM ML Quality Analysis
//             </p>

//             <div className="grid grid-cols-3 gap-3 mb-3">
//               <div className="bg-white p-3 rounded">
//                 <p className="text-xs text-gray-500">Avg Quality</p>
//                 <p className="text-xl font-bold text-purple-600">
//                   {classifierSummary.avg_rep_quality_percent}%
//                 </p>
//               </div>
//               <div className="bg-white p-3 rounded">
//                 <p className="text-xs text-gray-500">Knee Bend Likelihood</p>
//                 <p className="text-xl font-bold text-red-600">
//                   {classifierSummary.avg_fault_percent?.knee_bent}%
//                 </p>
//               </div>
//               <div className="bg-white p-3 rounded">
//                 <p className="text-xs text-gray-500">Shallow Raise Likelihood</p>
//                 <p className="text-xl font-bold text-orange-600">
//                   {classifierSummary.avg_fault_percent?.shallow}%
//                 </p>
//               </div>
//             </div>

//             <div className="text-xs text-gray-500 bg-white p-2 rounded">
//               <p className="mb-1">
//                 <strong>Flagged Reps:</strong>{" "}
//                 Knee bent: {classifierSummary.flagged_reps?.knee_bent ?? 0},{" "}
//                 Shallow: {classifierSummary.flagged_reps?.shallow ?? 0}
//               </p>
//               <p>
//                 <strong>Clean Reps:</strong> {classifierSummary.clean_reps ?? 0} / {classifierSummary.total_reps ?? 0}
//               </p>
//             </div>

//             <p className="text-xs text-gray-400 mt-2 italic">
//               ℹ️ These are probability scores (likelihood faults occurred), not severity percentages.
//             </p>
//           </div>
//         )}

//         {!classifier?.available && (
//           <div className="bg-gray-50 p-4 rounded-lg border border-gray-200">
//             <p className="text-sm text-gray-500">
//               ⚠️ CNN-LSTM classifier not available. Using rule-engine analysis only.
//             </p>
//           </div>
//         )}

//         {/* Action Buttons */}
//         <div className="flex gap-3">
//           <Button onClick={() => setShowReplay(true)} className="flex-1">
//             🎬 Show Me How to Fix It (3D Replay)
//           </Button>
//           <Button onClick={onComplete} variant="outline" className="flex-1">
//             Done
//           </Button>
//         </div>
//       </div>
//     </div>
//   );
// }

//   return (
//     <div className="fixed inset-0 bg-black/90 z-50 flex flex-col items-center justify-center p-4">
//       <div className="w-full max-w-6xl h-[calc(100vh-8rem)] flex gap-4">
//         {/* LEFT: Y-Bot 3D Coach */}
//         <div className="flex-1 bg-white rounded-xl overflow-hidden shadow-2xl border border-gray-200">
//           <div className="h-12 bg-gray-900 flex items-center px-4">
//             <span className="text-white font-medium">💪 Ideal Form — Y-Bot Coach</span>
//           </div>
//           <div className="h-[calc(100%-3rem)]">
//             <Coach3D mode="demo" />
//           </div>
//         </div>

//         {/* RIGHT: Webcam + MediaPipe */}
//         <div className="flex-1 relative bg-gray-900 rounded-xl overflow-hidden shadow-2xl border border-gray-700">
//           <div className="h-12 bg-gray-900 flex items-center px-4">
//             <span className="text-white font-medium">📹 Your Form (Live)</span>
//           </div>
//           <div className="h-[calc(100%-3rem)] relative bg-black">
//             <Webcam
//               ref={webcamRef}
//               audio={false}
//               mirrored={true}
//               className="absolute inset-0 w-full h-full object-cover"
//               videoConstraints={{ facingMode: "user", width: 1280, height: 720 }}
//             />
//             <canvas ref={canvasRef} className="absolute inset-0 w-full h-full object-cover pointer-events-none" />

//             {!ready && (
//               <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-yellow-500/90 text-black px-6 py-3 rounded-lg font-bold text-center">
//                 ⚠️ {readyMsg}
//               </div>
//             )}

//             <div className="absolute top-4 left-4 bg-black/60 text-white p-4 rounded-lg backdrop-blur-sm space-y-2 border border-white/10">
//               <div className="text-4xl font-bold text-green-400">{reps} <span className="text-lg font-normal text-gray-300">/ {planItem.target_reps} reps</span></div>
//               <div className="text-sm">Raise angle: <b className="text-blue-300">{angle}°</b> (target 45°)</div>
//               <div className="text-sm">Side: <b className="text-purple-300">{st.current.side}</b> • Visibility: <b className={visibility > 0.5 ? "text-green-300" : "text-red-400"}>{Math.round(visibility * 100)}%</b></div>
//               {cue && <div className="text-sm font-bold text-yellow-300">{cue}</div>}
//             </div>

//             <div className="absolute bottom-4 right-4">
//               {!isRunning ? (
//                 <Button onClick={handleStart} className="!bg-green-600 !text-white hover:!bg-green-700 shadow-lg">Start Exercise</Button>
//               ) : (
//                 <Button onClick={handleStop} className="!bg-red-600 !text-white hover:!bg-red-700 shadow-lg">Finish & Analyze</Button>
//               )}
//             </div>
//           </div>
//         </div>
//       </div>

//       <button onClick={onComplete} className="mt-6 text-white/50 hover:text-white text-sm underline">Cancel Workout</button>
//     </div>
//   );
// }













// src/pages/patient/WorkoutPlayer.tsx
import { memo, useEffect, useRef, useState } from "react";
import Webcam from "react-webcam";
import { PoseLandmarker, FilesetResolver, DrawingUtils } from "@mediapipe/tasks-vision";
import { Button } from "@/components/ui";
import { api } from "@/api/client";
import { toast } from "sonner";
import Coach3D from "@/three/Coach3D";
// import ExerciseReplay, { ReplayFrame } from "@/three/ExerciseReplay";
import ExerciseReplay from "@/three/ExerciseReplay";
import type { ReplayFrame } from "@/three/ExerciseReplay";

const MemoCoach3D = memo(Coach3D);

// Neural-Stride constants (kept identical)
const RAISE_ANGLE_THRESHOLD = 45;
const SHALLOW_RAISE_THRESHOLD = 25;
const KNEE_STRAIGHT_THRESHOLD = 168;
const MIN_UP_FRAMES = 5;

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
  const [ready, setReady] = useState(false);
  const [readyMsg, setReadyMsg] = useState("Stand facing the camera with feet together");
  const [cue, setCue] = useState("");
  const [cueType, setCueType] = useState<"good" | "bad" | "warning" | "neutral">("neutral");

  const [showResults, setShowResults] = useState(false);
  const [showReplay, setShowReplay] = useState(false);
  const [analysis, setAnalysis] = useState<any>(null);

  const st = useRef({
    state: "UP",
    debCount: 0,
    repStarted: false,
    peak: 0,
    upFrames: 0,
    kneeBentDuringRep: false,
    smooth: 0,
    side: "RIGHT" as "LEFT" | "RIGHT",
    reps: 0,
    goodReps: 0,
    badReps: 0,
    leftReps: 0,
    rightReps: 0,
    repLeftFrames: 0,
    repRightFrames: 0,
    lastRepQuality: null as "good" | "bad" | null,
  });
  const landmarksBuf = useRef<any[]>([]);
  const timestampsBuf = useRef<number[]>([]);
  const currentRepFramesRef = useRef<any[]>([]);
  const scoredQualitiesRef = useRef<number[]>([]);
  const fpsFramesRef = useRef<number[]>([]);
  const replayFrames = useRef<ReplayFrame[]>([]);
  const startTs = useRef(0);

  const voiceEnabledRef = useRef(true);
  const lastPostureVoiceRef = useRef<string | null>(null);
  const lastPostureVoiceTimeRef = useRef<number>(0);

  const poseRef = useRef<PoseLandmarker | null>(null);
  const drawingUtilsRef = useRef<DrawingUtils | null>(null);
  const lastHudSyncRef = useRef<number>(0);
  const lastDetectTsRef = useRef<number>(0);
  const rafRef = useRef<number | null>(null);

  const runningRef = useRef(false);   // ← ADD (loop control that survives closures)

  const stopWebcamStream = () => {
    const stream = webcamRef.current?.video?.srcObject as MediaStream | null | undefined;
    if (stream) {
      stream.getTracks().forEach((t) => t.stop());
    }
  };

  useEffect(() => {
    let mounted = true;
    (async () => {
      const vision = await FilesetResolver.forVisionTasks(
        "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm"
      );
      const landmarker = await PoseLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task",
          delegate: "GPU",
        },
        runningMode: "VIDEO",
        numPoses: 1,
      });
      if (mounted) {
        poseRef.current = landmarker;
      } else {
        landmarker.close();
      }
    })();
    return () => {
      mounted = false;
      if (poseRef.current) {
        poseRef.current.close();
        poseRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    return () => {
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

  const kneeAngle = (hip: any, knee: any, ankle: any) => {
    const a = [hip.x * 640, hip.y * 480], b = [knee.x * 640, knee.y * 480], c = [ankle.x * 640, ankle.y * 480];
    const rad = Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(a[1] - b[1], a[0] - b[0]);
    let ang = Math.abs((rad * 180) / Math.PI);
    if (ang > 180) ang = 360 - ang;
    return ang;
  };

  const processFrame = () => {
    if (!runningRef.current) return;

    const video = webcamRef.current?.video;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");

    if (video && canvas && ctx && video.readyState >= 2 && poseRef.current) {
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

      const detectTs = nowMs > lastDetectTsRef.current ? nowMs : lastDetectTsRef.current + 1;
      lastDetectTsRef.current = detectTs;
      const results = poseRef.current.detectForVideo(video, detectTs);

      if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        drawingUtilsRef.current = new DrawingUtils(ctx);
      } else if (!drawingUtilsRef.current) {
        drawingUtilsRef.current = new DrawingUtils(ctx);
      }

      // Draw the exact video frame that was just analyzed so landmarks stay locked to the body
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

      if (results.landmarks && results.landmarks.length > 0) {
        const lm = results.landmarks[0];

        // Color coding: RED for bad rep, GREEN for good rep (NOT movement state)
        let skeletonColor = "#22c55e"; // default vibrant green
        let landmarkColor = "#4ade80";

        if (st.current.repStarted) {
          // While rep is in progress: fault turns skeleton red immediately
          if (st.current.kneeBentDuringRep) {
            skeletonColor = "#ef4444"; // Bad rep form -> Red
            landmarkColor = "#f87171";
          } else {
            skeletonColor = "#22c55e"; // Good rep form -> Green
            landmarkColor = "#4ade80";
          }
        } else if (st.current.lastRepQuality === "bad") {
          // Completed rep was bad -> Red
          skeletonColor = "#ef4444";
          landmarkColor = "#f87171";
        } else if (st.current.lastRepQuality === "good") {
          // Completed rep was good -> Green
          skeletonColor = "#22c55e";
          landmarkColor = "#4ade80";
        }

        drawingUtilsRef.current.drawConnectors(lm, PoseLandmarker.POSE_CONNECTIONS, { color: skeletonColor, lineWidth: 3 });
        drawingUtilsRef.current.drawLandmarks(lm, { color: landmarkColor, radius: 3 });

        const ls = lm[11], rs = lm[12], lh = lm[23], rh = lm[24], lk = lm[25], rk = lm[26], la = lm[27], ra = lm[28];
        const inFrame = [lh, rh, la, ra].every((p) => p.visibility >= 0.5 && p.y >= 0 && p.y <= 1);
        const minVis = Math.min(lh.visibility, rh.visibility, la.visibility, ra.visibility);
        if (shouldSyncHud) {
          setVisibility(minVis);
        }

        const upright = Math.abs(ls.y - rs.y) < 0.06 && Math.abs(lh.y - rh.y) < 0.06;
        setReady(inFrame && upright);
        if (!inFrame) {
          setReadyMsg("Step back — get your FULL body in frame");
          setExerciseState("INVALID");
          setActiveSide(null);
        } else if (!upright) {
          setReadyMsg("Stand upright, facing the camera");
        }

        if (inFrame) {
          const leftAbd = abduction(lh, la);
          const rightAbd = abduction(rh, ra);
          if (shouldSyncHud) {
            setLeftAngle(Math.round(leftAbd));
            setRightAngle(Math.round(rightAbd));
          }

          const detectedSide: "LEFT" | "RIGHT" | null =
            Math.abs(leftAbd - rightAbd) < 5
              ? null
              : leftAbd > rightAbd
                ? "LEFT"
                : "RIGHT";
          setActiveSide(detectedSide);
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
            kAng = kneeAngle(kHip, kKnee, kAnkle);
            kneeStraight = kAng >= KNEE_STRAIGHT_THRESHOLD;
          }

          // --- Neural-Stride state machine (StateDebouncer parity) ---
          const raw = smooth >= RAISE_ANGLE_THRESHOLD ? "DOWN" : smooth >= 15 ? "MID" : "UP";
          if (raw === st.current.state) {
            st.current.debCount = 0;
          } else {
            st.current.debCount += 1;
            if (st.current.debCount >= 3) {
              st.current.state = raw;
              st.current.debCount = 0;
            }
          }
          setExerciseState(st.current.state as "UP" | "MID" | "DOWN");

          const frameIssues: string[] = [];
          if (!kneeStraight && smooth >= 15) {
            frameIssues.push("KNEE_BENT");
            if (st.current.repStarted) {
              st.current.kneeBentDuringRep = true;
              setCue("⚠️ Keep your knee straight!");
              setCueType("bad");
              speakVoice("Straighten your knee", "posture");
            }
          } else if (st.current.repStarted && st.current.peak < RAISE_ANGLE_THRESHOLD) {
            frameIssues.push("SHALLOW");
            if (!st.current.kneeBentDuringRep) {
              setCue("Raise your leg higher!");
              setCueType("neutral");
            }
          } else if (st.current.repStarted && !st.current.kneeBentDuringRep && smooth >= RAISE_ANGLE_THRESHOLD) {
            setCue("✓ Good height! Now lower slowly");
            setCueType("good");
          } else if (!st.current.repStarted && !st.current.lastRepQuality) {
            setCue("");
            setCueType("neutral");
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
              currentRepFramesRef.current.push(
                lm.map((p: any) => ({ x: p.x, y: p.y, z: p.z, visibility: p.visibility }))
              );
            }
          }

          if (st.current.state === "UP") {
            st.current.upFrames += 1;
            if (st.current.repStarted && st.current.upFrames >= MIN_UP_FRAMES && st.current.peak >= SHALLOW_RAISE_THRESHOLD) {
              st.current.reps += 1;
              const completedRepNumber = st.current.reps;
              setReps(completedRepNumber);

              const completedSide: "LEFT" | "RIGHT" =
                st.current.repLeftFrames >= st.current.repRightFrames ? "LEFT" : "RIGHT";
              if (completedSide === "LEFT") {
                st.current.leftReps += 1;
                setLeftReps(st.current.leftReps);
              } else {
                st.current.rightReps += 1;
                setRightReps(st.current.rightReps);
              }

              const repFramesSnapshot = [...currentRepFramesRef.current];
              currentRepFramesRef.current = [];
              st.current.repLeftFrames = 0;
              st.current.repRightFrames = 0;
              scoreCompletedRep(completedRepNumber, repFramesSnapshot, completedSide);

              // Evaluate rep quality: Clean = GOOD REP (Green), Fault = BAD REP (Red)
              const isKneeBent = st.current.kneeBentDuringRep;
              const isShallow = st.current.peak < RAISE_ANGLE_THRESHOLD;
              const isBad = isKneeBent || isShallow;

              if (isBad) {
                st.current.badReps += 1;
                st.current.lastRepQuality = "bad";
                setBadReps(st.current.badReps);
                setLastRepQuality("bad");
                const reason = isKneeBent && isShallow
                  ? "Knee bent & shallow raise"
                  : isKneeBent
                    ? "Keep your knee straight"
                    : "Raise leg higher (reach 45°)";
                setCue(`✗ Bad rep! ${reason}`);
                setCueType("bad");

                if (isKneeBent && isShallow) {
                  speakVoice("Rep counted, straighten your knee and raise higher", "rep");
                } else if (isKneeBent) {
                  speakVoice("Rep counted, straighten your knee", "rep");
                } else {
                  speakVoice("Rep counted, raise your leg higher", "rep");
                }
              } else {
                st.current.goodReps += 1;
                st.current.lastRepQuality = "good";
                setGoodReps(st.current.goodReps);
                setLastRepQuality("good");
                setCue(`✓ Good rep! Clean form 👍 (Peak: ${Math.round(st.current.peak)}°)`);
                setCueType("good");
                speakVoice("Good leg raise", "rep");
              }

              st.current.repStarted = false;
            } else if (st.current.repStarted && st.current.upFrames >= MIN_UP_FRAMES && st.current.peak < SHALLOW_RAISE_THRESHOLD) {
              st.current.repStarted = false;
              st.current.repLeftFrames = 0;
              st.current.repRightFrames = 0;
              currentRepFramesRef.current = [];
              setCue("Raise your leg higher!");
              setCueType("warning");
              speakVoice("Raise your leg higher", "posture");
            }
          } else {
            st.current.upFrames = 0;
          }

          // Record for replay + backend (every 2nd frame)
          const t = (performance.now() - startTs.current) / 1000;
          if (replayFrames.current.length % 2 === 0) {
            replayFrames.current.push({ abduction: smooth, issues: frameIssues, timestamp: t });
          }
          if (landmarksBuf.current.length < 3000) {
            landmarksBuf.current.push(lm.map((p: any) => ({ x: p.x, y: p.y, z: p.z, visibility: p.visibility })));
            timestampsBuf.current.push(t);
          }
        }
      }
    }

    if (runningRef.current) rafRef.current = requestAnimationFrame(processFrame);
  };

  const handleStart = () => {
    runningRef.current = true;
    st.current = {
      state: "UP",
      debCount: 0,
      repStarted: false,
      peak: 0,
      upFrames: 0,
      kneeBentDuringRep: false,
      smooth: 0,
      side: "RIGHT",
      reps: 0,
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
    fpsFramesRef.current = [];
    replayFrames.current = [];
    startTs.current = performance.now();
    lastPostureVoiceRef.current = null;
    lastPostureVoiceTimeRef.current = 0;
    setReps(0);
    setGoodReps(0);
    setBadReps(0);
    setLeftReps(0);
    setRightReps(0);
    setLeftAngle(0);
    setRightAngle(0);
    setAvgAngle(0);
    setExerciseState("UP");
    setActiveSide(null);
    setFps(0);
    setLiveModel({
      lastRep: null,
      sessionAvgQuality: null,
      scoredCount: 0,
      available: true,
    });
    setLastRepQuality(null);
    setCue("");
    setCueType("neutral");
    setIsRunning(true);
    speakVoice("Exercise started", "rep");
    rafRef.current = requestAnimationFrame(processFrame);
  };

  const handleStop = async () => {
    runningRef.current = false;         // ← ADD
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
    // ...rest unchanged (payload + api call)
    // };

    // const handleStop = async () => {
    //   setIsRunning(false);
    //   if (rafRef.current) cancelAnimationFrame(rafRef.current);

    const payload = {
      exercise_id: planItem.exercise_id,
      plan_item_id: planItem.id,
      reps_completed: st.current.reps,
      target_reps: planItem.target_reps,
      avg_joint_angle: Math.round(st.current.peak * 10) / 10,
      min_landmark_visibility: 1.0,
      landmarks_list: landmarksBuf.current,
      timestamps: timestampsBuf.current,
    };

    try {
      const res = await api.post("/sessions/analyze", payload);
      setAnalysis(res.data);
      setShowResults(true);
      toast.success(`Session analyzed! Form accuracy: ${res.data.analysis?.clean_percentage ?? res.data.daily_score}%`);
    } catch (err: any) {
      toast.error(err.response?.data?.detail || "Analysis failed");
      onComplete();
    }
  };

  if (showReplay) {
    return (
      <ExerciseReplay
        frames={replayFrames.current}
        side={st.current.side}
        onClose={() => { setShowReplay(false); onComplete(); }}
      />
    );
  }


  if (showResults && analysis) {
    const a = analysis.analysis ?? analysis;
    const ruleEngine = a.rule_engine ?? a;
    const classifier = a.classifier;
    const classifierSummary = classifier?.session_summary;
    const legBreakdown = ruleEngine.leg_breakdown ?? a.leg_breakdown;
    const classifierRepResults: any[] = classifier?.rep_results ?? [];

    return (
      <div className="fixed inset-0 bg-black/90 z-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-xl p-8 max-w-2xl w-full space-y-6 max-h-[90vh] overflow-y-auto">
          <h2 className="text-3xl font-bold text-gray-900">Workout Complete! 🎉</h2>

          {/* Main Stats */}
          <div className="grid grid-cols-4 gap-4">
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
              <p className="text-sm text-green-700 font-semibold">✓ Good Reps</p>
              <p className="text-3xl font-bold text-green-600">
                {ruleEngine.clean_reps ?? 0}
              </p>
            </div>
            <div className="bg-red-50 p-4 rounded-lg border border-red-200">
              <p className="text-sm text-red-700 font-semibold">✗ Bad Reps</p>
              <p className="text-3xl font-bold text-red-600">
                {(ruleEngine.total_reps ?? 0) - (ruleEngine.clean_reps ?? 0)}
              </p>
            </div>
          </div>

          {/* Leg Breakdown */}
          {legBreakdown && (
            <div className="bg-indigo-50 p-4 rounded-lg border border-indigo-200">
              <p className="text-sm font-medium text-indigo-900 mb-2">
                🦵 Leg Breakdown (Left vs. Right)
              </p>
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-white p-3 rounded border border-indigo-100 flex items-center justify-between">
                  <div>
                    <p className="text-xs text-gray-500 font-semibold uppercase">Left Leg</p>
                    <p className="text-lg font-bold text-indigo-700">{legBreakdown.left_reps ?? 0} reps</p>
                  </div>
                  <span className="text-xs font-semibold text-green-700 bg-green-50 px-2 py-1 rounded">
                    {legBreakdown.left_clean_reps ?? 0} clean
                  </span>
                </div>
                <div className="bg-white p-3 rounded border border-indigo-100 flex items-center justify-between">
                  <div>
                    <p className="text-xs text-gray-500 font-semibold uppercase">Right Leg</p>
                    <p className="text-lg font-bold text-indigo-700">{legBreakdown.right_reps ?? 0} reps</p>
                  </div>
                  <span className="text-xs font-semibold text-green-700 bg-green-50 px-2 py-1 rounded">
                    {legBreakdown.right_clean_reps ?? 0} clean
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Rule Engine Issues */}
          <div className="bg-yellow-50 p-4 rounded-lg">
            <p className="text-sm font-medium text-gray-700 mb-2">
              📋 Rule Engine Analysis (Neural-Stride)
            </p>
            <p className="text-sm text-gray-600">
              {ruleEngine.form_issues || "None — perfect form!"}
            </p>
            {ruleEngine.rep_details && ruleEngine.rep_details.length > 0 && (
              <div className="mt-3 space-y-1">
                <p className="text-xs font-medium text-gray-500">Per-Rep Breakdown (Green = Good Rep, Red = Bad Rep):</p>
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
                          <span className={rep.clean ? "text-green-600 font-semibold" : "text-red-600 font-semibold"}>
                            {rep.clean ? "✓ Good Rep (Clean)" : `✗ Bad Rep (${rep.issues.join(", ")})`}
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
              <p className="text-sm font-medium text-gray-700 mb-2">
                🤖 CNN-LSTM ML Quality Analysis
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
                  <strong>Flagged Reps:</strong>{" "}
                  Knee bent: {classifierSummary.flagged_reps?.knee_bent ?? 0},{" "}
                  Shallow: {classifierSummary.flagged_reps?.shallow ?? 0}
                </p>
                <p>
                  <strong>Clean Reps:</strong> {classifierSummary.clean_reps ?? 0} / {classifierSummary.total_reps ?? 0}
                </p>
              </div>

              <p className="text-xs text-gray-400 mt-2 italic">
                ℹ️ These are probability scores (likelihood faults occurred), not severity percentages.
              </p>
            </div>
          )}

          {!classifier?.available && (
            <div className="bg-gray-50 p-4 rounded-lg border border-gray-200">
              <p className="text-sm text-gray-500">
                ⚠️ CNN-LSTM classifier not available. Using rule-engine analysis only.
              </p>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex gap-3">
            <Button onClick={() => setShowReplay(true)} className="flex-1">
              🎬 Show Me How to Fix It (3D Replay)
            </Button>
            <Button onClick={onComplete} variant="outline" className="flex-1">
              Done
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black/90 z-50 flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-6xl h-[calc(100vh-8rem)] flex gap-4">
        {/* LEFT: Y-Bot 3D Coach */}
        <div className="flex-1 bg-white rounded-xl overflow-hidden shadow-2xl border border-gray-200">
          <div className="h-12 bg-gray-900 flex items-center px-4">
            <span className="text-white font-medium">
              💪 Ideal Form — Y-Bot Coach
            </span>
          </div>
          <div className="h-[calc(100%-3rem)]">
            <MemoCoach3D mode="demo" />
          </div>
        </div>

        {/* RIGHT: Webcam + MediaPipe */}
        <div className={`flex-1 relative bg-gray-900 rounded-xl overflow-hidden shadow-2xl border transition-all duration-300 ${lastRepQuality === "good"
          ? "border-green-500 shadow-[0_0_25px_rgba(34,197,94,0.35)]"
          : lastRepQuality === "bad"
            ? "border-red-500 shadow-[0_0_25px_rgba(239,68,68,0.35)]"
            : "border-gray-700"
          }`}>
          <div className="h-12 bg-gray-900 flex items-center justify-between px-4 border-b border-gray-800">
            <span className="text-white font-medium">📹 Your Form (Live)</span>
            {/* Color key indicator + Voice toggle */}
            <div className="flex items-center gap-3 text-xs font-semibold">
              <button
                type="button"
                onClick={toggleVoice}
                className={`px-2.5 py-1 rounded-full border transition-colors ${voiceEnabled
                  ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/50 hover:bg-emerald-500/30"
                  : "bg-gray-700/60 text-gray-400 border-gray-600 hover:bg-gray-700"
                  }`}
                title={voiceEnabled ? "Mute voice correction" : "Enable voice correction"}
              >
                {voiceEnabled ? "🔊 Voice On" : "🔇 Voice Off"}
              </button>
              <span className="flex items-center gap-1 text-green-400">
                <span className="w-2.5 h-2.5 rounded-full bg-green-500 inline-block shadow-[0_0_6px_#22c55e]"></span>
                Green = Good Rep
              </span>
              <span className="flex items-center gap-1 text-red-400">
                <span className="w-2.5 h-2.5 rounded-full bg-red-500 inline-block shadow-[0_0_6px_#ef4444]"></span>
                Red = Bad Rep
              </span>
            </div>
          </div>
          <div className="h-[calc(100%-3rem)] relative bg-black">
            <Webcam
              ref={webcamRef}
              audio={false}
              mirrored={true}
              className={`absolute inset-0 w-full h-full object-cover ${isRunning ? "opacity-0 pointer-events-none" : ""
                }`}
              videoConstraints={{
                facingMode: "user",
                width: 640,
                height: 480,
              }}
            />
            {/* <canvas ref={canvasRef} className="absolute inset-0 w-full h-full object-cover pointer-events-none" /> */}
            <canvas
              ref={canvasRef}
              className="absolute inset-0 w-full h-full object-cover pointer-events-none"
              style={{ transform: "scaleX(-1)" }} // ← mirror overlay to match mirrored webcam
            />

            {/* Top-Center: Front-view / Ready Guidance */}
            <div className="absolute top-3 left-1/2 -translate-x-1/2 z-10 pointer-events-none">
              <div
                className={`px-3.5 py-1 rounded-full text-xs font-semibold backdrop-blur-md border shadow-md whitespace-nowrap ${!ready
                  ? "bg-yellow-500/90 text-black border-yellow-300"
                  : "bg-black/70 text-gray-200 border-white/15"
                  }`}
              >
                {!ready ? `⚠️ ${readyMsg}` : "Front view: face the camera with feet together"}
              </div>
            </div>

            {/* Top-Right: FPS Badge */}
            <div className="absolute top-3 right-3 z-10 bg-black/75 text-emerald-300 px-2.5 py-1 rounded-lg text-xs font-mono font-bold border border-white/15 backdrop-blur-md">
              FPS: {fps}
            </div>

            {/* Top-left Telemetry HUD Card */}
            <div className={`absolute top-12 left-4 bg-black/80 text-white p-3.5 rounded-xl backdrop-blur-md space-y-1.5 border transition-all duration-300 shadow-xl min-w-[240px] ${lastRepQuality === "good"
              ? "border-green-500/60 shadow-green-500/20"
              : lastRepQuality === "bad"
                ? "border-red-500/60 shadow-red-500/20"
                : "border-white/10"
              }`}>
              {/* Angles Row */}
              <div className="text-xs font-mono text-cyan-300 flex items-center justify-between gap-2">
                <span>Left: <b>{leftAngle}°</b></span>
                <span>Right: <b>{rightAngle}°</b></span>
                <span>Avg: <b>{avgAngle}°</b></span>
              </div>

              {/* Active Leg + State Row */}
              <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/10 text-xs">
                <span
                  className={`px-2 py-0.5 rounded font-bold tracking-wide ${activeSide === "LEFT"
                    ? "bg-indigo-500/30 text-indigo-200 border border-indigo-400/50"
                    : activeSide === "RIGHT"
                      ? "bg-purple-500/30 text-purple-200 border border-purple-400/50"
                      : "bg-gray-700/60 text-gray-300 border border-gray-600"
                    }`}
                >
                  {activeSide === "LEFT" ? "LEFT LEG" : activeSide === "RIGHT" ? "RIGHT LEG" : "IDLE"}
                </span>
                <span className="font-semibold">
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

              {/* Rep Count & Good/Bad Breakdown */}
              <div className="flex items-baseline justify-between gap-3 pt-1 border-t border-white/10">
                <div className="text-2xl font-extrabold text-white tracking-tight">
                  Reps: {reps} <span className="text-xs font-normal text-gray-400">/ {planItem.target_reps}</span>
                </div>
                {lastRepQuality === "good" && (
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-green-500/20 text-green-400 border border-green-500/50">
                    ✓ Good
                  </span>
                )}
                {lastRepQuality === "bad" && (
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-red-500/20 text-red-400 border border-red-500/50">
                    ✗ Bad
                  </span>
                )}
              </div>

              {/* Good/Bad & Left/Right Counters */}
              <div className="flex items-center justify-between text-[11px] font-semibold text-gray-300">
                <div className="flex items-center gap-2">
                  <span className="text-green-400">Good: {goodReps}</span>
                  <span className="text-gray-500">|</span>
                  <span className="text-red-400">Bad: {badReps}</span>
                </div>
                <div className="flex items-center gap-2 text-indigo-300">
                  <span>Left: {leftReps}</span>
                  <span className="text-gray-500">|</span>
                  <span>Right: {rightReps}</span>
                </div>
              </div>

              {/* Feedback & Back Angle */}
              <div className="text-xs text-gray-200 pt-1 border-t border-white/10 space-y-0.5">
                <div>
                  Feedback:{" "}
                  <b
                    className={
                      cueType === "good"
                        ? "text-green-300"
                        : cueType === "bad"
                          ? "text-red-300"
                          : cueType === "warning"
                            ? "text-yellow-300"
                            : "text-cyan-300"
                    }
                  >
                    {cue || `${avgAngle}°`}
                  </b>
                </div>
                <div className="flex items-center justify-between text-[11px] text-gray-400">
                  <span>Back Angle: <b className="text-gray-200">0°</b></span>
                  <span>
                    Vis:{" "}
                    <b className={visibility > 0.5 ? "text-green-300" : "text-red-400"}>
                      {Math.round(visibility * 100)}%
                    </b>
                  </span>
                </div>
              </div>
            </div>

            {/* Middle-Right Overlay Card: MODEL (last rep) */}
            <div className="absolute top-1/2 -translate-y-1/2 right-4 z-10 bg-black/80 text-white p-3.5 rounded-xl backdrop-blur-md border border-white/15 shadow-xl max-w-[270px] space-y-1.5">
              <div className="text-[11px] font-bold tracking-wider uppercase text-purple-300">
                MODEL (last rep)
              </div>
              {liveModel.lastRep ? (
                <>
                  <div className="flex items-center gap-2 text-xs font-semibold">
                    <span
                      className={`w-2.5 h-2.5 rounded-full inline-block ${liveModel.lastRep.repQualityPercent >= 75
                        ? "bg-green-500 shadow-[0_0_6px_#22c55e]"
                        : liveModel.lastRep.repQualityPercent >= 50
                          ? "bg-orange-400 shadow-[0_0_6px_#fb923c]"
                          : "bg-red-500 shadow-[0_0_6px_#ef4444]"
                        }`}
                    ></span>
                    <span>
                      Rep {liveModel.lastRep.repNumber} quality:{" "}
                      <b>{liveModel.lastRep.repQualityPercent}%</b>{" "}
                      {liveModel.lastRep.side && (
                        <span className="text-indigo-300">({liveModel.lastRep.side} leg)</span>
                      )}
                    </span>
                  </div>
                  <div className="text-[11px] text-gray-300">
                    knee-bend likelihood: <b className="text-red-300">{liveModel.lastRep.kneeBentPct}%</b>{" "}
                    shallow likelihood: <b className="text-orange-300">{liveModel.lastRep.shallowPct}%</b>
                  </div>
                  <div className="text-[11px] text-gray-400 pt-0.5 border-t border-white/10">
                    Session avg quality:{" "}
                    <b className="text-purple-300">{liveModel.sessionAvgQuality}%</b> ({liveModel.scoredCount} scored)
                  </div>
                </>
              ) : !liveModel.available ? (
                <div className="text-xs text-gray-400">Classifier unavailable</div>
              ) : (
                <div className="text-xs text-gray-400">Complete a rep for live ML quality</div>
              )}
            </div>

            <div className="absolute bottom-4 right-4">
              {!isRunning ? (
                <Button
                  onClick={handleStart}
                  className="!bg-green-600 !text-white hover:!bg-green-700 shadow-lg"
                >
                  Start Exercise
                </Button>
              ) : (
                <Button
                  onClick={handleStop}
                  className="!bg-red-600 !text-white hover:!bg-red-700 shadow-lg"
                >
                  Finish & Analyze
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>

      <button
        onClick={onComplete}
        className="mt-6 text-white/50 hover:text-white text-sm underline"
      >
        Cancel Workout
      </button>
    </div>
  );
}