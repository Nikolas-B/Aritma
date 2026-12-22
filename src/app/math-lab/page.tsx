"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { create, all } from "mathjs";
import {
  Activity,
  Compass,
  PenTool,
  ClipboardCheck,
  Plus,
  Trash2,
  Save,
  Download,
  Undo2,
  Eraser,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Share2,
  Timer,
  CheckCircle2,
  X,
  StickyNote,
  Sigma,
  Image as ImageIcon,
  HelpCircle,
  GripHorizontal,
  Eye,
  EyeOff,
  Tablet,
  QrCode,
  Copy,
  Maximize2,
  Minimize2,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useApp } from "@/components/AppProvider";
import { MathText, MathBlock } from "@/components/MathText";
import { cn } from "@/lib/utils";

const math = create(all);

/* eslint-disable @typescript-eslint/no-explicit-any */
interface PlotFn {
  id: string;
  expr: string;
  color: string;
  visible: boolean;
  showDerivative: boolean;
}

interface SliderParam {
  name: string;
  value: number;
  min: number;
  max: number;
  step: number;
}

interface StrokePoint {
  x: number;
  y: number;
  p?: number;
}

interface Stroke {
  tool: "pen" | "brush" | "highlighter" | "line" | "arrow" | "circle" | "rect" | "triangle";
  color: string;
  width: number;
  points: StrokePoint[];
}

interface BoardWidget {
  id: string;
  kind: "sticky" | "formula" | "graph" | "question" | "image";
  x: number;
  y: number;
  color?: string;
  title?: string;
  text?: string;
  answer?: string;
  expr?: string;
  imageUrl?: string;
}

const PALETTE = [
  "#1A1814",
  "#D5661B",
  "#FD9647",
  "#729508",
  "#B9DB51",
  "#C82333",
  "#0284C7",
  "#FFFFFF",
];

function MiniPlotSvg({ expr }: { expr: string }) {
  const path = useMemo(() => {
    try {
      const fn = math.compile(expr || "x^2");
      const pts: string[] = [];
      let down = false;
      for (let i = 0; i <= 80; i++) {
        const x = -5 + (i / 80) * 10;
        const y = Number(fn.evaluate({ x }));
        if (!isFinite(y) || Math.abs(y) > 20) {
          down = false;
          continue;
        }
        const sx = ((x + 5) / 10) * 180;
        const sy = 90 - ((y + 5) / 10) * 90;
        pts.push(`${down ? "L" : "M"}${sx.toFixed(1)},${sy.toFixed(1)}`);
        down = true;
      }
      return pts.join(" ");
    } catch {
      return "";
    }
  }, [expr]);

  return (
    <svg viewBox="0 0 180 90" className="w-full h-24 rounded-lg bg-white border border-border">
      <line x1={0} y1={45} x2={180} y2={45} stroke="#CBD5E1" strokeWidth={1} />
      <line x1={90} y1={0} x2={90} y2={90} stroke="#CBD5E1" strokeWidth={1} />
      {path && <path d={path} fill="none" stroke="#D5661B" strokeWidth={2.2} />}
    </svg>
  );
}

