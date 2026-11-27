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
import { useEffect, useRef, useState } from "react";
import Webcam from "react-webcam";
import { PoseLandmarker, FilesetResolver, DrawingUtils } from "@mediapipe/tasks-vision";
import { Button } from "@/components/ui";
import { api } from "@/api/client";
import { toast } from "sonner";
import Coach3D from "@/three/Coach3D";
// import ExerciseReplay, { ReplayFrame } from "@/three/ExerciseReplay";
import ExerciseReplay from "@/three/ExerciseReplay";
import type { ReplayFrame } from "@/three/ExerciseReplay";

// Neural-Stride constants (kept identical)
const RAISE_ANGLE_THRESHOLD = 45;
const SHALLOW_RAISE_THRESHOLD = 25;
const KNEE_STRAIGHT_THRESHOLD = 168;
const MIN_UP_FRAMES = 5;

interface WorkoutPlayerProps {
  planItem: any;
  onComplete: () => void;
}

export default function WorkoutPlayer({ planItem, onComplete }: WorkoutPlayerProps) {
  const webcamRef = useRef<Webcam>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [isRunning, setIsRunning] = useState(false);
  const [reps, setReps] = useState(0);
  const [angle, setAngle] = useState(0);
  const [visibility, setVisibility] = useState(1);
  const [ready, setReady] = useState(false);
  const [readyMsg, setReadyMsg] = useState("Stand facing the camera with feet together");
  const [cue, setCue] = useState("");

  const [showResults, setShowResults] = useState(false);
  const [showReplay, setShowReplay] = useState(false);
  const [analysis, setAnalysis] = useState<any>(null);

  // Neural-Stride state machine (mirrors leg_raise.py)
  // const st = useRef({
  //   state: "UP", debCount: 0, debLast: "UP",
  //   repStarted: false, peak: 0, upFrames: 0, kneeBentDuringRep: false,
  //   smooth: 0, side: "RIGHT" as "LEFT" | "RIGHT",
  //   reps: 0,
  // });
  const st = useRef({
    state: "UP", debCount: 0,
    repStarted: false, peak: 0, upFrames: 0, kneeBentDuringRep: false,
    smooth: 0, side: "RIGHT" as "LEFT" | "RIGHT",
    reps: 0,
  });
  const landmarksBuf = useRef<any[]>([]);
  const timestampsBuf = useRef<number[]>([]);
  const replayFrames = useRef<ReplayFrame[]>([]);
  const startTs = useRef(0);

  const poseRef = useRef<PoseLandmarker | null>(null);
  const rafRef = useRef<number | null>(null);

  const runningRef = useRef(false);   // ← ADD (loop control that survives closures)

  useEffect(() => {
    let mounted = true;
    (async () => {
      const vision = await FilesetResolver.forVisionTasks(
        "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm"
      );
      const landmarker = await PoseLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task",
          delegate: "GPU",
        },
        runningMode: "VIDEO",
        numPoses: 1,
      });
      if (mounted) poseRef.current = landmarker;
    })();
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    return () => {
      runningRef.current = false;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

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
    const video = webcamRef.current?.video;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");

    if (video && canvas && ctx && video.readyState >= 2 && poseRef.current) {
      const results = poseRef.current.detectForVideo(video, performance.now());

      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      if (results.landmarks && results.landmarks.length > 0) {
        const lm = results.landmarks[0];
        new DrawingUtils(ctx).drawConnectors(lm, PoseLandmarker.POSE_CONNECTIONS, { color: "#22d3ee", lineWidth: 2 });
        new DrawingUtils(ctx).drawLandmarks(lm, { color: "#4ade80", radius: 2 });

        const ls = lm[11], rs = lm[12], lh = lm[23], rh = lm[24], lk = lm[25], rk = lm[26], la = lm[27], ra = lm[28];
        const inFrame = [lh, rh, la, ra].every((p) => p.visibility >= 0.5 && p.y >= 0 && p.y <= 1);
        const minVis = Math.min(lh.visibility, rh.visibility, la.visibility, ra.visibility);
        setVisibility(minVis);

        const upright = Math.abs(ls.y - rs.y) < 0.06 && Math.abs(lh.y - rh.y) < 0.06;
        setReady(inFrame && upright);
        if (!inFrame) setReadyMsg("Step back — get your FULL body in frame");
        else if (!upright) setReadyMsg("Stand upright, facing the camera");

        if (inFrame) {
          const leftAbd = abduction(lh, la);
          const rightAbd = abduction(rh, ra);
          const side: "LEFT" | "RIGHT" = Math.abs(leftAbd - rightAbd) < 5
            ? st.current.side
            : leftAbd > rightAbd ? "LEFT" : "RIGHT";
          const activeAbd = side === "LEFT" ? leftAbd : rightAbd;

          st.current.side = side;
          st.current.smooth = st.current.smooth * 0.6 + activeAbd * 0.4;
          const smooth = st.current.smooth;
          setAngle(Math.round(smooth));

          const kHip = side === "LEFT" ? lh : rh;
          const kKnee = side === "LEFT" ? lk : rk;
          const kAnkle = side === "LEFT" ? la : ra;
          const kAng = kneeAngle(kHip, kKnee, kAnkle);

          // --- Neural-Stride state machine ---
          // const raw = smooth >= RAISE_ANGLE_THRESHOLD ? "DOWN" : smooth >= 15 ? "MID" : "UP";
          // if (raw === st.current.debLast) st.current.debCount = 0;
          // else {
          //   st.current.debCount += 1;
          //   if (st.current.debCount >= 3) { st.current.state = raw; st.current.debCount = 0; }
          // }
          // st.current.debLast = raw;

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

          const frameIssues: string[] = [];
          if (kAng < KNEE_STRAIGHT_THRESHOLD && smooth >= 15) {
            frameIssues.push("KNEE_BENT");
            if (st.current.repStarted) st.current.kneeBentDuringRep = true;
            setCue("Keep your knee straight!");
          } else if (st.current.repStarted && st.current.peak < RAISE_ANGLE_THRESHOLD) {
            frameIssues.push("SHALLOW");
            setCue("Raise your leg higher!");
          } else if (!st.current.repStarted) {
            setCue("");
          }

          if (!st.current.repStarted && (st.current.state === "MID" || st.current.state === "DOWN")) {
            st.current.repStarted = true;
            st.current.peak = 0;
            st.current.kneeBentDuringRep = false;
          }
          if (st.current.repStarted) st.current.peak = Math.max(st.current.peak, smooth);

          if (st.current.state === "UP") {
            st.current.upFrames += 1;
            if (st.current.repStarted && st.current.upFrames >= MIN_UP_FRAMES && st.current.peak >= SHALLOW_RAISE_THRESHOLD) {
              st.current.reps += 1;
              setReps(st.current.reps);
              st.current.repStarted = false;
              setCue(st.current.peak < RAISE_ANGLE_THRESHOLD || st.current.kneeBentDuringRep ? "" : "Good rep! 👍");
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

    // if (isRunning) rafRef.current = requestAnimationFrame(processFrame);
    if (runningRef.current) rafRef.current = requestAnimationFrame(processFrame);
  };

  // const handleStart = () => {
  //   st.current = { state: "UP", debCount: 0, debLast: "UP", repStarted: false, peak: 0, upFrames: 0, kneeBentDuringRep: false, smooth: 0, side: "RIGHT", reps: 0 };
  //   landmarksBuf.current = [];
  //   timestampsBuf.current = [];
  //   replayFrames.current = [];
  //   startTs.current = performance.now();
  //   setReps(0);
  //   setIsRunning(true);
  //   rafRef.current = requestAnimationFrame(processFrame);
  // };

  const handleStart = () => {
    runningRef.current = true;          // ← ADD
    // st.current = { state: "UP", debCount: 0, debLast: "UP", repStarted: false, peak: 0, upFrames: 0, kneeBentDuringRep: false, smooth: 0, side: "RIGHT", reps: 0 };
    st.current = { state: "UP", debCount: 0, repStarted: false, peak: 0, upFrames: 0, kneeBentDuringRep: false, smooth: 0, side: "RIGHT", reps: 0 };
    landmarksBuf.current = [];
    timestampsBuf.current = [];
    replayFrames.current = [];
    startTs.current = performance.now();
    setReps(0);
    setIsRunning(true);
    rafRef.current = requestAnimationFrame(processFrame);
  };

  const handleStop = async () => {
    runningRef.current = false;         // ← ADD
    setIsRunning(false);
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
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
  
  return (
    <div className="fixed inset-0 bg-black/90 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl p-8 max-w-2xl w-full space-y-6 max-h-[90vh] overflow-y-auto">
        <h2 className="text-3xl font-bold text-gray-900">Workout Complete! 🎉</h2>

        {/* Main Stats */}
        <div className="grid grid-cols-3 gap-4">
          <div className="bg-blue-50 p-4 rounded-lg">
            <p className="text-sm text-gray-600">Daily Score</p>
            <p className="text-3xl font-bold text-blue-600">
              {analysis.daily_score ?? a.recommended_score ?? 0}%
            </p>
          </div>
          <div className="bg-green-50 p-4 rounded-lg">
            <p className="text-sm text-gray-600">Reps</p>
            <p className="text-3xl font-bold text-green-600">
              {ruleEngine.total_reps ?? 0} / {planItem.target_reps}
            </p>
          </div>
          <div className="bg-purple-50 p-4 rounded-lg">
            <p className="text-sm text-gray-600">Clean Reps</p>
            <p className="text-3xl font-bold text-purple-600">
              {ruleEngine.clean_reps ?? 0}
            </p>
          </div>
        </div>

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
              <p className="text-xs font-medium text-gray-500">Per-Rep Breakdown:</p>
              {ruleEngine.rep_details.slice(0, 5).map((rep: any, idx: number) => (
                <div key={idx} className="text-xs text-gray-600 flex justify-between">
                  <span>Rep {rep.rep}:</span>
                  <span className={rep.clean ? "text-green-600" : "text-red-600"}>
                    {rep.clean ? "✓ Clean" : `✗ ${rep.issues.join(", ")}`}
                  </span>
                </div>
              ))}
              {ruleEngine.rep_details.length > 5 && (
                <p className="text-xs text-gray-400 italic">
                  ...and {ruleEngine.rep_details.length - 5} more reps
                </p>
              )}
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
            <Coach3D mode="demo" />
          </div>
        </div>

        {/* RIGHT: Webcam + MediaPipe */}
        <div className="flex-1 relative bg-gray-900 rounded-xl overflow-hidden shadow-2xl border border-gray-700">
          <div className="h-12 bg-gray-900 flex items-center px-4">
            <span className="text-white font-medium">📹 Your Form (Live)</span>
          </div>
          <div className="h-[calc(100%-3rem)] relative bg-black">
            <Webcam
              ref={webcamRef}
              audio={false}
              mirrored={true}
              className="absolute inset-0 w-full h-full object-cover"
              videoConstraints={{
                facingMode: "user",
                width: 1280,
                height: 720,
              }}
            />
            {/* <canvas ref={canvasRef} className="absolute inset-0 w-full h-full object-cover pointer-events-none" /> */}
            <canvas
              ref={canvasRef}
              className="absolute inset-0 w-full h-full object-cover pointer-events-none"
              style={{ transform: "scaleX(-1)" }} // ← mirror overlay to match mirrored webcam
            />

            {!ready && (
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-yellow-500/90 text-black px-6 py-3 rounded-lg font-bold text-center">
                ⚠️ {readyMsg}
              </div>
            )}

            <div className="absolute top-4 left-4 bg-black/60 text-white p-4 rounded-lg backdrop-blur-sm space-y-2 border border-white/10">
              <div className="text-4xl font-bold text-green-400">
                {reps}{" "}
                <span className="text-lg font-normal text-gray-300">
                  / {planItem.target_reps} reps
                </span>
              </div>
              <div className="text-sm">
                Raise angle: <b className="text-blue-300">{angle}°</b> (target
                45°)
              </div>
              <div className="text-sm">
                Side: <b className="text-purple-300">{st.current.side}</b> •
                Visibility:{" "}
                <b
                  className={
                    visibility > 0.5 ? "text-green-300" : "text-red-400"
                  }
                >
                  {Math.round(visibility * 100)}%
                </b>
              </div>
              {cue && (
                <div className="text-sm font-bold text-yellow-300">{cue}</div>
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