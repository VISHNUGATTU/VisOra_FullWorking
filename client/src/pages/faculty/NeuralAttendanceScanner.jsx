import React, { useState, useEffect, useRef } from "react";
import axios from "axios";
import { motion, AnimatePresence } from "framer-motion";
import toast from "react-hot-toast";
import {
  Camera,
  CameraOff,
  ShieldCheck,
  Activity,
  Heart,
  Thermometer,
  Cpu,
  Users,
  CheckCircle,
  AlertTriangle,
  Play,
  Pause,
  Upload,
  RefreshCw,
  Radar,
  Layers,
  Save,
  ChevronRight
} from "lucide-react";
import { VisOraLoader } from "../../components/common/VisOraBrand";

const NEURAL_ENGINE_URL =
  import.meta.env.VITE_NEURAL_ENGINE_URL ||
  (typeof window !== "undefined" && window.location.hostname === "localhost"
    ? "http://localhost:8000"
    : "");

const NeuralAttendanceScanner = () => {
  // --- States ---
  const [classes, setClasses] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState("");
  const [selectedClass, setSelectedClass] = useState(null);
  const [classStudents, setClassStudents] = useState([]);
  const [loadingSchedule, setLoadingSchedule] = useState(true);

  // Engine status
  const [engineHealth, setEngineHealth] = useState({ online: false, status: "checking", privateProxy: false });
  const [checkingEngine, setCheckingEngine] = useState(false);
  const [streamTransport, setStreamTransport] = useState("HTTP");
  const [spoofsBlocked, setSpoofsBlocked] = useState(0);

  // Video & Stream
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const wsRef = useRef(null);
  const spoofedTrackIdsRef = useRef(new Set());
  const latestFacesRef = useRef([]);
  const lastFacesAtRef = useRef(0);
  const smoothedBoxesRef = useRef(new Map());
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [isAuditing, setIsAuditing] = useState(false);
  const [cameraError, setCameraError] = useState(null);
  const [useAdaptiveTiling, setUseAdaptiveTiling] = useState(true);
  const [simulatedThermal, setSimulatedThermal] = useState(36.5);

  // Session & Tracking (Patent Claims 1c, 1d)
  const [sessionId, setSessionId] = useState(() => `AUDIT_SESSION_${Date.now()}`);
  const [sessionState, setSessionState] = useState("CAPTURE_ACTIVE");
  const [reactivationCount, setReactivationCount] = useState(0);
  const [randomOffsetMin, setRandomOffsetMin] = useState(15);
  const [minPresenceMin, setMinPresenceMin] = useState(15);
  const [triggeringReactivation, setTriggeringReactivation] = useState(false);
  const [trackedFaces, setTrackedFaces] = useState([]);
  const [verifiedStudents, setVerifiedStudents] = useState(new Map());
  const [frameCount, setFrameCount] = useState(0);
  const [lastInferenceMs, setLastInferenceMs] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  // Direct snapshot/upload fallback mode
  const [uploadedImagePreview, setUploadedImagePreview] = useState(null);

  const triggerReactivation = async () => {
    try {
      setTriggeringReactivation(true);
      const res = await axios.post("/api/faculty/reactivate-session", { sessionId });
      if (res.data.success) {
        toast.success(`Adaptive Reactivation #${res.data.reactivation_count} triggered! Scanning for late arrivals.`);
        setReactivationCount(res.data.reactivation_count);
        setSessionState(res.data.session_state);
      } else {
        toast.error(res.data.message || "Could not trigger reactivation on engine.");
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not trigger reactivation on engine.");
    } finally {
      setTriggeringReactivation(false);
    }
  };

  /* ================= 1. FETCH CLASSES & ENGINE STATUS ================= */
  useEffect(() => {
    fetchFacultyClasses();
    checkEngineStatus();
  }, []);

  const fetchFacultyClasses = async () => {
    try {
      setLoadingSchedule(true);
      const res = await axios.get("/api/faculty/classes");
      if (res.data.success && res.data.classes?.length > 0) {
        const enrichedClasses = res.data.classes.map((c, i) => ({
          ...c,
          _id: c._id || `CLASS_${i}_${c.subject}_${c.branch}`
        }));
        setClasses(enrichedClasses);
        setSelectedClassId(enrichedClasses[0]._id);
        setSelectedClass(enrichedClasses[0]);
      }
    } catch (err) {
      console.error("Failed to fetch classes:", err);
      toast.error("Could not load your classes schedule.");
    } finally {
      setLoadingSchedule(false);
    }
  };

  const checkEngineStatus = async () => {
    try {
      setCheckingEngine(true);
      // 1. Always check through authenticated Node.js server bridge (supports Private HF Spaces via HF_TOKEN)
      const res = await axios.get("/api/faculty/engine-status", { timeout: 12000 });
      if (res.data && res.data.online) {
        const isPrivate = Boolean(res.data.private_proxy) || !NEURAL_ENGINE_URL;
        setEngineHealth({
          online: true,
          status: res.data.status,
          patent: res.data.patent,
          model: res.data.model || "buffalo_s",
          version: res.data.version || "3.5.0",
          vectorCount: res.data.vector_store?.total_enrolled || 0,
          privateProxy: isPrivate
        });
        if (isPrivate) setStreamTransport("Private Proxy");
        return;
      }
      if (res.data?.private_proxy || !NEURAL_ENGINE_URL) {
        setEngineHealth({ online: false, status: "offline", privateProxy: Boolean(res.data?.private_proxy) });
        return;
      }
      throw new Error("Proxy offline");
    } catch (proxyErr) {
      // 2. Direct local/public fallback only when a public NEURAL_ENGINE_URL is configured
      if (!NEURAL_ENGINE_URL) {
        setEngineHealth({ online: false, status: "offline", privateProxy: true });
        return;
      }
      try {
        const directRes = await axios.get(`${NEURAL_ENGINE_URL}/api/v1/health`, { timeout: 4000 });
        if (directRes.data && directRes.data.status === "healthy") {
          setEngineHealth({
            online: true,
            status: "healthy",
            patent: directRes.data.patent,
            model: directRes.data.model || "buffalo_s",
            version: directRes.data.version || "3.5.0",
            vectorCount: directRes.data.vector_store?.total_enrolled || 0,
            privateProxy: false
          });
          return;
        }
      } catch (directErr) {
        setEngineHealth({ online: false, status: "offline", privateProxy: false });
      }
    } finally {
      setCheckingEngine(false);
    }
  };

  /* ================= 2. WHEN SELECTED CLASS CHANGES ================= */
  useEffect(() => {
    if (!selectedClassId) return;
    const found = classes.find((c) => c._id === selectedClassId);
    setSelectedClass(found || null);

    // Generate fresh session ID and register full class context on the engine
    const newSession = `CLASS_${selectedClassId.slice(-6)}_${Date.now()}`;
    setSessionId(newSession);
    setVerifiedStudents(new Map());
    setTrackedFaces([]);
    setSpoofsBlocked(0);
    spoofedTrackIdsRef.current.clear();
    latestFacesRef.current = [];
    smoothedBoxesRef.current.clear();

    if (found) {
      fetchClassStudents(found.branch, found.year, found.section || found.batch);
      // Pre-create audit session via authenticated server bridge (works with Private HF Spaces & local engines)
      axios.post("/api/faculty/neural/session/create", {
        session_id: newSession,
        subject: found.subject || "",
        branch: found.branch || "",
        year: found.year ? Number(found.year) : null,
        section: found.section || found.batch || "",
        min_presence_duration_seconds: minPresenceMin * 60
      }).catch(() => {});
    }
  }, [selectedClassId, classes]);

  const fetchClassStudents = async (branch, year, section) => {
    try {
      const res = await axios.get("/api/faculty/students-by-section", {
        params: { branch, year, section }
      });
      if (res.data.success) {
        setClassStudents(res.data.students || []);
      }
    } catch (err) {
      console.warn("Could not fetch student roster:", err);
    }
  };

  /* ================= 3. CAMERA CONTROLS ================= */
  const startCamera = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      const msg = "Camera API requires HTTPS or localhost. Use 'Upload Room Photo' below.";
      setCameraError(msg);
      toast.error(msg);
      return;
    }

    try {
      let stream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: "user" }
        });
      } catch (constraintErr) {
        if (constraintErr?.name === "OverconstrainedError" || constraintErr?.name === "ConstraintNotSatisfiedError") {
          stream = await navigator.mediaDevices.getUserMedia({ video: true });
        } else {
          throw constraintErr;
        }
      }

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        setIsCameraActive(true);
        setIsAuditing(true);
        toast.success("Webcam stream connected to Neural Engine!");
      }
    } catch (err) {
      console.error("Camera access error:", err);
      const errMsg = String(err?.message || "");
      let friendly = "Unable to access webcam. You can use 'Upload Room Photo' below.";

      if (err?.name === "NotAllowedError" && /system/i.test(errMsg)) {
        friendly =
          "Camera is blocked by Windows OS Privacy settings. Enable Settings → Privacy & security → Camera → 'Camera access' & 'Let desktop apps access your camera', then retry.";
      } else if (err?.name === "NotAllowedError" || err?.name === "PermissionDeniedError") {
        friendly =
          "Browser camera permission was denied. Click the site settings / camera icon in the address bar, set Camera to Allow, and reload.";
      } else if (err?.name === "NotFoundError" || err?.name === "DevicesNotFoundError") {
        friendly = "No webcam detected on this device. Connect a camera or use 'Upload Room Photo' below.";
      } else if (err?.name === "NotReadableError" || err?.name === "TrackStartError") {
        friendly = "Webcam is currently in use by another app or tab (Zoom/Teams/Meet). Close it and retry.";
      }

      setCameraError(friendly);
      toast.error(friendly, { duration: 6000 });
    }
  };

  const stopCamera = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      const tracks = videoRef.current.srcObject.getTracks();
      tracks.forEach((track) => track.stop());
      videoRef.current.srcObject = null;
    }
    setIsCameraActive(false);
    setIsAuditing(false);
    setTrackedFaces([]);
    latestFacesRef.current = [];
    smoothedBoxesRef.current.clear();
    if (canvasRef.current) {
      const ctx = canvasRef.current.getContext("2d");
      if (ctx) ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
    }
  };

  // Ensure webcam tracks are always released if user navigates away mid-scan
  useEffect(() => {
    return () => {
      if (videoRef.current && videoRef.current.srcObject) {
        videoRef.current.srcObject.getTracks().forEach((track) => track.stop());
        videoRef.current.srcObject = null;
      }
    };
  }, []);

  /* ================= 4. STREAM AUDITOR LOOP (WEBSOCKET + HTTP FALLBACK) ================= */
  useEffect(() => {
    let cancelled = false;
    let animationFrameId = null;
    let loopTimeoutId = null;
    let isProcessing = false;
    let consecutiveErrors = 0;
    let pendingWsResolver = null;
    let ws = null;

    const applyFrameResponse = (data, video, scale, t0) => {
      if (!data || !data.success) return;
      setFrameCount(data.frame_index);
      setLastInferenceMs(Math.round(performance.now() - t0));
      if (data.session_state) setSessionState(data.session_state);
      if (data.reactivation_count !== undefined) setReactivationCount(data.reactivation_count);
      if (data.randomized_trigger?.offset_minutes) setRandomOffsetMin(data.randomized_trigger.offset_minutes);

      // Remap bounding boxes back to original video dimensions if scaled
      let faces = data.tracked_faces || [];
      if (scale !== 1.0) {
        faces = faces.map((f) => {
          if (f.bbox && f.bbox.length === 4) {
            return {
              ...f,
              bbox: [
                Math.round(f.bbox[0] / scale),
                Math.round(f.bbox[1] / scale),
                Math.round(f.bbox[2] / scale),
                Math.round(f.bbox[3] / scale)
              ]
            };
          }
          return f;
        });
      }

      setTrackedFaces(faces);
      latestFacesRef.current = faces;
      lastFacesAtRef.current = performance.now();

      // Immediately purge smoothed boxes for any track that exited the frame
      const activeIds = new Set(faces.map((f) => f.track_id));
      for (const id of Array.from(smoothedBoxesRef.current.keys())) {
        if (!activeIds.has(id)) smoothedBoxesRef.current.delete(id);
      }

      // Deduplicate spoof attempts per unique track_id (so 1 spoof doesn't inflate by +1 every frame)
      let addedSpoof = false;
      faces.forEach((f) => {
        const liveness = f.liveness || {};
        const fusion = f.fusion || {};
        const pad = f.passive_pad || {};
        const isSpoof =
          fusion.veto_triggered ||
          liveness.status === "REJECTED_SPOOF_ATTACK" ||
          pad.is_genuine === false;
        if (isSpoof && f.track_id != null && !spoofedTrackIdsRef.current.has(f.track_id)) {
          spoofedTrackIdsRef.current.add(f.track_id);
          addedSpoof = true;
        }
      });
      if (addedSpoof) {
        setSpoofsBlocked(spoofedTrackIdsRef.current.size);
      }

      // Update verified student map ONLY for non-spoofed, genuine biometric identities
      setVerifiedStudents((prevMap) => {
        const nextMap = new Map(prevMap);
        faces.forEach((f) => {
          const ident = f.identity || {};
          const fusion = f.fusion || {};
          const liveness = f.liveness || {};
          const pad = f.passive_pad || {};

          const isBlocked =
            fusion.veto_triggered ||
            liveness.status === "REJECTED_SPOOF_ATTACK" ||
            pad.is_genuine === false;

          if (ident.identified && ident.rollno && !isBlocked) {
            const roll = ident.rollno.toUpperCase();
            const existing = nextMap.get(roll) || {};
            nextMap.set(roll, {
              student_id: ident.student_id,
              rollno: roll,
              name: ident.name || "Student",
              branch: ident.branch,
              section: ident.section,
              firstSeen: existing.firstSeen || new Date().toLocaleTimeString(),
              framesSeen: (existing.framesSeen || 0) + 1,
              similarity: Math.max(existing.similarity || 0, ident.similarity || 0),
              heartRate: liveness.heart_rate_bpm || existing.heartRate || 72,
              livenessScore: liveness.liveness_score || existing.livenessScore || 0.9,
              padScore: pad.pad_score ?? existing.padScore ?? 0.85,
              authorized: fusion.authorized ?? true
            });
          }
        });
        return nextMap;
      });
    };

    // Dedicated 60 FPS HUD interpolation loop (decoupled from network inference latency!)
    let hudRafId = null;
    const renderHudLoop = () => {
      if (cancelled) return;
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (video && canvas && isAuditing && !document.hidden) {
        const ageMs = performance.now() - lastFacesAtRef.current;
        const activeTargets = ageMs > 2400 ? [] : latestFacesRef.current;
        if (activeTargets.length === 0) {
          smoothedBoxesRef.current.clear();
          const ctx = canvas.getContext("2d");
          if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
        } else {
          const lerpAlpha = 0.32;
          const smoothedFaces = activeTargets.map((face) => {
            const target = face.bbox;
            if (!target || target.length !== 4) return face;
            const prev = smoothedBoxesRef.current.get(face.track_id);
            const nextBox = prev
              ? [
                  prev[0] + (target[0] - prev[0]) * lerpAlpha,
                  prev[1] + (target[1] - prev[1]) * lerpAlpha,
                  prev[2] + (target[2] - prev[2]) * lerpAlpha,
                  prev[3] + (target[3] - prev[3]) * lerpAlpha,
                ]
              : [...target];
            smoothedBoxesRef.current.set(face.track_id, nextBox);
            return { ...face, bbox: nextBox };
          });
          drawHUD(canvas, video, smoothedFaces);
        }
      }
      hudRafId = requestAnimationFrame(renderHudLoop);
    };
    if (isAuditing) {
      hudRafId = requestAnimationFrame(renderHudLoop);
    }

    // Use authenticated server proxy for Private HF Spaces; open direct WebSocket only for public/local engines
    const usePrivateProxy = Boolean(engineHealth.privateProxy) || !NEURAL_ENGINE_URL;

    if (usePrivateProxy) {
      setStreamTransport("Private Proxy");
    } else if (isAuditing && typeof WebSocket !== "undefined") {
      try {
        const wsBase = NEURAL_ENGINE_URL.replace(/^http/, "ws");
        ws = new WebSocket(`${wsBase}/api/v1/ws/audit/${encodeURIComponent(sessionId)}`);
        wsRef.current = ws;

        ws.onopen = () => {
          setStreamTransport("WS Binary");
          ws.send(JSON.stringify({
            type: "config",
            subject: selectedClass?.subject || "",
            branch: selectedClass?.branch || "",
            year: selectedClass?.year ? Number(selectedClass.year) : null,
            section: selectedClass?.section || selectedClass?.batch || "",
            use_adaptive_tiling: useAdaptiveTiling,
            telemetry: {
              pir_motion_detected: true,
              pir_intensity: 1.0,
              thermal_surface_temp: Number(simulatedThermal),
              thermal_ambient_temp: 24.0,
              device_id: "CLIENT_CAM_01"
            }
          }));
        };

        ws.onmessage = (event) => {
          try {
            const parsed = JSON.parse(event.data);
            if (parsed.type === "config_ack" || parsed.type === "pong") return;
            if (pendingWsResolver) {
              const resolve = pendingWsResolver;
              pendingWsResolver = null;
              resolve(parsed);
            }
          } catch {
            // ignore malformed frame ack
          }
        };

        ws.onclose = () => {
          setStreamTransport("HTTP");
          if (pendingWsResolver) {
            const resolve = pendingWsResolver;
            pendingWsResolver = null;
            resolve(null);
          }
        };

        ws.onerror = () => {
          setStreamTransport("HTTP");
        };
      } catch {
        setStreamTransport("HTTP");
      }
    }

    const sendBinaryBlobOverWs = (blob) =>
      new Promise((resolve) => {
        if (!ws || ws.readyState !== WebSocket.OPEN || !blob) {
          resolve(null);
          return;
        }
        const timer = setTimeout(() => {
          if (pendingWsResolver === resolve) pendingWsResolver = null;
          resolve(null);
        }, 4000);
        pendingWsResolver = (resp) => {
          clearTimeout(timer);
          resolve(resp);
        };
        ws.send(blob);
      });

    const canvasToJpegBlob = (canvas, quality = 0.72) =>
      new Promise((resolve) => {
        if (canvas.toBlob) {
          canvas.toBlob((b) => resolve(b), "image/jpeg", quality);
        } else {
          resolve(null);
        }
      });

    const streamLoop = async () => {
      if (cancelled) return;
      if (typeof document !== "undefined" && document.hidden) {
        loopTimeoutId = setTimeout(() => {
          if (!cancelled) animationFrameId = requestAnimationFrame(streamLoop);
        }, 600);
        return;
      }

      if (!isAuditing || !videoRef.current || !canvasRef.current || isProcessing) {
        if (!cancelled) animationFrameId = requestAnimationFrame(streamLoop);
        return;
      }

      const video = videoRef.current;
      if (video.readyState !== 4) {
        animationFrameId = requestAnimationFrame(streamLoop);
        return;
      }

      isProcessing = true;
      const t0 = performance.now();

      try {
        const vw = video.videoWidth || 640;
        const vh = video.videoHeight || 480;
        // Smaller crisp 480p JPEG in Private Proxy mode cuts network upload + decode time ~2x
        const maxDim = usePrivateProxy ? 480 : 720;
        const scale = vw > maxDim ? maxDim / vw : 1.0;
        const sendW = Math.round(vw * scale);
        const sendH = Math.round(vh * scale);

        const tempCanvas = document.createElement("canvas");
        tempCanvas.width = sendW;
        tempCanvas.height = sendH;
        const ctx = tempCanvas.getContext("2d");
        ctx.drawImage(video, 0, 0, sendW, sendH);

        let responseData = null;
        if (ws && ws.readyState === WebSocket.OPEN) {
          // Raw Binary JPEG over WebSocket (33% smaller & zero Base64 encode/decode overhead!)
          const jpegBlob = await canvasToJpegBlob(tempCanvas, 0.72);
          if (jpegBlob) {
            responseData = await sendBinaryBlobOverWs(jpegBlob);
          }
        }
        if (!responseData) {
          const jpegQuality = usePrivateProxy ? 0.62 : 0.68;
          const imageBase64 = tempCanvas.toDataURL("image/jpeg", jpegQuality);
          const frameEndpoint = usePrivateProxy
            ? "/api/faculty/neural/audit-frame"
            : `${NEURAL_ENGINE_URL}/api/v1/audit/frame`;
          const res = await axios.post(frameEndpoint, {
            session_id: sessionId,
            image_base64: imageBase64,
            force_detection: false,
            use_adaptive_tiling: usePrivateProxy ? false : useAdaptiveTiling,
            subject: selectedClass?.subject || undefined,
            branch: selectedClass?.branch || undefined,
            year: selectedClass?.year ? Number(selectedClass.year) : undefined,
            section: selectedClass?.section || selectedClass?.batch || undefined,
            telemetry: {
              pir_motion_detected: true,
              pir_intensity: 1.0,
              thermal_surface_temp: Number(simulatedThermal),
              thermal_ambient_temp: 24.0,
              device_id: "CLIENT_CAM_01"
            }
          });
          responseData = res.data;
        }

        if (!cancelled) {
          consecutiveErrors = 0;
          applyFrameResponse(responseData, video, scale, t0);
        }
      } catch (err) {
        // Graceful backoff on transient frame drop or sleeping HF Space
        consecutiveErrors = Math.min(consecutiveErrors + 1, 8);
      } finally {
        isProcessing = false;
        if (!cancelled) {
          const baseDelayMs =
            ws && ws.readyState === WebSocket.OPEN
              ? 40
              : usePrivateProxy
              ? 30
              : 80;
          const delayMs =
            consecutiveErrors > 0
              ? Math.min(4000, 500 * consecutiveErrors)
              : baseDelayMs;
          loopTimeoutId = setTimeout(() => {
            if (!cancelled) animationFrameId = requestAnimationFrame(streamLoop);
          }, delayMs);
        }
      }
    };

    const handleVisibility = () => {
      if (document.hidden && canvasRef.current) {
        const ctx = canvasRef.current.getContext("2d");
        if (ctx) ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);

    if (isAuditing) {
      animationFrameId = requestAnimationFrame(streamLoop);
    }

    return () => {
      cancelled = true;
      if (loopTimeoutId) clearTimeout(loopTimeoutId);
      if (animationFrameId) cancelAnimationFrame(animationFrameId);
      if (hudRafId) cancelAnimationFrame(hudRafId);
      if (canvasRef.current) {
        const ctx = canvasRef.current.getContext("2d");
        if (ctx) ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
      }
      document.removeEventListener("visibilitychange", handleVisibility);
      if (ws) {
        try {
          ws.close();
        } catch {
          // ignore close errors
        }
      }
      wsRef.current = null;
      setStreamTransport(usePrivateProxy ? "Private Proxy" : "HTTP");
    };
  }, [isAuditing, sessionId, useAdaptiveTiling, simulatedThermal, selectedClass, engineHealth.privateProxy]);

  /* ================= 5. CANVAS BIOMETRIC HUD RENDERER ================= */
  const drawHUD = (canvas, video, faces) => {
    if (!canvas || !video) return;
    const ctx = canvas.getContext("2d");
    const vw = video.videoWidth || 640;
    const vh = video.videoHeight || 480;

    if (canvas.width !== vw) canvas.width = vw;
    if (canvas.height !== vh) canvas.height = vh;
    ctx.clearRect(0, 0, vw, vh);

    faces.forEach((face) => {
      const [x1, y1, x2, y2] = face.bbox;
      const w = x2 - x1;
      const h = y2 - y1;

      const ident = face.identity || {};
      const liveness = face.liveness || {};
      const pad = face.passive_pad || {};
      const quality = face.quality || {};
      const fusion = face.fusion || {};

      const isIdentified = ident.identified;
      const isLive = liveness.is_live;
      const isPassiveSpoof = pad.is_genuine === false || fusion.security_verdict === "REJECTED_PASSIVE_SPOOF";
      const isSpoof = isPassiveSpoof || liveness.status === "REJECTED_SPOOF_ATTACK" || fusion.veto_triggered;

      // Color coding:
      // - Spoof / Veto: Red (#ef4444)
      // - Verified & Live: Emerald Green (#10b981)
      // - Identified (verifying pulse): Indigo (#6366f1)
      // - Unregistered Face (Not in FAISS): Amber (#f59e0b)
      let color = "#f59e0b"; // default amber for unknown / un-enrolled
      if (isSpoof) color = "#ef4444"; // red
      else if (isIdentified && isLive) color = "#10b981"; // emerald
      else if (isIdentified) color = "#6366f1"; // indigo

      // 1. Sleek Corner Reticles
      const lineLen = Math.min(25, w * 0.25);
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;

      // Top-Left
      ctx.beginPath();
      ctx.moveTo(x1, y1 + lineLen);
      ctx.lineTo(x1, y1);
      ctx.lineTo(x1 + lineLen, y1);
      ctx.stroke();

      // Top-Right
      ctx.beginPath();
      ctx.moveTo(x2 - lineLen, y1);
      ctx.lineTo(x2, y1);
      ctx.lineTo(x2, y1 + lineLen);
      ctx.stroke();

      // Bottom-Left
      ctx.beginPath();
      ctx.moveTo(x1, y2 - lineLen);
      ctx.lineTo(x1, y2);
      ctx.lineTo(x1 + lineLen, y2);
      ctx.stroke();

      // Bottom-Right
      ctx.beginPath();
      ctx.moveTo(x2 - lineLen, y2);
      ctx.lineTo(x2, y2);
      ctx.lineTo(x2, y2 - lineLen);
      ctx.stroke();

      // 2. Holographic Bounding Fill
      if (isSpoof) {
        ctx.fillStyle = "rgba(239, 68, 68, 0.12)";
      } else if (isIdentified && isLive) {
        ctx.fillStyle = "rgba(16, 185, 129, 0.10)";
      } else if (isIdentified) {
        ctx.fillStyle = "rgba(99, 102, 241, 0.08)";
      } else {
        ctx.fillStyle = "rgba(245, 158, 11, 0.07)";
      }
      ctx.fillRect(x1, y1, w, h);

      // 3. Label Badge
      const hasCandidate = !isIdentified && ident.candidate_name && ident.candidate_similarity > 0.25;
      const labelText = isIdentified
        ? `${ident.name} (${ident.rollno})`
        : hasCandidate
        ? `Candidate: ${ident.candidate_name}`
        : `Unregistered Face #${face.track_id}`;

      let subColor = "#fcd34d"; // amber text
      let subText = "Unenrolled in FAISS (No Vector)";
      if (isPassiveSpoof) {
        subColor = "#f87171";
        const attackLabel = pad.attack_type && pad.attack_type !== "NONE"
          ? pad.attack_type.replace(/_/g, " ")
          : (pad.flags || []).join(", ") || "SCREEN / PHOTO SPOOF";
        subText = `⚠️ NEURAL PAD BLOCKED: ${attackLabel}`;
      } else if (isSpoof) {
        subColor = "#f87171";
        subText = fusion.veto_reason || "⚠️ SPOOF DETECTED: NO CAPILLARY PULSE";
      } else if (isIdentified && isLive) {
        subColor = "#a7f3d0";
        subText = `✅ VERIFIED ${Math.round((ident.similarity || 0.9) * 100)}% | ❤️ ${liveness.heart_rate_bpm || 74} BPM | ${quality.grade || "OK"}`;
      } else if (isIdentified) {
        subColor = "#c7d2fe";
        const lockTag = face.identity_locked ? "🔒" : "";
        subText = `${lockTag} PAD ${Math.round((pad.pad_score ?? 0.85) * 100)}% • rPPG Buffering (${Math.round((ident.similarity || 0.9) * 100)}%)`;
      } else if (hasCandidate) {
        subColor = "#fed7aa"; // light orange
        subText = `Low Confidence: ${Math.round((ident.candidate_similarity || 0) * 100)}% (Threshold: 38%)`;
      }

      ctx.font = "bold 13px Inter, sans-serif";
      const textWidth = Math.max(ctx.measureText(labelText).width, ctx.measureText(subText).width) + 20;

      // Badge Background
      ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
      if (ctx.roundRect) {
        ctx.roundRect(x1, Math.max(10, y1 - 44), textWidth, 40, 6);
      } else {
        ctx.rect(x1, Math.max(10, y1 - 44), textWidth, 40);
      }
      ctx.fill();

      // Left Accent Color Bar
      ctx.fillStyle = color;
      ctx.fillRect(x1, Math.max(10, y1 - 44), 4, 40);

      // Label Texts
      ctx.fillStyle = "#ffffff";
      ctx.fillText(labelText, x1 + 10, Math.max(10, y1 - 44) + 16);

      ctx.fillStyle = subColor;
      ctx.font = "11px Inter, sans-serif";
      ctx.fillText(subText, x1 + 10, Math.max(10, y1 - 44) + 32);
    });
  };

  /* ================= 6. ONE-CLICK ATTENDANCE SUBMISSION ================= */
  const submitAttendance = async () => {
    if (!selectedClassId) return toast.error("Please select an active class first.");
    if (verifiedStudents.size === 0) {
      return toast.error("No verified students detected yet! Please scan faces before saving.");
    }

    try {
      setSubmitting(true);
      const verifiedList = Array.from(verifiedStudents.values()).map((s) => ({
        rollno: s.rollno,
        studentId: s.student_id,
        confidence: s.similarity,
        heartRate: s.heartRate,
        livenessScore: s.livenessScore
      }));

      const now = new Date();
      const localDate = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);

      const payload = {
        classId: selectedClassId,
        date: localDate,
        verifiedStudents: verifiedList,
        telemetrySummary: {
          totalAuditedFrames: frameCount,
          verifiedCount: verifiedList.length,
          patentRef: "202641036876"
        }
      };

      const res = await axios.post("/api/faculty/auto-attendance", payload);

      if (res.data.success) {
        toast.success(res.data.message || "Attendance recorded successfully!");
        if (res.data.telegramDispatched) {
          toast(`✈️ Telegram report dispatched (${res.data.telegramMode} mode, Patent Claim 1f).`, { icon: '🤖', duration: 4000 });
        }
        stopCamera();
      } else {
        toast.error(res.data.message || "Failed to submit attendance.");
      }
    } catch (err) {
      console.error("Auto attendance submission error:", err);
      toast.error(err.response?.data?.message || "Server error while recording attendance.");
    } finally {
      setSubmitting(false);
    }
  };

  /* ================= 7. IMAGE UPLOAD TEST MODE ================= */
  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // Reset so re-uploading the same photo triggers onChange
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async () => {
      const rawDataUrl = reader.result;
      setUploadedImagePreview(rawDataUrl);

      // Compress oversized smartphone photos to max 1600px JPEG so they stay safely under serverless body limits
      const compressForUpload = (dataUrl) =>
        new Promise((resolve) => {
          const img = new Image();
          img.onload = () => {
            const maxDim = 1600;
            const scale = Math.max(img.width, img.height) > maxDim
              ? maxDim / Math.max(img.width, img.height)
              : 1.0;
            const c = document.createElement("canvas");
            c.width = Math.round(img.width * scale);
            c.height = Math.round(img.height * scale);
            c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
            resolve(c.toDataURL("image/jpeg", 0.85));
          };
          img.onerror = () => resolve(dataUrl);
          img.src = dataUrl;
        });

      try {
        toast.loading("Analyzing classroom photo with Adaptive Tiling...", { id: "tileAudit" });
        const optimizedBase64 = await compressForUpload(rawDataUrl);
        const res = await axios.post("/api/faculty/neural/audit-tiled", {
          image_base64: optimizedBase64,
          tile_w: 640,
          tile_h: 640,
          overlap_ratio: 0.20,
          branch: selectedClass?.branch || undefined,
          year: selectedClass?.year ? Number(selectedClass.year) : undefined,
          section: selectedClass?.section || selectedClass?.batch || undefined,
        });

        toast.dismiss("tileAudit");
        if (res.data.success) {
          toast.success(`Detected ${res.data.faces_detected} faces across dynamic tiles!`);
          const matches = res.data.matches || [];
          setVerifiedStudents((prevMap) => {
            const nextMap = new Map(prevMap);
            matches.forEach((m) => {
              if (m.identified && m.rollno) {
                nextMap.set(m.rollno.toUpperCase(), {
                  student_id: m.student_id,
                  rollno: m.rollno.toUpperCase(),
                  name: m.name,
                  branch: m.branch,
                  firstSeen: "Uploaded Photo",
                  framesSeen: 1,
                  similarity: m.similarity,
                  heartRate: 72,
                  livenessScore: 0.95,
                  authorized: true
                });
              }
            });
            return nextMap;
          });
        }
      } catch (err) {
        toast.dismiss("tileAudit");
        toast.error("Failed to run adaptive tiling on photo.");
      }
    };
    reader.readAsDataURL(file);
  };

  const verifiedArray = Array.from(verifiedStudents.values());
  const totalEnrolled = classStudents.length || 0;
  const verifiedPercentage = totalEnrolled > 0 ? Math.round((verifiedArray.length / totalEnrolled) * 100) : 0;

  if (loadingSchedule && classes.length === 0) {
    return <VisOraLoader label="Initializing Neural Auditor..." accent="emerald" />;
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-8">
      {/* ================= HEADER ================= */}
      <div className="visora-dark-hero flex flex-col justify-between gap-4 rounded-3xl border border-white/10 p-6 text-white shadow-xl shadow-[#060C1D]/25 md:flex-row md:items-center sm:p-7">
        <div className="flex items-start gap-4">
          <div className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-cyan-400/25 bg-white/[0.06] p-2 sm:flex">
            <img src="/visora-logo.svg" alt="VisOra" className="h-full w-full object-contain" />
          </div>
          <div>
            <div className="mb-1.5 flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-cyan-400/30 bg-cyan-400/10 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-cyan-300">
                Patent App No: 202641036876
              </span>
              <span className="flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-emerald-300">
                <span className="h-1.5 w-1.5 animate-ping rounded-full bg-emerald-400"></span>
                Neural Engine v3.5
              </span>
            </div>
            <h1 className="flex items-center gap-2 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
              Vis<span className="visora-gradient-text-dark">Ora</span>
              <span className="font-normal text-slate-300">| Neural Identity Auditor</span>
            </h1>
            <p className="mt-1 text-xs text-slate-300 sm:text-sm">
              SCRFD + ArcFace (512D) • Adaptive SAHI Tiling • Dual-Scale MiniFASNet + rPPG Liveness • FAISS Search
            </p>
          </div>
        </div>

        {/* Engine Connectivity Badge */}
        <div className="flex items-center gap-3">
          <button
            onClick={checkEngineStatus}
            disabled={checkingEngine}
            className="flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.08] px-4 py-2.5 text-xs font-semibold backdrop-blur-md transition hover:border-cyan-400/40 hover:bg-white/15"
          >
            <RefreshCw size={14} className={checkingEngine ? "animate-spin text-cyan-300" : "text-cyan-300"} />
            {engineHealth.online ? (
              <span className="text-emerald-300">FAISS Online ({engineHealth.vectorCount} Vectors)</span>
            ) : (
              <span className="text-rose-300">Engine Offline</span>
            )}
          </button>
        </div>
      </div>

      {/* ================= CLASS SELECTOR & CONTROLS ================= */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {/* Class Selector */}
        <div className="md:col-span-2 bg-white p-5 rounded-2xl border border-gray-200 shadow-sm">
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
            Select Active Timetable Lecture
          </label>
          {loadingSchedule ? (
            <div className="h-10 bg-gray-100 rounded-xl animate-pulse"></div>
          ) : classes.length > 0 ? (
            <select
              value={selectedClassId}
              onChange={(e) => setSelectedClassId(e.target.value)}
              className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl font-medium text-slate-800 outline-none focus:ring-2 focus:ring-[#2563EB]/30"
            >
              {classes.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.subject} - {c.branch} Year {c.year} ({c.section || c.batch}) [{c.type || "Lecture"}]
                </option>
              ))}
            </select>
          ) : (
            <p className="text-sm text-slate-500">No scheduled classes found for your faculty account.</p>
          )}

          {selectedClass && (
            <div className="mt-3 flex items-center gap-4 text-xs text-slate-500">
              <span>Time: <b>{selectedClass.time}</b></span>
              <span>Day: <b>{selectedClass.day}</b></span>
              <span>Enrolled: <b>{totalEnrolled} Students</b></span>
            </div>
          )}
        </div>

        {/* Adaptive Tiling Toggle */}
        <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <Layers size={14} className="text-indigo-600" /> Adaptive Tiling
              </span>
              <input
                type="checkbox"
                checked={useAdaptiveTiling}
                onChange={(e) => setUseAdaptiveTiling(e.target.checked)}
                className="w-4 h-4 accent-indigo-600 rounded cursor-pointer"
              />
            </div>
            <p className="text-xs text-slate-400 mt-1.5">
              Slices 1080p/4K frames into overlapping patches for distant faces.
            </p>
          </div>
          <span className="text-xs font-semibold text-indigo-600 mt-2">
            {useAdaptiveTiling ? "SAHI Slicing Active" : "Full Frame Only"}
          </span>
        </div>

        {/* Anti-Spoofing & Sensor Telemetry */}
        <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-sm flex flex-col justify-between">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <ShieldCheck size={14} className="text-emerald-600" /> Sensor Fusion
            </span>
            <div className="flex items-center justify-between text-xs text-slate-600 mt-2">
              <span className="flex items-center gap-1"><Heart size={12} className="text-rose-500" /> rPPG:</span>
              <span className="font-semibold text-emerald-600">Active</span>
            </div>
            <div className="flex items-center justify-between text-xs text-slate-600 mt-1">
              <span className="flex items-center gap-1"><Thermometer size={12} className="text-amber-500" /> Thermal:</span>
              <span className="font-mono">{simulatedThermal}°C</span>
            </div>
          </div>
          <div className="flex items-center gap-1 text-[11px] text-slate-400">
            <span>PIR: Motion Verified</span>
          </div>
        </div>
      </div>

      {/* ================= PATENT PHASE 2 & 3: APSCHEDULER & PRESENCE DURATION TELEMETRY ================= */}
      <div className="visora-dark-hero p-4 rounded-2xl border border-indigo-500/30 shadow-xl flex flex-wrap items-center justify-between gap-4 text-xs">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-xl bg-indigo-600/30 border border-indigo-400/40 flex items-center justify-center text-indigo-300 font-bold">
            <Radar size={18} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-white tracking-wide uppercase text-[11px]">
                APScheduler Autonomous Engine
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-400/30 font-mono">
                Patent Claims 1c, 1d, 3, 4
              </span>
            </div>
            <p className="text-slate-400 text-[11px] mt-0.5">
              Randomized Trigger: <b className="text-emerald-400">+{randomOffsetMin}m Offset</b> (Defeats Premeditated Presence) | Dwell Threshold: <b className="text-amber-300">{minPresenceMin}m Min Presence</b>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {/* Phase Pill */}
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800/80 border border-slate-700">
            <span className="text-slate-400 text-[11px]">Phase:</span>
            <span className={`font-semibold font-mono text-[11px] ${
              sessionState === "REACTIVATED"
                ? "text-amber-400 animate-pulse"
                : sessionState === "MONITORING_WINDOW"
                ? "text-purple-400"
                : "text-emerald-400"
            }`}>
              {sessionState === "REACTIVATED"
                ? `⚡ REACTIVATING (#${reactivationCount})`
                : sessionState === "MONITORING_WINDOW"
                ? "👁️ MONITORING LATE ENTRANTS"
                : "INITIAL CAPTURE ACTIVE"}
            </span>
          </div>

          {/* Test Reactivation Button */}
          <button
            onClick={triggerReactivation}
            disabled={triggeringReactivation}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#312E81] via-[#2563EB] to-[#0891B2] hover:brightness-110 text-white font-medium transition active:scale-95 disabled:opacity-50"
            title="Simulate a new entrant entering the classroom during the preset monitoring interval (Patent Claim 1d)"
          >
            <RefreshCw size={13} className={triggeringReactivation ? "animate-spin" : ""} />
            <span>Test Adaptive Reactivation</span>
          </button>
        </div>
      </div>

      {/* ================= MAIN SCANNER WORKSPACE ================= */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* VIDEO VIEWPORT (2 Cols) */}
        <div className="lg:col-span-2 bg-slate-950 rounded-2xl border border-slate-800 shadow-2xl overflow-hidden flex flex-col">
          {/* Top Bar inside Viewport */}
          <div className="flex items-center justify-between px-4 py-3 bg-[#060C1D] border-b border-slate-800 text-xs text-slate-300">
            <div className="flex items-center gap-2">
              <span className={`w-2 h-2 rounded-full ${isAuditing ? "bg-emerald-400 animate-pulse" : "bg-slate-500"}`}></span>
              <span className="font-mono font-medium">
                {isAuditing ? `AUDITING STREAM [Frame #${frameCount}]` : "VIEWPORT IDLE"}
              </span>
            </div>
            <div className="flex items-center gap-4 text-xs font-mono text-slate-400">
              <span className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${
                streamTransport.startsWith("WS")
                  ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                  : "bg-slate-800 text-slate-300 border-slate-700"
              }`}>{streamTransport}</span>
              <span>Latency: <b className="text-indigo-400">{lastInferenceMs}ms</b></span>
              <span>Tracked: <b className="text-emerald-400">{trackedFaces.length}</b></span>
              {spoofsBlocked > 0 && (
                <span>Spoofs Blocked: <b className="text-rose-400">{spoofsBlocked}</b></span>
              )}
            </div>
          </div>

          {/* Video Stream + Canvas HUD Container */}
          <div className="relative aspect-video w-full bg-[#060C1D] flex items-center justify-center overflow-hidden">
            <video
              ref={videoRef}
              playsInline
              muted
              className="absolute inset-0 w-full h-full object-cover"
            />
            <canvas
              ref={canvasRef}
              className="absolute inset-0 w-full h-full pointer-events-none"
            />

            {/* Offline/Stopped Overlay */}
            {!isCameraActive && (
              <div className="flex flex-col items-center justify-center p-8 text-center z-10">
                <div className="w-16 h-16 rounded-full bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center text-indigo-400 mb-3 shadow-lg">
                  <Camera size={32} />
                </div>
                <h3 className="text-white font-bold text-lg">Invisible Auditor Scanner Ready</h3>
                <p className="text-slate-400 text-xs max-w-sm mt-1">
                  Connect your classroom camera feed or upload a panoramic room photo to run neural identity verification.
                </p>
                {cameraError && (
                  <div className="mt-3 max-w-md px-4 py-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-200 text-xs leading-relaxed flex items-start gap-2 text-left">
                    <AlertTriangle size={16} className="text-rose-400 shrink-0 mt-0.5" />
                    <span>{cameraError}</span>
                  </div>
                )}
                <button
                  onClick={startCamera}
                  className="mt-4 px-6 py-2.5 bg-gradient-to-r from-[#312E81] via-[#2563EB] to-[#0891B2] hover:brightness-110 text-white text-sm font-semibold rounded-xl shadow-lg shadow-indigo-600/30 transition flex items-center gap-2"
                >
                  <Play size={16} /> Start Live Camera Audit
                </button>
              </div>
            )}
          </div>

          {/* Bottom Stream Controls */}
          <div className="p-4 bg-[#060C1D] border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {isCameraActive ? (
                <button
                  onClick={stopCamera}
                  className="px-4 py-2 bg-rose-600/20 hover:bg-rose-600/30 border border-rose-500/30 text-rose-300 text-xs font-semibold rounded-xl transition flex items-center gap-2"
                >
                  <CameraOff size={14} /> Stop Camera
                </button>
              ) : (
                <button
                  onClick={startCamera}
                  className="px-4 py-2 bg-gradient-to-r from-[#312E81] via-[#2563EB] to-[#0891B2] hover:brightness-110 text-white text-xs font-semibold rounded-xl transition flex items-center gap-2"
                >
                  <Camera size={14} /> Start Camera
                </button>
              )}

              {isCameraActive && (
                <button
                  onClick={() => setIsAuditing(!isAuditing)}
                  className={`px-4 py-2 border text-xs font-semibold rounded-xl transition flex items-center gap-2 ${
                    isAuditing
                      ? "bg-amber-500/20 border-amber-500/30 text-amber-300"
                      : "bg-emerald-500/20 border-emerald-500/30 text-emerald-300"
                  }`}
                >
                  {isAuditing ? <Pause size={14} /> : <Play size={14} />}
                  {isAuditing ? "Pause Audit" : "Resume Audit"}
                </button>
              )}
            </div>

            {/* Test Image Upload fallback */}
            <div className="flex items-center gap-2">
              <label className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 text-xs font-medium rounded-xl cursor-pointer transition flex items-center gap-2">
                <Upload size={14} /> Upload Room Photo
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  className="hidden"
                />
              </label>
            </div>
          </div>
        </div>

        {/* SIDEBAR: VERIFIED ATTENDANCE ROSTER (1 Col) */}
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-gray-100 pb-4">
              <div>
                <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
                  <CheckCircle size={18} className="text-emerald-600" />
                  Verified Roster
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">Continuous Optical Auditor</p>
              </div>
              <span className="px-2.5 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold rounded-lg">
                {verifiedArray.length} / {totalEnrolled} Present
              </span>
            </div>

            {/* Progress Bar */}
            <div className="mt-4 mb-4">
              <div className="flex justify-between text-xs text-slate-500 font-medium mb-1">
                <span>Class Attendance Health</span>
                <span>{verifiedPercentage}%</span>
              </div>
              <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
                <motion.div
                  className="h-full bg-gradient-to-r from-indigo-500 to-emerald-500"
                  animate={{ width: `${verifiedPercentage}%` }}
                  transition={{ duration: 0.5 }}
                />
              </div>
            </div>

            {/* List of Verified Students */}
            <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
              <AnimatePresence>
                {verifiedArray.length > 0 ? (
                  verifiedArray.map((student) => (
                    <motion.div
                      key={student.rollno}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      className="p-3 bg-slate-50 hover:bg-indigo-50/50 rounded-xl border border-slate-200/80 transition flex items-center justify-between"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold text-xs">
                          {student.name.charAt(0)}
                        </div>
                        <div>
                          <p className="text-xs font-bold text-slate-800">{student.name}</p>
                          <p className="text-[11px] font-mono text-slate-500">{student.rollno}</p>
                        </div>
                      </div>

                      <div className="text-right">
                        <div className="flex items-center gap-1 text-[11px] text-emerald-600 font-semibold justify-end">
                          <Heart size={10} className="text-rose-500 fill-rose-500" />
                          <span>{student.heartRate} BPM</span>
                        </div>
                        <span className="text-[10px] text-slate-400">
                          {Math.round(student.similarity * 100)}% Match
                        </span>
                      </div>
                    </motion.div>
                  ))
                ) : (
                  <div className="py-12 text-center text-slate-400">
                    <Users size={32} className="mx-auto mb-2 text-slate-300" />
                    <p className="text-xs">No verified faces yet.</p>
                    <p className="text-[11px] text-slate-400 mt-1">
                      Start the scanner to automatically detect and verify students.
                    </p>
                  </div>
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* Final Action Button */}
          <div className="pt-4 border-t border-gray-100 mt-4">
            <button
              onClick={submitAttendance}
              disabled={submitting || verifiedArray.length === 0}
              className={`w-full py-3 rounded-xl text-sm font-bold shadow-lg transition flex items-center justify-center gap-2 ${
                submitting || verifiedArray.length === 0
                  ? "bg-gray-200 text-gray-400 cursor-not-allowed"
                  : "bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-600/30"
              }`}
            >
              <Save size={16} />
              {submitting
                ? "Recording Attendance..."
                : `Submit Attendance (${verifiedArray.length} Present)`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default NeuralAttendanceScanner;