export default function MathLabPage() {
  const { user, toast, subscribeRealtime } = useApp();
  const isTeacher = user?.role === "TEACHER";

  // Default to Whiteboard so iPad Paint & Interactive Elements are immediately front-and-center!
  const [tab, setTab] = useState<"whiteboard" | "graph" | "geometry" | "assessments">("whiteboard");
  const [workspaces, setWorkspaces] = useState<any[]>([]);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string | null>(null);
  const [workspaceTitle, setWorkspaceTitle] = useState("Διαδραστικός Πίνακας Μαθήματος");

  // IPAD PAINT WHITEBOARD STATE
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const boardContainerRef = useRef<HTMLDivElement | null>(null);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [widgets, setWidgets] = useState<BoardWidget[]>([
    {
      id: "w-formula-1",
      kind: "formula",
      x: 32,
      y: 28,
      text: "\\int u\\,dv = u v - \\int v\\,du",
    },
    {
      id: "w-q-1",
      kind: "question",
      x: 340,
      y: 28,
      title: "Γρήγορη Άσκηση",
      text: "Βρες την παράγωγο της $f(x) = x^3 + 2x$",
      answer: "$f'(x) = 3x^2 + 2$",
    },
  ]);
  const [revealedWidgets, setRevealedWidgets] = useState<Record<string, boolean>>({});
  const [wbTool, setWbTool] = useState<
    "pen" | "brush" | "highlighter" | "line" | "arrow" | "circle" | "rect" | "triangle" | "eraser"
  >("pen");
  const [wbColor, setWbColor] = useState("#D5661B");
  const [wbWidth, setWbWidth] = useState(3.5);
  const [boardBg, setBoardBg] = useState<"grid" | "plain" | "lined" | "chalk">("grid");
  const [showAxes, setShowAxes] = useState(true);
  const [pencilOnly, setPencilOnly] = useState(false);
  const [ipadFullscreen, setIpadFullscreen] = useState(false);
  const [ipadModalOpen, setIpadModalOpen] = useState(false);
  const [ipadConnectInfo, setIpadConnectInfo] = useState<{
    lanIp: string;
    ipadUrl: string;
    qrSvg: string;
  } | null>(null);
  const [draggingWidget, setDraggingWidget] = useState<{
    id: string;
    offsetX: number;
    offsetY: number;
  } | null>(null);
  const drawingRef = useRef<Stroke | null>(null);
  const [collabWorkspaceId, setCollabWorkspaceId] = useState<string | null>(null);

  // Add-element popover inputs
  const [formulaInput, setFormulaInput] = useState("\\lim_{x \\to 0} \\frac{\\sin x}{x} = 1");

  // GRAPHING CALCULATOR STATE
  const [functions, setFunctions] = useState<PlotFn[]>([
    { id: "f1", expr: "a * sin(b * x) + c", color: "#D5661B", visible: true, showDerivative: true },
    { id: "f2", expr: "0.2 * x^2 - 2", color: "#729508", visible: true, showDerivative: false },
  ]);
  const [sliders, setSliders] = useState<SliderParam[]>([
    { name: "a", value: 2, min: -5, max: 5, step: 0.1 },
    { name: "b", value: 1.5, min: 0.2, max: 4, step: 0.1 },
    { name: "c", value: 0, min: -4, max: 4, step: 0.2 },
  ]);
  const [viewport, setViewport] = useState({ xMin: -8, xMax: 8, yMin: -6, yMax: 6 });
  const [hoverCoord, setHoverCoord] = useState<{ x: number; y: number } | null>(null);
  const [showTable, setShowTable] = useState(false);

  // GEOMETRY STATE
  const [geoPoints, setGeoPoints] = useState<Array<{ id: string; label: string; x: number; y: number }>>([
    { id: "A", label: "A", x: -3, y: -1 },
    { id: "B", label: "B", x: 3, y: 2 },
    { id: "C", label: "C", x: 0, y: 4 },
  ]);
  const [geoMode, setGeoMode] = useState<"point" | "circle" | "polygon">("polygon");
  const [circleRadius, setCircleRadius] = useState(3);

  // QUIZZES STATE
  const [quizzes, setQuizzes] = useState<any[]>([]);
  const [activeQuiz, setActiveQuiz] = useState<any>(null);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, string>>({});
  const [quizSecondsLeft, setQuizSecondsLeft] = useState<number | null>(null);
  const [showCreateQuiz, setShowCreateQuiz] = useState(false);
  const [classes, setClasses] = useState<any[]>([]);
  const [newQuiz, setNewQuiz] = useState({
    title: "",
    topic: "Ανάλυση",
    description: "",
    classId: "",
    timeLimitMinutes: 15,
    randomizeQuestions: false,
    questions: [
      {
        type: "MCQ",
        prompt: "Ποια είναι η παράγωγος της $f(x)=\\sin(2x)$;",
        options: ["$\\cos(2x)$", "$2\\cos(2x)$", "$-2\\cos(2x)$", "$2\\sin(2x)$"],
        correctAnswer: "1",
        explanation: "Από τον κανόνα της αλυσίδας: $2\\cos(2x)$.",
        points: 2,
      },
    ],
  });

  const loadWorkspaces = useCallback(async () => {
    const [wsRes, qzRes, clsRes] = await Promise.all([
      fetch("/api/math-lab", { cache: "no-store" }),
      fetch("/api/quizzes", { cache: "no-store" }),
      fetch("/api/classes", { cache: "no-store" }),
    ]);
    if (wsRes.ok) {
      const list = (await wsRes.json()).workspaces || [];
      setWorkspaces(list);
      const collab = list.find((w: any) => w.mode === "WHITEBOARD" && w.isCollaborative);
      if (collab) setCollabWorkspaceId(collab.id);
    }
    if (qzRes.ok) setQuizzes((await qzRes.json()).quizzes || []);
    if (clsRes.ok) setClasses((await clsRes.json()).classes || []);
  }, []);

  useEffect(() => {
    if (user) loadWorkspaces();
  }, [user, loadWorkspaces]);

  // Support direct iPad QR link: /math-lab?board=<id>&ipad=1
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("ipad") === "1") {
      setTab("whiteboard");
      setPencilOnly(true);
      setIpadFullscreen(true);
    }
    const boardParam = params.get("board");
    if (boardParam && workspaces.length > 0) {
      const target = workspaces.find((w) => w.id === boardParam);
      if (target) {
        setActiveWorkspaceId(target.id);
        setWorkspaceTitle(target.title);
        try {
          const d = JSON.parse(target.dataJson || "{}");
          if (Array.isArray(d.strokes)) setStrokes(d.strokes);
          if (Array.isArray(d.widgets)) setWidgets(d.widgets);
          if (d.boardBg) setBoardBg(d.boardBg);
        } catch {}
      }
    }
  }, [workspaces]);

  const openIpadConnectModal = async () => {
    let targetBoardId = activeWorkspaceId || collabWorkspaceId;
    if (!targetBoardId && isTeacher) {
      const res = await fetch("/api/math-lab", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: workspaceTitle || "Ζωντανός Πίνακας iPad",
          mode: "WHITEBOARD",
          data: { strokes, widgets, boardBg },
          isSharedWithClass: true,
          isCollaborative: true,
        }),
      });
      if (res.ok) {
        const d = await res.json();
        targetBoardId = d.workspace.id;
        setActiveWorkspaceId(targetBoardId);
        setCollabWorkspaceId(targetBoardId);
        loadWorkspaces();
      }
    }
    const netRes = await fetch(
      `/api/network-info?boardId=${encodeURIComponent(targetBoardId || "")}`,
      { cache: "no-store" }
    );
    if (netRes.ok) {
      setIpadConnectInfo(await netRes.json());
      setIpadModalOpen(true);
    }
  };

  useEffect(() => {
    return subscribeRealtime((ev) => {
      if (ev.type === "whiteboard:sync" && ev.payload?.updatedBy !== user?.id) {
        if (ev.payload?.workspaceId === collabWorkspaceId || ev.payload?.workspaceId === activeWorkspaceId) {
          try {
            const parsed = JSON.parse(String(ev.payload.dataJson || "{}"));
            if (Array.isArray(parsed.strokes)) setStrokes(parsed.strokes);
            if (Array.isArray(parsed.widgets)) setWidgets(parsed.widgets);
          } catch {}
        }
      }
    });
  }, [subscribeRealtime, user?.id, collabWorkspaceId, activeWorkspaceId]);

  useEffect(() => {
    if (quizSecondsLeft === null || quizSecondsLeft <= 0) return;
    const t = setInterval(() => setQuizSecondsLeft((s) => (s && s > 0 ? s - 1 : 0)), 1000);
    return () => clearInterval(t);
  }, [quizSecondsLeft]);

  // Render Whiteboard Canvas (high-DPI crisp strokes + iPad pressure + paper styles)
  useEffect(() => {
    if (tab !== "whiteboard") return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Background fill
    ctx.fillStyle = boardBg === "chalk" ? "#132A24" : "#FFFFFF";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Paper pattern
    if (boardBg === "grid") {
      ctx.strokeStyle = "rgba(91, 70, 246, 0.11)";
      ctx.lineWidth = 1;
      for (let x = 0; x < canvas.width; x += 32) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, canvas.height);
        ctx.stroke();
      }
      for (let y = 0; y < canvas.height; y += 32) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
        ctx.stroke();
      }
    } else if (boardBg === "lined") {
      ctx.strokeStyle = "rgba(14, 165, 233, 0.18)";
      ctx.lineWidth = 1;
      for (let y = 36; y < canvas.height; y += 34) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
        ctx.stroke();
      }
    }

    if (showAxes) {
      ctx.strokeStyle = boardBg === "chalk" ? "rgba(255,255,255,0.35)" : "rgba(91, 70, 246, 0.4)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, canvas.height / 2);
      ctx.lineTo(canvas.width, canvas.height / 2);
      ctx.moveTo(canvas.width / 2, 0);
      ctx.lineTo(canvas.width / 2, canvas.height);
      ctx.stroke();
    }

    strokes.forEach((s) => {
      if (!s.points.length) return;
      ctx.save();
      ctx.strokeStyle = s.color;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.globalAlpha = s.tool === "highlighter" ? 0.32 : 1;

      const start = s.points[0];
      const end = s.points[s.points.length - 1];

      if (s.tool === "pen" || s.tool === "brush" || s.tool === "highlighter") {
        // Smooth pressure-aware segments for Apple Pencil / stylus
        for (let i = 1; i < s.points.length; i++) {
          const prev = s.points[i - 1];
          const curr = s.points[i];
          const pressure = curr.p && curr.p > 0 ? curr.p : 0.5;
          const mult = s.tool === "brush" ? 1.8 * (0.4 + pressure * 1.4) : s.tool === "pen" ? 0.6 + pressure * 0.9 : 1;
          ctx.lineWidth = Math.max(1, s.width * mult);
          ctx.beginPath();
          ctx.moveTo(prev.x, prev.y);
          ctx.lineTo(curr.x, curr.y);
          ctx.stroke();
        }
        if (s.points.length === 1) {
          ctx.fillStyle = s.color;
          ctx.beginPath();
          ctx.arc(start.x, start.y, s.width / 2, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (s.tool === "line") {
        ctx.lineWidth = s.width;
        ctx.beginPath();
        ctx.moveTo(start.x, start.y);
        ctx.lineTo(end.x, end.y);
        ctx.stroke();
      } else if (s.tool === "arrow") {
        ctx.lineWidth = s.width;
        ctx.beginPath();
        ctx.moveTo(start.x, start.y);
        ctx.lineTo(end.x, end.y);
        ctx.stroke();
        const angle = Math.atan2(end.y - start.y, end.x - start.x);
        const head = 14 + s.width;
        ctx.beginPath();
        ctx.moveTo(end.x, end.y);
        ctx.lineTo(end.x - head * Math.cos(angle - Math.PI / 6), end.y - head * Math.sin(angle - Math.PI / 6));
        ctx.moveTo(end.x, end.y);
        ctx.lineTo(end.x - head * Math.cos(angle + Math.PI / 6), end.y - head * Math.sin(angle + Math.PI / 6));
        ctx.stroke();
      } else if (s.tool === "rect") {
        ctx.lineWidth = s.width;
        ctx.strokeRect(start.x, start.y, end.x - start.x, end.y - start.y);
      } else if (s.tool === "circle") {
        ctx.lineWidth = s.width;
        const r = Math.hypot(end.x - start.x, end.y - start.y);
        ctx.beginPath();
        ctx.arc(start.x, start.y, r, 0, Math.PI * 2);
        ctx.stroke();
      } else if (s.tool === "triangle") {
        ctx.lineWidth = s.width;
        ctx.beginPath();
        ctx.moveTo((start.x + end.x) / 2, start.y);
        ctx.lineTo(end.x, end.y);
        ctx.lineTo(start.x, end.y);
        ctx.closePath();
        ctx.stroke();
      }
      ctx.restore();
    });
  }, [strokes, tab, showAxes, boardBg]);

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>): StrokePoint => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * e.currentTarget.width,
      y: ((e.clientY - rect.top) / rect.height) * e.currentTarget.height,
      p: e.pointerType === "pen" ? e.pressure : 0.5,
    };
  };

  const syncWhiteboardToServer = async (nextStrokes: Stroke[], nextWidgets = widgets) => {
    const targetId = activeWorkspaceId || collabWorkspaceId;
    if (!targetId) return;
    await fetch("/api/math-lab", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: targetId,
        data: { strokes: nextStrokes, widgets: nextWidgets, boardBg },
      }),
    }).catch(() => {});
  };

  const onWbPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (pencilOnly && e.pointerType === "touch") return; // iPad palm rejection!
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getCanvasPoint(e);
    if (wbTool === "eraser") {
      const next = strokes.filter((s) => !s.points.some((p) => Math.hypot(p.x - pt.x, p.y - pt.y) < 22));
      setStrokes(next);
      syncWhiteboardToServer(next);
      return;
    }
    const stroke: Stroke = {
      tool: wbTool,
      color: wbColor,
      width: wbTool === "highlighter" ? 18 : wbWidth,
      points: [pt],
    };
    drawingRef.current = stroke;
    setStrokes((prev) => [...prev, stroke]);
  };

  const onWbPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    if (pencilOnly && e.pointerType === "touch") return;
    const pt = getCanvasPoint(e);
    const active = drawingRef.current;
    if (active.tool === "pen" || active.tool === "brush" || active.tool === "highlighter") {
      active.points.push(pt);
    } else {
      active.points = [active.points[0], pt];
    }
    setStrokes((prev) => [...prev.slice(0, -1), { ...active, points: [...active.points] }]);
  };

  const onWbPointerUp = () => {
    if (!drawingRef.current) return;
    drawingRef.current = null;
    syncWhiteboardToServer(strokes);
  };

  // Interactive Draggable Whiteboard Widgets
  const addWidget = (kind: BoardWidget["kind"], extra: Partial<BoardWidget> = {}) => {
    const offset = (widgets.length * 36) % 240;
    const w: BoardWidget = {
      id: `w-${Date.now()}`,
      kind,
      x: 40 + offset,
      y: 40 + (offset % 140),
      ...extra,
    };
    const next = [...widgets, w];
    setWidgets(next);
    syncWhiteboardToServer(strokes, next);
  };

  const updateWidget = (id: string, patch: Partial<BoardWidget>) => {
    const next = widgets.map((w) => (w.id === id ? { ...w, ...patch } : w));
    setWidgets(next);
  };

  const removeWidget = (id: string) => {
    const next = widgets.filter((w) => w.id !== id);
    setWidgets(next);
    syncWhiteboardToServer(strokes, next);
  };

  const handleWidgetImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        addWidget("image", { title: file.name, imageUrl: reader.result });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleBoardPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingWidget || !boardContainerRef.current) return;
    const rect = boardContainerRef.current.getBoundingClientRect();
    const x = Math.max(8, Math.min(rect.width - 140, e.clientX - rect.left - draggingWidget.offsetX));
    const y = Math.max(8, Math.min(rect.height - 80, e.clientY - rect.top - draggingWidget.offsetY));
    updateWidget(draggingWidget.id, { x, y });
  };

  const handleBoardPointerUp = () => {
    if (draggingWidget) {
      setDraggingWidget(null);
      syncWhiteboardToServer(strokes, widgets);
    }
  };

  const saveWorkspace = async (share = false) => {
    const mode = tab === "graph" ? "GRAPH" : tab === "geometry" ? "GEOMETRY" : "WHITEBOARD";
    const data =
      mode === "GRAPH"
        ? { functions, sliders, viewport }
        : mode === "GEOMETRY"
          ? { geoPoints, geoMode, circleRadius }
          : { strokes, widgets, boardBg };
    const res = await fetch("/api/math-lab", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: workspaceTitle || "Πίνακας Μαθήματος",
        mode,
        data,
        isSharedWithTeacher: !isTeacher && share,
        isSharedWithClass: isTeacher && share,
        isCollaborative: isTeacher && mode === "WHITEBOARD" && share,
      }),
    });
    if (res.ok) {
      const d = await res.json();
      setActiveWorkspaceId(d.workspace.id);
      toast({
        title: share ? "Αποθηκεύτηκε και μοιράστηκε ζωντανά!" : "Ο πίνακας αποθηκεύτηκε!",
        variant: "success",
      });
      loadWorkspaces();
    }
  };

  const loadSavedWorkspace = (ws: any) => {
    setActiveWorkspaceId(ws.id);
    setWorkspaceTitle(ws.title);
    try {
      const d = JSON.parse(ws.dataJson || "{}");
      if (ws.mode === "GRAPH") {
        setTab("graph");
        if (d.functions) setFunctions(d.functions);
        if (d.sliders) setSliders(d.sliders);
        if (d.viewport) setViewport(d.viewport);
      } else if (ws.mode === "GEOMETRY") {
        setTab("geometry");
        if (d.geoPoints) setGeoPoints(d.geoPoints);
      } else if (ws.mode === "WHITEBOARD") {
        setTab("whiteboard");
        setStrokes(d.strokes || []);
        setWidgets(d.widgets || []);
        if (d.boardBg) setBoardBg(d.boardBg);
      }
    } catch {}
  };

  // Graph helpers
  const scope = useMemo(() => {
    const obj: Record<string, number> = {};
    sliders.forEach((s) => (obj[s.name] = s.value));
    return obj;
  }, [sliders]);

  const W = 720;
  const H = 420;
  const toSvgX = (x: number) => ((x - viewport.xMin) / (viewport.xMax - viewport.xMin)) * W;
  const toSvgY = (y: number) => H - ((y - viewport.yMin) / (viewport.yMax - viewport.yMin)) * H;
  const fromSvgX = (px: number) => viewport.xMin + (px / W) * (viewport.xMax - viewport.xMin);
  const fromSvgY = (py: number) => viewport.yMin + ((H - py) / H) * (viewport.yMax - viewport.yMin);

  const plottedPaths = useMemo(() => {
    const samples = 360;
    const dx = (viewport.xMax - viewport.xMin) / samples;
    return functions
      .filter((f) => f.visible && f.expr.trim())
      .map((f) => {
        let compiled: any = null;
        let derivCompiled: any = null;
        try {
          compiled = math.compile(f.expr);
          if (f.showDerivative) derivCompiled = math.derivative(f.expr, "x").compile();
        } catch {}

        const buildPath = (fn: any) => {
          if (!fn) return "";
          const segs: string[] = [];
          let penDown = false;
          let prevY = 0;
          for (let i = 0; i <= samples; i++) {
            const x = viewport.xMin + i * dx;
            try {
              const y = Number(fn.evaluate({ ...scope, x }));
              if (!isFinite(y) || Math.abs(y) > 1e4) { penDown = false; continue; }
              const sx = toSvgX(x);
              const sy = toSvgY(y);
              if (penDown && Math.abs(sy - prevY) > H * 1.4) penDown = false;
              segs.push(`${penDown ? "L" : "M"}${sx.toFixed(1)},${sy.toFixed(1)}`);
              penDown = true;
              prevY = sy;
            } catch { penDown = false; }
          }
          return segs.join(" ");
        };
        return { ...f, path: buildPath(compiled), derivPath: f.showDerivative ? buildPath(derivCompiled) : "" };
      });
  }, [functions, scope, viewport]);

  const tableRows = useMemo(() => {
    return [-4, -3, -2, -1, 0, 1, 2, 3, 4].map((x) => ({
      x,
      vals: functions.map((f) => {
        try {
          const v = Number(math.compile(f.expr).evaluate({ ...scope, x }));
          return isFinite(v) ? v.toFixed(2) : "—";
        } catch { return "σφάλμα"; }
      }),
    }));
  }, [functions, scope]);

  const zoom = (factor: number) => {
    const cx = (viewport.xMin + viewport.xMax) / 2;
    const cy = (viewport.yMin + viewport.yMax) / 2;
    const rx = ((viewport.xMax - viewport.xMin) / 2) * factor;
    const ry = ((viewport.yMax - viewport.yMin) / 2) * factor;
    setViewport({ xMin: cx - rx, xMax: cx + rx, yMin: cy - ry, yMax: cy + ry });
  };

  const geoMetrics = useMemo(() => {
    if (geoPoints.length < 2) return null;
    const [A, B, C] = geoPoints;
    const distAB = Math.hypot(B.x - A.x, B.y - A.y);
    const midAB = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 };
    const slopeAB = Math.abs(B.x - A.x) < 1e-6 ? "∞" : ((B.y - A.y) / (B.x - A.x)).toFixed(2);
    const areaABC = C ? Math.abs((A.x * (B.y - C.y) + B.x * (C.y - A.y) + C.x * (A.y - B.y)) / 2) : null;
    return { distAB, midAB, slopeAB, areaABC };
  }, [geoPoints]);

  const handleSubmitQuiz = async () => {
    if (!activeQuiz) return;
    const res = await fetch("/api/quizzes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "submit_attempt", quizId: activeQuiz.id, answers: quizAnswers }),
    });
    const d = await res.json();
    if (res.ok) {
      toast({ title: `Υποβλήθηκε! Βαθμός: ${d.attempt.autoScore}/${d.attempt.maxScore}`, variant: "success" });
      setActiveQuiz(null);
      setQuizSecondsLeft(null);
      loadWorkspaces();
    }
  };

  const handleCreateQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/quizzes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newQuiz),
    });
    if (res.ok) {
      toast({ title: "Το διαδραστικό κουίζ δημοσιεύτηκε!", variant: "success" });
      setShowCreateQuiz(false);
      loadWorkspaces();
    }
  };

  return (
    <AppShell>
      <div className="space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-ink">
              Διαδραστικός Πίνακας &amp; Εργαστήριο
            </h1>
            <p className="text-xs text-ink-secondary mt-0.5">
              Σχεδίασε με iPad / Apple Pencil, πρόσθεσε διαδραστικά στοιχεία, γραφήματα, γεωμετρία και κουίζ.
            </p>
          </div>

          <div className="inline-flex flex-wrap rounded-xl border border-border p-1 bg-surface shadow-sm gap-1">
            {[
              { id: "whiteboard", label: "Πίνακας iPad", icon: PenTool },
              { id: "graph", label: "Γραφήματα", icon: Activity },
              { id: "geometry", label: "Γεωμετρία", icon: Compass },
              { id: "assessments", label: "Κουίζ & Τεστ", icon: ClipboardCheck },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  onClick={() => setTab(item.id as any)}
                  className={cn(
                    "px-3.5 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors",
                    tab === item.id ? "bg-accent text-white shadow-sm" : "text-ink-secondary hover:bg-surface-subtle"
                  )}
                >
                  <Icon className="w-4 h-4" /> {item.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Saved Boards / Share Bar */}
        {tab !== "assessments" && (
          <div className="card-aritma p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <input
                value={workspaceTitle}
                onChange={(e) => setWorkspaceTitle(e.target.value)}
                className="input-aritma text-xs py-1.5 w-56 font-bold"
                placeholder="Όνομα πίνακα..."
              />
              <button onClick={() => saveWorkspace(false)} className="btn-secondary text-xs py-1.5">
                <Save className="w-3.5 h-3.5" /> Αποθήκευση
              </button>
              <button onClick={() => saveWorkspace(true)} className="btn-primary text-xs py-1.5">
                <Share2 className="w-3.5 h-3.5" />
                {isTeacher ? "Ζωντανή Κοινοποίηση στο Τμήμα" : "Αποστολή στον Καθηγητή"}
              </button>
              {tab === "whiteboard" && (
                <button
                  onClick={openIpadConnectModal}
                  className="btn-lime text-xs py-1.5"
                >
                  <QrCode className="w-3.5 h-3.5" /> Σύνδεση iPad (QR / Ζωντανά)
                </button>
              )}
              <button
                onClick={() => {
                  setActiveWorkspaceId(null);
                  setWorkspaceTitle(`Νέος Πίνακας ${workspaces.length + 1}`);
                  setStrokes([]);
                  setWidgets([]);
                }}
                className="btn-secondary text-xs py-1.5"
              >
                <Plus className="w-3.5 h-3.5" /> Νέος Πίνακας
              </button>
            </div>

            {workspaces.length > 0 && (
              <div className="flex items-center gap-1.5 overflow-x-auto">
                <span className="text-[11px] font-bold text-ink-muted shrink-0">Αποθηκευμένοι:</span>
                {workspaces.slice(0, 5).map((ws) => (
                  <button
                    key={ws.id}
                    onClick={() => loadSavedWorkspace(ws)}
                    className={cn(
                      "text-[11px] font-bold px-2.5 py-1 rounded-lg border shrink-0",
                      activeWorkspaceId === ws.id
                        ? "border-accent bg-accent-soft text-accent"
                        : "border-border bg-surface text-ink-secondary hover:border-accent"
                    )}
                  >
                    {ws.title}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 1: IPAD PAINT & INTERACTIVE WHITEBOARD */}
        {tab === "whiteboard" && (
          <div
            className={cn(
              "card-aritma p-4 space-y-3",
              ipadFullscreen && "fixed inset-0 z-50 rounded-none overflow-y-auto bg-[#FFF1E6] dark:bg-[#181712]"
            )}
          >
            {/* Paint & iPad Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-border text-xs">
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { id: "pen", label: "Στυλό" },
                  { id: "brush", label: "Πινέλο" },
                  { id: "highlighter", label: "Μαρκαδόρος" },
                  { id: "line", label: "Ευθεία" },
                  { id: "arrow", label: "Βέλος" },
                  { id: "circle", label: "Κύκλος" },
                  { id: "rect", label: "Ορθογώνιο" },
                  { id: "triangle", label: "Τρίγωνο" },
                  { id: "eraser", label: "Γόμα" },
                ].map((t) => (
                  <button
                    key={t.id}
                    onClick={() => setWbTool(t.id as any)}
                    className={cn(
                      "px-2.5 py-1.5 rounded-lg border font-bold transition-all",
                      wbTool === t.id
                        ? "bg-accent text-white border-accent shadow-sm"
                        : "border-border bg-surface text-ink-secondary hover:border-accent"
                    )}
                  >
                    {t.id === "eraser" ? <Eraser className="w-3.5 h-3.5 inline mr-1" /> : null}
                    {t.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => setPencilOnly((v) => !v)}
                  className={cn(
                    "px-2.5 py-1.5 rounded-lg border text-xs font-bold inline-flex items-center gap-1.5",
                    pencilOnly
                      ? "bg-emerald-600 text-white border-emerald-600"
                      : "border-border bg-surface text-ink-secondary"
                  )}
                  title="Αγνοεί το άγγιγμα της παλάμης στο iPad — γράφει μόνο με Apple Pencil"
                >
                  <Tablet className="w-3.5 h-3.5" />
                  {pencilOnly ? "Μόνο Apple Pencil: Ενεργό" : "Λειτουργία iPad / Pencil"}
                </button>

                <button
                  onClick={() => setIpadFullscreen((v) => !v)}
                  className="btn-secondary py-1.5 px-2.5 text-xs"
                  title="Πλήρης οθόνη πίνακα"
                >
                  {ipadFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                  {ipadFullscreen ? "Έξοδος" : "Πλήρης Οθόνη"}
                </button>

                <select
                  value={boardBg}
                  onChange={(e) => {
                    const next = e.target.value as any;
                    setBoardBg(next);
                    if (next === "chalk" && wbColor === "#14172B") setWbColor("#FFFFFF");
                    if (next !== "chalk" && wbColor === "#FFFFFF") setWbColor("#5B46F6");
                  }}
                  className="input-aritma py-1.5 text-xs font-semibold"
                >
                  <option value="grid">Τετραγωνισμένο (Μιλιμετρέ)</option>
                  <option value="plain">Καθαρό Λευκό</option>
                  <option value="lined">Γραμμωτό Τετράδιο</option>
                  <option value="chalk">Μαυροπίνακας</option>
                </select>
              </div>
            </div>

            {/* Colors, Thickness & Interactive Element Creators */}
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-bold text-ink-muted">Χρώμα:</span>
                {PALETTE.map((c) => (
                  <button
                    key={c}
                    onClick={() => setWbColor(c)}
                    className={cn(
                      "w-6 h-6 rounded-full border-2 shadow-sm transition-transform",
                      wbColor === c ? "border-accent scale-125" : "border-slate-300"
                    )}
                    style={{ backgroundColor: c }}
                    aria-label={`Χρώμα ${c}`}
                  />
                ))}
                <span className="font-bold text-ink-muted ml-2">Πάχος:</span>
                <input
                  type="range"
                  min="1.5"
                  max="12"
                  step="0.5"
                  value={wbWidth}
                  onChange={(e) => setWbWidth(Number(e.target.value))}
                  className="w-24 accent-accent"
                />
                <label className="flex items-center gap-1.5 ml-2 font-semibold">
                  <input type="checkbox" checked={showAxes} onChange={(e) => setShowAxes(e.target.checked)} />
                  Άξονες
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  onClick={() => {
                    const n = strokes.slice(0, -1);
                    setStrokes(n);
                    syncWhiteboardToServer(n);
                  }}
                  className="btn-secondary py-1 px-2.5 text-xs"
                  title="Αναίρεση"
                >
                  <Undo2 className="w-3.5 h-3.5" /> Αναίρεση
                </button>
                <button
                  onClick={() => {
                    setStrokes([]);
                    setWidgets([]);
                    syncWhiteboardToServer([], []);
                  }}
                  className="btn-secondary py-1 px-2.5 text-xs"
                >
                  Καθαρισμός
                </button>
                <button
                  onClick={() => {
                    const url = canvasRef.current?.toDataURL("image/png");
                    if (url) {
                      const a = document.createElement("a");
                      a.href = url;
                      a.download = "aritma-pinakas.png";
                      a.click();
                    }
                  }}
                  className="btn-primary py-1 px-3 text-xs"
                >
                  <Download className="w-3.5 h-3.5" /> Αποθήκευση Εικόνας
                </button>
              </div>
            </div>

            {/* Interactive Elements Bar (Teacher & Student draggable cards) */}
            <div className="p-3 rounded-xl bg-accent-soft/55 border border-accent/25 flex flex-wrap items-center gap-2 text-xs">
              <span className="font-extrabold text-accent mr-1">
                + Προσθήκη Διαδραστικού Στοιχείου στον Πίνακα:
              </span>
              <button
                onClick={() =>
                  addWidget("sticky", {
                    color: "#FEF08A",
                    title: "Σημείωση",
                    text: "Μην ξεχάσεις το πεδίο ορισμού!",
                  })
                }
                className="btn-secondary py-1.5 px-2.5 text-xs bg-amber-100 border-amber-300 text-amber-950"
              >
                <StickyNote className="w-3.5 h-3.5" /> Σημείωμα
              </button>
              <button
                onClick={() => addWidget("formula", { text: formulaInput })}
                className="btn-secondary py-1.5 px-2.5 text-xs bg-violet-100 border-violet-300 text-violet-950"
              >
                <Sigma className="w-3.5 h-3.5" /> Μαθηματικός Τύπος
              </button>
              <button
                onClick={() => addWidget("graph", { title: "Γράφημα f(x)", expr: "sin(x)" })}
                className="btn-secondary py-1.5 px-2.5 text-xs bg-sky-100 border-sky-300 text-sky-950"
              >
                <Activity className="w-3.5 h-3.5" /> Διαδραστικό Γράφημα
              </button>
              <button
                onClick={() =>
                  addWidget("question", {
                    title: "Κάρτα Άσκησης",
                    text: "Υπολόγισε το $\\int_0^2 3x^2\\,dx$",
                    answer: "$[x^3]_0^2 = 8$",
                  })
                }
                className="btn-secondary py-1.5 px-2.5 text-xs bg-emerald-100 border-emerald-300 text-emerald-950"
              >
                <HelpCircle className="w-3.5 h-3.5" /> Κάρτα Άσκησης
              </button>
              <label className="btn-secondary py-1.5 px-2.5 text-xs bg-rose-100 border-rose-300 text-rose-950 cursor-pointer">
                <ImageIcon className="w-3.5 h-3.5" /> Εικόνα / Φωτογραφία iPad
                <input type="file" accept="image/*" className="hidden" onChange={handleWidgetImageUpload} />
              </label>

              <div className="flex items-center gap-1 ml-auto">
                <input
                  value={formulaInput}
                  onChange={(e) => setFormulaInput(e.target.value)}
                  className="input-aritma py-1 px-2 text-[11px] font-mono w-48"
                  placeholder="Τύπος LaTeX..."
                />
              </div>
            </div>

            {/* Interactive Canvas + Draggable Widgets Layer */}
            <div
              ref={boardContainerRef}
              onPointerMove={handleBoardPointerMove}
              onPointerUp={handleBoardPointerUp}
              onPointerLeave={handleBoardPointerUp}
              className="relative rounded-2xl border-2 border-accent/30 overflow-hidden shadow-inner select-none"
            >
              <canvas
                ref={canvasRef}
                width={1120}
                height={580}
                onPointerDown={onWbPointerDown}
                onPointerMove={onWbPointerMove}
                onPointerUp={onWbPointerUp}
                onPointerCancel={onWbPointerUp}
                className="w-full h-[520px] touch-none cursor-crosshair block"
              />

              {/* Draggable Interactive Elements */}
              {widgets.map((w) => (
                <div
                  key={w.id}
                  style={{
                    left: w.x,
                    top: w.y,
                    backgroundColor: w.kind === "sticky" ? w.color || "#FEF08A" : undefined,
                  }}
                  className={cn(
                    "absolute z-10 rounded-xl shadow-lg border transition-shadow",
                    w.kind === "sticky"
                      ? "w-52 p-2.5 border-amber-400 text-slate-900"
                      : "w-64 p-3 bg-white/95 dark:bg-[#191F38]/95 border-accent/35 text-ink"
                  )}
                >
                  {/* Drag Handle */}
                  <div
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      const rect = e.currentTarget.parentElement!.getBoundingClientRect();
                      setDraggingWidget({
                        id: w.id,
                        offsetX: e.clientX - rect.left,
                        offsetY: e.clientY - rect.top,
                      });
                    }}
                    className="flex items-center justify-between gap-2 pb-1.5 mb-1.5 border-b border-black/10 cursor-grab active:cursor-grabbing touch-none"
                  >
                    <span className="text-[11px] font-extrabold inline-flex items-center gap-1 opacity-80">
                      <GripHorizontal className="w-3.5 h-3.5" />
                      {w.kind === "sticky"
                        ? "Σημείωμα"
                        : w.kind === "formula"
                          ? "Μαθηματικός Τύπος"
                          : w.kind === "graph"
                            ? "Γράφημα f(x)"
                            : w.kind === "question"
                              ? w.title || "Άσκηση"
                              : "Εικόνα"}
                    </span>
                    <button
                      onClick={() => removeWidget(w.id)}
                      className="p-0.5 rounded hover:bg-black/10 text-rose-600"
                      aria-label="Αφαίρεση"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {w.kind === "sticky" && (
                    <textarea
                      rows={3}
                      value={w.text || ""}
                      onChange={(e) => updateWidget(w.id, { text: e.target.value })}
                      className="w-full bg-transparent text-xs font-semibold focus:outline-none resize-none"
                    />
                  )}

                  {w.kind === "formula" && (
                    <div className="space-y-1.5">
                      <div className="p-2 rounded-lg bg-surface-subtle text-center overflow-x-auto">
                        <MathBlock latex={w.text || ""} display={false} />
                      </div>
                      {isTeacher && (
                        <input
                          value={w.text || ""}
                          onChange={(e) => updateWidget(w.id, { text: e.target.value })}
                          className="input-aritma w-full py-1 text-[10px] font-mono"
                        />
                      )}
                    </div>
                  )}

                  {w.kind === "graph" && (
                    <div className="space-y-1.5">
                      <MiniPlotSvg expr={w.expr || "sin(x)"} />
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-[11px] font-bold text-accent">f(x)=</span>
                        <input
                          value={w.expr || ""}
                          onChange={(e) => updateWidget(w.id, { expr: e.target.value })}
                          className="input-aritma flex-1 py-1 text-[11px] font-mono"
                        />
                      </div>
                    </div>
                  )}

                  {w.kind === "question" && (
                    <div className="space-y-2 text-xs">
                      {isTeacher ? (
                        <>
                          <input
                            value={w.text || ""}
                            onChange={(e) => updateWidget(w.id, { text: e.target.value })}
                            className="input-aritma w-full py-1 text-[11px]"
                            placeholder="Ερώτηση..."
                          />
                          <input
                            value={w.answer || ""}
                            onChange={(e) => updateWidget(w.id, { answer: e.target.value })}
                            className="input-aritma w-full py-1 text-[11px]"
                            placeholder="Απάντηση..."
                          />
                        </>
                      ) : null}
                      <MathText text={w.text || ""} className="font-semibold" />
                      <button
                        onClick={() =>
                          setRevealedWidgets((prev) => ({ ...prev, [w.id]: !prev[w.id] }))
                        }
                        className="btn-secondary w-full py-1 text-[11px]"
                      >
                        {revealedWidgets[w.id] ? (
                          <>
                            <EyeOff className="w-3 h-3" /> Απόκρυψη Λύσης
                          </>
                        ) : (
                          <>
                            <Eye className="w-3 h-3" /> Εμφάνιση Λύσης
                          </>
                        )}
                      </button>
                      {revealedWidgets[w.id] && (
                        <div className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-200 font-semibold">
                          <MathText text={w.answer || ""} />
                        </div>
                      )}
                    </div>
                  )}

                  {w.kind === "image" && w.imageUrl && (
                    <img
                      src={w.imageUrl}
                      alt={w.title || "Εικόνα"}
                      className="w-full max-h-40 object-contain rounded-lg"
                    />
                  )}
                </div>
              ))}
            </div>
            <p className="text-[11px] text-ink-muted font-medium">
              Συμβουλή iPad: Ενεργοποίησε το «Μόνο Apple Pencil» για να ακουμπάς άνετα το χέρι σου στην οθόνη. Σύρε οποιοδήποτε διαδραστικό στοιχείο από την πάνω μπάρα του!
            </p>
          </div>
        )}

        {/* TAB 2: GRAPHING */}
        {tab === "graph" && (
          <div className="grid lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-4 space-y-4">
              <div className="card-aritma p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-bold uppercase text-ink-muted">Συναρτήσεις f(x)</h2>
                  <button
                    onClick={() =>
                      setFunctions((p) => [
                        ...p,
                        { id: `f${Date.now()}`, expr: "cos(x)", color: PALETTE[(p.length + 1) % PALETTE.length], visible: true, showDerivative: false },
                      ])
                    }
                    className="btn-ghost text-xs py-1 px-2 text-accent font-bold"
                  >
                    <Plus className="w-3.5 h-3.5" /> Προσθήκη
                  </button>
                </div>
                {functions.map((f, idx) => (
                  <div key={f.id} className="p-2.5 rounded-xl border border-border bg-surface-subtle/60 space-y-2">
                    <div className="flex items-center gap-2">
                      <span className="w-3.5 h-3.5 rounded-full shrink-0" style={{ backgroundColor: f.color }} />
                      <span className="font-mono text-xs font-bold text-ink-muted">f{idx + 1}(x)=</span>
                      <input
                        value={f.expr}
                        onChange={(e) =>
                          setFunctions((p) => p.map((x) => (x.id === f.id ? { ...x, expr: e.target.value } : x)))
                        }
                        className="input-aritma flex-1 py-1 text-xs font-mono"
                      />
                      <button onClick={() => setFunctions((p) => p.filter((x) => x.id !== f.id))} className="text-ink-muted hover:text-danger">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <label className="flex items-center gap-1.5 text-[11px] font-semibold text-ink-secondary">
                      <input
                        type="checkbox"
                        checked={f.showDerivative}
                        onChange={(e) =>
                          setFunctions((p) => p.map((x) => (x.id === f.id ? { ...x, showDerivative: e.target.checked } : x)))
                        }
                      />
                      Εμφάνιση παραγώγου f&apos;(x)
                    </label>
                  </div>
                ))}
              </div>

              <div className="card-aritma p-4 space-y-3">
                <h2 className="text-xs font-bold uppercase text-ink-muted">Ρυθμιστές Παραμέτρων</h2>
                {sliders.map((s) => (
                  <div key={s.name} className="space-y-1">
                    <div className="flex justify-between text-xs font-mono">
                      <span className="font-bold text-accent">{s.name}</span>
                      <span className="font-bold">{s.value.toFixed(1)}</span>
                    </div>
                    <input
                      type="range"
                      min={s.min}
                      max={s.max}
                      step={s.step}
                      value={s.value}
                      onChange={(e) =>
                        setSliders((p) => p.map((x) => (x.name === s.name ? { ...x, value: Number(e.target.value) } : x)))
                      }
                      className="w-full accent-accent"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-8 card-aritma p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-1.5">
                  <button onClick={() => zoom(0.75)} className="btn-secondary py-1 px-2"><ZoomIn className="w-3.5 h-3.5" /></button>
                  <button onClick={() => zoom(1.33)} className="btn-secondary py-1 px-2"><ZoomOut className="w-3.5 h-3.5" /></button>
                  <button onClick={() => setViewport({ xMin: -8, xMax: 8, yMin: -6, yMax: 6 })} className="btn-secondary py-1 px-2.5 text-xs">
                    <RotateCcw className="w-3.5 h-3.5" /> Επαναφορά
                  </button>
                  <button onClick={() => setShowTable((v) => !v)} className="btn-secondary py-1 px-2.5 text-xs">
                    {showTable ? "Απόκρυψη Πίνακα Τιμών" : "Πίνακας Τιμών"}
                  </button>
                </div>
                <span className="font-mono font-bold text-accent">
                  {hoverCoord ? `(${hoverCoord.x.toFixed(2)}, ${hoverCoord.y.toFixed(2)})` : "Κούνησε το δείκτη στο γράφημα"}
                </span>
              </div>

              <svg
                viewBox={`0 0 ${W} ${H}`}
                className="w-full h-auto rounded-xl border border-border bg-white dark:bg-[#13182e] cursor-crosshair"
                onMouseMove={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  setHoverCoord({
                    x: fromSvgX(((e.clientX - rect.left) / rect.width) * W),
                    y: fromSvgY(((e.clientY - rect.top) / rect.height) * H),
                  });
                }}
                onMouseLeave={() => setHoverCoord(null)}
              >
                {Array.from({ length: Math.ceil(viewport.xMax) - Math.floor(viewport.xMin) + 1 }, (_, i) => Math.floor(viewport.xMin) + i).map((gx) => (
                  <g key={`gx-${gx}`}>
                    <line x1={toSvgX(gx)} y1={0} x2={toSvgX(gx)} y2={H} stroke="currentColor" className={gx === 0 ? "text-ink/50" : "text-border"} strokeWidth={gx === 0 ? 1.6 : 0.8} />
                    {gx !== 0 && gx % 2 === 0 && <text x={toSvgX(gx) + 3} y={Math.min(H - 6, Math.max(14, toSvgY(0) + 13))} className="fill-ink-muted text-[10px] font-mono">{gx}</text>}
                  </g>
                ))}
                {Array.from({ length: Math.ceil(viewport.yMax) - Math.floor(viewport.yMin) + 1 }, (_, i) => Math.floor(viewport.yMin) + i).map((gy) => (
                  <g key={`gy-${gy}`}>
                    <line x1={0} y1={toSvgY(gy)} x2={W} y2={toSvgY(gy)} stroke="currentColor" className={gy === 0 ? "text-ink/50" : "text-border"} strokeWidth={gy === 0 ? 1.6 : 0.8} />
                    {gy !== 0 && gy % 2 === 0 && <text x={Math.min(W - 22, Math.max(6, toSvgX(0) + 6))} y={toSvgY(gy) - 3} className="fill-ink-muted text-[10px] font-mono">{gy}</text>}
                  </g>
                ))}
                {plottedPaths.map((p) => (
                  <g key={p.id}>
                    {p.path && <path d={p.path} fill="none" stroke={p.color} strokeWidth={2.8} strokeLinecap="round" />}
                    {p.derivPath && <path d={p.derivPath} fill="none" stroke={p.color} strokeWidth={1.8} strokeDasharray="6 4" opacity={0.75} />}
                  </g>
                ))}
              </svg>

              {showTable && (
                <div className="overflow-x-auto border border-border rounded-xl">
                  <table className="w-full text-xs font-mono">
                    <thead className="bg-surface-subtle">
                      <tr>
                        <th className="p-2 text-left">x</th>
                        {functions.map((f, i) => <th key={f.id} className="p-2 text-left" style={{ color: f.color }}>f{i + 1}(x)</th>)}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {tableRows.map((row) => (
                        <tr key={row.x}>
                          <td className="p-2 font-bold">{row.x}</td>
                          {row.vals.map((v, i) => <td key={i} className="p-2">{v}</td>)}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: GEOMETRY */}
        {tab === "geometry" && (
          <div className="grid lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-4 card-aritma p-4 space-y-4 text-xs">
              <h2 className="font-bold uppercase text-ink-muted">Εργαλεία Γεωμετρίας</h2>
              <div className="flex gap-1.5">
                {[
                  { id: "polygon", label: "Πολύγωνο" },
                  { id: "circle", label: "Κύκλος" },
                  { id: "point", label: "Σημεία" },
                ].map((m) => (
                  <button
                    key={m.id}
                    onClick={() => setGeoMode(m.id as any)}
                    className={cn(
                      "px-2.5 py-1.5 rounded-xl border font-bold flex-1",
                      geoMode === m.id ? "bg-accent text-white border-accent" : "border-border"
                    )}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
              {geoMode === "circle" && (
                <div>
                  <label className="block mb-1 font-mono font-bold">Ακτίνα r = {circleRadius}</label>
                  <input type="range" min="0.5" max="5.5" step="0.5" value={circleRadius} onChange={(e) => setCircleRadius(Number(e.target.value))} className="w-full accent-accent" />
                </div>
              )}
              <div className="space-y-2">
                <p className="font-semibold text-ink-secondary">Κάνε κλικ στο επίπεδο για νέο σημείο:</p>
                {geoPoints.map((pt) => (
                  <div key={pt.id} className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-surface-subtle font-mono">
                    <span>{pt.label}({pt.x.toFixed(1)}, {pt.y.toFixed(1)})</span>
                    <button onClick={() => setGeoPoints((p) => p.filter((x) => x.id !== pt.id))} className="text-danger"><X className="w-3.5 h-3.5" /></button>
                  </div>
                ))}
              </div>
              {geoMetrics && (
                <div className="p-3.5 rounded-xl bg-accent-soft border border-accent/25 space-y-1.5 font-mono">
                  <p className="font-sans font-bold text-accent">Υπολογισμοί</p>
                  <p>Απόσταση |AB| = {geoMetrics.distAB.toFixed(2)}</p>
                  <p>Μέσο(AB) = ({geoMetrics.midAB.x.toFixed(1)}, {geoMetrics.midAB.y.toFixed(1)})</p>
                  <p>Κλίση(AB) = {geoMetrics.slopeAB}</p>
                  {geoMetrics.areaABC !== null && <p>Εμβαδόν △ABC = {geoMetrics.areaABC.toFixed(2)}</p>}
                </div>
              )}
            </div>
            <div className="lg:col-span-8 card-aritma p-4">
              <svg
                viewBox={`0 0 ${W} ${H}`}
                className="w-full h-auto rounded-xl border border-border bg-white dark:bg-[#13182e] cursor-crosshair"
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const x = Math.round(fromSvgX(((e.clientX - rect.left) / rect.width) * W) * 2) / 2;
                  const y = Math.round(fromSvgY(((e.clientY - rect.top) / rect.height) * H) * 2) / 2;
                  setGeoPoints((p) => [...p, { id: `${Date.now()}`, label: String.fromCharCode(65 + (p.length % 26)), x, y }]);
                }}
              >
                <line x1={0} y1={toSvgY(0)} x2={W} y2={toSvgY(0)} stroke="currentColor" className="text-ink/40" />
                <line x1={toSvgX(0)} y1={0} x2={toSvgX(0)} y2={H} stroke="currentColor" className="text-ink/40" />
                {geoMode === "polygon" && geoPoints.length >= 2 && (
                  <polygon points={geoPoints.map((p) => `${toSvgX(p.x)},${toSvgY(p.y)}`).join(" ")} fill="rgba(91,70,246,0.16)" stroke="#5B46F6" strokeWidth={2.5} />
                )}
                {geoMode === "circle" && geoPoints[0] && (
                  <circle cx={toSvgX(geoPoints[0].x)} cy={toSvgY(geoPoints[0].y)} r={Math.abs(toSvgX(geoPoints[0].x + circleRadius) - toSvgX(geoPoints[0].x))} fill="rgba(16,185,129,0.16)" stroke="#10B981" strokeWidth={2.5} />
                )}
                {geoPoints.map((pt) => (
                  <g key={pt.id}>
                    <circle cx={toSvgX(pt.x)} cy={toSvgY(pt.y)} r={5.5} fill="#5B46F6" />
                    <text x={toSvgX(pt.x) + 8} y={toSvgY(pt.y) - 8} className="fill-ink text-xs font-mono font-bold">{pt.label}({pt.x},{pt.y})</text>
                  </g>
                ))}
              </svg>
            </div>
          </div>
        )}

        {/* TAB 4: QUIZZES */}
        {tab === "assessments" && (
          <div className="space-y-5">
            <div className="flex items-center justify-between">
              <p className="text-xs text-ink-secondary">
                Αυτόματη βαθμολόγηση για πολλαπλή επιλογή, αριθμούς &amp; εξισώσεις, και διόρθωση καθηγητή για αναπτύξεις.
              </p>
              {isTeacher && (
                <button onClick={() => setShowCreateQuiz(true)} className="btn-primary text-xs">
                  <Plus className="w-4 h-4" /> Νέο Κουίζ / Τεστ
                </button>
              )}
            </div>

            {activeQuiz ? (
              <div className="card-aritma p-6 space-y-6 max-w-3xl mx-auto">
                <div className="flex items-center justify-between pb-4 border-b border-border">
                  <div>
                    <h2 className="text-lg font-bold text-ink">{activeQuiz.title}</h2>
                    <p className="text-xs text-ink-muted">{activeQuiz.description}</p>
                  </div>
                  {quizSecondsLeft !== null && (
                    <span className="font-mono text-sm font-bold px-3 py-1 rounded-xl bg-amber-100 text-amber-700 inline-flex items-center gap-1.5">
                      <Timer className="w-4 h-4" />
                      {Math.floor(quizSecondsLeft / 60)}:{String(quizSecondsLeft % 60).padStart(2, "0")}
                    </span>
                  )}
                </div>

                <div className="space-y-5">
                  {activeQuiz.questions.map((q: any, idx: number) => {
                    const opts: string[] = (() => { try { return JSON.parse(q.optionsJson || "[]"); } catch { return []; } })();
                    return (
                      <div key={q.id} className="p-4 rounded-xl border border-border space-y-3">
                        <div className="flex justify-between text-xs font-bold text-accent">
                          <span>Ερώτηση {idx + 1}</span>
                          <span>{q.points} μον.</span>
                        </div>
                        <MathText text={q.prompt} className="text-sm font-semibold text-ink" />
                        {q.type === "MCQ" && (
                          <div className="space-y-2">
                            {opts.map((opt, oi) => (
                              <label key={oi} className={cn("flex items-center gap-2.5 p-3 rounded-xl border cursor-pointer text-sm", quizAnswers[q.id] === String(oi) ? "border-accent bg-accent-soft/50" : "border-border hover:bg-surface-subtle")}>
                                <input type="radio" name={q.id} checked={quizAnswers[q.id] === String(oi)} onChange={() => setQuizAnswers((p) => ({ ...p, [q.id]: String(oi) }))} />
                                <MathText text={opt} />
                              </label>
                            ))}
                          </div>
                        )}
                        {q.type === "TRUE_FALSE" && (
                          <div className="flex gap-3">
                            {[{ v: "True", l: "Σωστό" }, { v: "False", l: "Λάθος" }].map((item) => (
                              <button key={item.v} type="button" onClick={() => setQuizAnswers((p) => ({ ...p, [q.id]: item.v }))} className={cn("px-5 py-2 rounded-xl border text-xs font-bold", quizAnswers[q.id] === item.v ? "bg-accent text-white border-accent" : "border-border")}>
                                {item.l}
                              </button>
                            ))}
                          </div>
                        )}
                        {(q.type === "NUMERICAL" || q.type === "MATH_EXPR") && (
                          <input value={quizAnswers[q.id] || ""} onChange={(e) => setQuizAnswers((p) => ({ ...p, [q.id]: e.target.value }))} placeholder="Γράψε την απάντησή σου..." className="input-aritma w-full font-mono text-xs" />
                        )}
                        {(q.type === "WRITTEN" || q.type === "MULTI_PART") && (
                          <textarea rows={3} value={quizAnswers[q.id] || ""} onChange={(e) => setQuizAnswers((p) => ({ ...p, [q.id]: e.target.value }))} placeholder="Ανάπτυξε τη λύση σου..." className="input-aritma w-full text-xs" />
                        )}
                      </div>
                    );
                  })}
                </div>
                <div className="flex justify-end gap-2">
                  <button onClick={() => { setActiveQuiz(null); setQuizSecondsLeft(null); }} className="btn-secondary text-xs">Έξοδος</button>
                  <button onClick={handleSubmitQuiz} className="btn-primary text-xs"><CheckCircle2 className="w-4 h-4" /> Υποβολή Κουίζ</button>
                </div>
              </div>
            ) : (
              <div className="grid md:grid-cols-2 gap-4">
                {quizzes.map((q) => {
                  const myAttempt = !isTeacher ? q.attempts?.[0] : null;
                  return (
                    <div key={q.id} className="card-aritma p-5 space-y-4">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-fuchsia-100 text-fuchsia-700 dark:bg-fuchsia-500/20 dark:text-fuchsia-300">
                            {q.topic} · {q.questions.length} ερωτήσεις
                          </span>
                          <h3 className="text-base font-bold text-ink mt-2">{q.title}</h3>
                          <p className="text-xs text-ink-secondary mt-1">{q.description}</p>
                        </div>
                        {isTeacher && (
                          <button onClick={async () => { await fetch(`/api/quizzes?id=${q.id}`, { method: "DELETE" }); loadWorkspaces(); }} className="btn-ghost p-1 text-danger">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                      {!isTeacher ? (
                        myAttempt ? (
                          <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 text-xs">
                            <p className="font-bold text-emerald-700 dark:text-emerald-300">
                              Ολοκληρώθηκε · Βαθμός: {myAttempt.totalScore} / {myAttempt.maxScore}
                            </p>
                          </div>
                        ) : (
                          <button
                            onClick={() => {
                              setActiveQuiz(q);
                              setQuizAnswers({});
                              setQuizSecondsLeft(q.timeLimitMinutes ? q.timeLimitMinutes * 60 : null);
                            }}
                            className="btn-primary text-xs"
                          >
                            Έναρξη Κουίζ
                          </button>
                        )
                      ) : (
                        <p className="text-xs text-ink-muted">Απαντήσεις μαθητών: {q.attempts?.length || 0}</p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* iPad Live Connection QR Modal */}
        {ipadModalOpen && ipadConnectInfo && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="fixed inset-0 bg-black/50" onClick={() => setIpadModalOpen(false)} />
            <div className="relative z-10 w-full max-w-lg card-aritma p-6 shadow-elevated space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-extrabold text-ink flex items-center gap-2">
                  <Tablet className="w-5 h-5 text-[#D5661B]" /> Σύνδεση iPad (Ζωντανός Πίνακας)
                </h3>
                <button onClick={() => setIpadModalOpen(false)} className="btn-ghost p-1">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid sm:grid-cols-2 gap-4 items-center">
                <div
                  className="p-3 rounded-2xl bg-[#FFF1E6] border-2 border-[#FDC9A6] flex items-center justify-center"
                  dangerouslySetInnerHTML={{ __html: ipadConnectInfo.qrSvg }}
                />
                <div className="space-y-2.5 text-xs text-ink-secondary">
                  <p className="font-bold text-ink text-sm">Πώς συνδέεται το iPad ζωντανά:</p>
                  <ol className="list-decimal list-inside space-y-1.5 leading-relaxed">
                    <li>Βεβαιώσου ότι το iPad και ο υπολογιστής είναι στο <strong>ίδιο Wi-Fi</strong>.</li>
                    <li>Σκάναρε τον κωδικό <strong>QR</strong> με την κάμερα του iPad (ή άνοιξε τον σύνδεσμο στο Safari του iPad).</li>
                    <li>Συνδέσου με 1 κλικ ως Καθηγήτρια. Ανοίγει αυτόματα σε <strong>Πλήρη Οθόνη Apple Pencil</strong>!</li>
                    <li>Ό,τι ζωγραφίζεις ή προσθέτεις στο iPad εμφανίζεται <strong>σε πραγματικό χρόνο</strong> εδώ και στους μαθητές σου.</li>
                  </ol>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-surface-subtle border border-border flex items-center justify-between gap-2 text-xs">
                <span className="font-mono truncate text-ink font-semibold">
                  {ipadConnectInfo.ipadUrl}
                </span>
                <button
                  onClick={() => {
                    navigator.clipboard?.writeText(ipadConnectInfo.ipadUrl);
                    toast({ title: "Ο σύνδεσμος iPad αντιγράφηκε!", variant: "success" });
                  }}
                  className="btn-primary py-1.5 px-3 text-xs shrink-0"
                >
                  <Copy className="w-3.5 h-3.5" /> Αντιγραφή
                </button>
              </div>
            </div>
          </div>
        )}

        {showCreateQuiz && isTeacher && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="fixed inset-0 bg-black/45" onClick={() => setShowCreateQuiz(false)} />
            <form onSubmit={handleCreateQuiz} className="relative z-10 w-full max-w-2xl card-aritma p-6 shadow-elevated space-y-4 max-h-[90vh] overflow-y-auto text-xs">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-ink">Δημιουργία Κουίζ</h3>
                <button type="button" onClick={() => setShowCreateQuiz(false)} className="btn-ghost p-1"><X className="w-4 h-4" /></button>
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                <input required value={newQuiz.title} onChange={(e) => setNewQuiz({ ...newQuiz, title: e.target.value })} placeholder="Τίτλος κουίζ" className="input-aritma sm:col-span-2" />
                <input value={newQuiz.topic} onChange={(e) => setNewQuiz({ ...newQuiz, topic: e.target.value })} placeholder="Ενότητα" className="input-aritma" />
                <button
                  onClick={() => setIpadFullscreen((v) => !v)}
                  className="btn-secondary py-1.5 px-2.5 text-xs"
                  title="Πλήρης οθόνη πίνακα"
                >
                  {ipadFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                  {ipadFullscreen ? "Έξοδος" : "Πλήρης Οθόνη"}
                </button>

                <select value={newQuiz.classId} onChange={(e) => setNewQuiz({ ...newQuiz, classId: e.target.value })} className="input-aritma">
                  <option value="">Όλα τα τμήματα</option>
                  {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setShowCreateQuiz(false)} className="btn-secondary">Ακύρωση</button>
                <button type="submit" className="btn-primary">Δημοσίευση</button>
              </div>
            </form>
          </div>
        )}
      </div>
    </AppShell>
  );
}
