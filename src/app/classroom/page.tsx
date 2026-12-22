"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Video,
  VideoOff,
  Mic,
  MicOff,
  MonitorUp,
  PhoneOff,
  Send,
  Users,
  Hand,
  PenTool,
  ShieldCheck,
  Radio,
  ExternalLink,
  Sigma,
  Eraser,
  Undo2,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useApp } from "@/components/AppProvider";
import { MathText } from "@/components/MathText";
import { formatLocalizedTime } from "@/lib/i18n";
import { cn, getInitials } from "@/lib/utils";

/* eslint-disable @typescript-eslint/no-explicit-any */
interface RoomSummary {
  id: string;
  kind: "LESSON" | "DIRECT";
  title: string;
  subtitle: string;
  startTime: string | null;
  meetingUrl: string;
  activeCount: number;
}

interface Participant {
  userId: string;
  name: string;
  role: "TEACHER" | "STUDENT";
  avatarColor: string;
  handRaised?: boolean;
}

interface ChatMsg {
  id: string;
  senderId: string;
  senderName: string;
  senderRole: "TEACHER" | "STUDENT";
  avatarColor: string;
  content: string;
  createdAt: string;
}

interface QuickStroke {
  color: string;
  width: number;
  points: Array<{ x: number; y: number }>;
}

function RemoteVideoTile({
  stream,
  participant,
}: {
  stream: MediaStream | undefined;
  participant: Participant;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);

  return (
    <div className="relative rounded-2xl overflow-hidden bg-[#1D1B16] border-2 border-[#B9DB51]/40 aspect-video flex items-center justify-center shadow-lg">
      {stream && stream.getVideoTracks().length > 0 ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          className="w-full h-full object-cover"
        />
      ) : (
        <div className="flex flex-col items-center gap-2 text-white">
          <div
            className="w-16 h-16 rounded-full flex items-center justify-center text-xl font-extrabold shadow-md ring-4 ring-white/20"
            style={{ backgroundColor: participant.avatarColor || "#729508" }}
          >
            {getInitials(participant.name)}
          </div>
          <p className="text-xs text-white/75">Συνδεδεμένος (μόνο ήχος / χωρίς κάμερα)</p>
        </div>
      )}
      <div className="absolute bottom-3 left-3 px-3 py-1 rounded-full bg-black/65 backdrop-blur-sm text-white text-xs font-bold flex items-center gap-2">
        <span>{participant.name}</span>
        <span className="text-[10px] text-[#EDFFB8]">
          {participant.role === "TEACHER" ? "Καθηγητής" : "Μαθητής"}
        </span>
      </div>
      {participant.handRaised && (
        <div className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-[#FD9647] text-white text-xs font-extrabold flex items-center gap-1 animate-bounce shadow">
          <Hand className="w-3.5 h-3.5" /> Σήκωσε χέρι
        </div>
      )}
    </div>
  );
}

export default function ClassroomPage() {
  const { user, locale, toast, subscribeRealtime } = useApp();

  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [selectedRoomId, setSelectedRoomId] = useState<string>("");
  const [inCall, setInCall] = useState(false);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [remoteStreams, setRemoteStreams] = useState<Record<string, MediaStream>>({});
  const [chat, setChat] = useState<ChatMsg[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [localStreamVersion, setLocalStreamVersion] = useState(0);
  const [sharingScreen, setSharingScreen] = useState(false);
  const [handRaised, setHandRaised] = useState(false);
  const [showBoard, setShowBoard] = useState(false);
  const [mediaNotice, setMediaNotice] = useState("");

  // Quick embedded synced whiteboard inside live class
  const wbCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [wbStrokes, setWbStrokes] = useState<QuickStroke[]>([]);
  const [wbColor, setWbColor] = useState("#D5661B");
  const [wbWorkspaceId, setWbWorkspaceId] = useState<string | null>(null);
  const wbDrawingRef = useRef<QuickStroke | null>(null);

  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const peersRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const iceServersRef = useRef<RTCIceServer[]>([
    { urls: ["stun:stun.l.google.com:19302"] },
  ]);
  const chatBottomRef = useRef<HTMLDivElement | null>(null);
  const selectedRoomRef = useRef<string>("");
  selectedRoomRef.current = selectedRoomId;

  const loadRooms = useCallback(async () => {
    const [rRes, wsRes] = await Promise.all([
      fetch("/api/classroom", { cache: "no-store" }),
      fetch("/api/math-lab", { cache: "no-store" }),
    ]);
    if (rRes.ok) {
      const d = await rRes.json();
      const list: RoomSummary[] = d.rooms || [];
      setRooms(list);
      if (d.iceServers) iceServersRef.current = d.iceServers;

      const urlRoom =
        typeof window !== "undefined"
          ? new URLSearchParams(window.location.search).get("room")
          : null;
      setSelectedRoomId((prev) => prev || urlRoom || list[0]?.id || "");
    }
    if (wsRes.ok) {
      const wList = (await wsRes.json()).workspaces || [];
      const collab = wList.find((w: any) => w.mode === "WHITEBOARD" && w.isCollaborative) || wList.find((w: any) => w.mode === "WHITEBOARD");
      if (collab) {
        setWbWorkspaceId(collab.id);
        try {
          const parsed = JSON.parse(collab.dataJson || "{}");
          if (Array.isArray(parsed.strokes)) setWbStrokes(parsed.strokes);
        } catch {}
      }
    }
  }, []);

  useEffect(() => {
    if (user) loadRooms();
  }, [user, loadRooms]);

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chat.length]);

  const sendSignal = useCallback(
    async (targetUserId: string, signalType: "offer" | "answer" | "ice", data: unknown) => {
      if (!selectedRoomRef.current) return;
      await fetch("/api/classroom", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roomId: selectedRoomRef.current,
          action: "signal",
          targetUserId,
          signalType,
          data,
        }),
      }).catch(() => {});
    },
    []
  );

  const createPeerConnection = useCallback(
    (remoteUserId: string) => {
      const existing = peersRef.current.get(remoteUserId);
      if (existing) return existing;

      const pc = new RTCPeerConnection({ iceServers: iceServersRef.current });

      // Add local tracks if available
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((track) => {
          pc.addTrack(track, localStreamRef.current!);
        });
      }

      pc.onicecandidate = (ev) => {
        if (ev.candidate) {
          sendSignal(remoteUserId, "ice", ev.candidate.toJSON());
        }
      };

      pc.ontrack = (ev) => {
        const [stream] = ev.streams;
        if (stream) {
          setRemoteStreams((prev) => ({ ...prev, [remoteUserId]: stream }));
        }
      };

      pc.onconnectionstatechange = () => {
        if (["disconnected", "failed", "closed"].includes(pc.connectionState)) {
          peersRef.current.delete(remoteUserId);
          setRemoteStreams((prev) => {
            const copy = { ...prev };
            delete copy[remoteUserId];
            return copy;
          });
        }
      };

      peersRef.current.set(remoteUserId, pc);
      return pc;
    },
    [sendSignal]
  );

  const initiateOfferTo = useCallback(
    async (remoteUserId: string) => {
      const pc = createPeerConnection(remoteUserId);
      try {
        const offer = await pc.createOffer({
          offerToReceiveAudio: true,
          offerToReceiveVideo: true,
        });
        await pc.setLocalDescription(offer);
        await sendSignal(remoteUserId, "offer", offer);
      } catch {
        // ignore negotiation race
      }
    },
    [createPeerConnection, sendSignal]
  );

  // Reliably bind local stream to the <video> element whenever call/stream/cam state changes
  useEffect(() => {
    const videoEl = localVideoRef.current;
    if (!videoEl) return;
    const activeStream = sharingScreen ? screenStreamRef.current : localStreamRef.current;
    if (activeStream && (camOn || sharingScreen)) {
      if (videoEl.srcObject !== activeStream) {
        videoEl.srcObject = activeStream;
      }
      videoEl.play().catch(() => {});
    }
  }, [inCall, camOn, sharingScreen, localStreamVersion]);

  const acquireMedia = async (wantVideo: boolean, wantAudio: boolean): Promise<{ hasVideo: boolean; hasAudio: boolean; reason: string }> => {
    if (typeof window !== "undefined" && !window.isSecureContext) {
      return {
        hasVideo: false,
        hasAudio: false,
        reason:
          "Ο browser μπλοκάρει κάμερα/μικρόφωνο σε μη-HTTPS διεύθυνση IP. Άνοιξε τη σελίδα από http://localhost:3000 στον υπολογιστή (ή με HTTPS).",
      };
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      return {
        hasVideo: false,
        hasAudio: false,
        reason: "Ο browser σου δεν επιτρέπει πρόσβαση σε κάμερα/μικρόφωνο σε αυτή τη σελίδα.",
      };
    }

    // Try requested video + audio together first
    if (wantVideo && wantAudio) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" }, audio: true });
        localStreamRef.current = stream;
        setLocalStreamVersion((v) => v + 1);
        return { hasVideo: true, hasAudio: true, reason: "" };
      } catch (err: any) {
        // Fallback: try video-only and audio-only separately so one failing doesn't block the other!
        const combined = new MediaStream();
        let hasVideo = false;
        let hasAudio = false;
        let lastErr = err;

        try {
          const v = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" } });
          v.getVideoTracks().forEach((t) => combined.addTrack(t));
          hasVideo = v.getVideoTracks().length > 0;
        } catch (e) {
          lastErr = e;
        }

        try {
          const a = await navigator.mediaDevices.getUserMedia({ audio: true });
          a.getAudioTracks().forEach((t) => combined.addTrack(t));
          hasAudio = a.getAudioTracks().length > 0;
        } catch (e) {
          if (!hasVideo) lastErr = e;
        }

        if (hasVideo || hasAudio) {
          localStreamRef.current = combined;
          setLocalStreamVersion((v) => v + 1);
          return {
            hasVideo,
            hasAudio,
            reason: !hasVideo
              ? "Η κάμερα δεν μπόρεσε να ανοίξει (ίσως χρησιμοποιείται από άλλη εφαρμογή/παράθυρο ή δεν δόθηκε άδεια). Συνδέθηκες με ήχο."
              : !hasAudio
                ? "Το μικρόφωνο δεν βρέθηκε ή δεν δόθηκε άδεια. Συνδέθηκες με κάμερα."
                : "",
          };
        }

        const name = lastErr?.name || "";
        if (name === "NotAllowedError" || name === "PermissionDeniedError") {
          return {
            hasVideo: false,
            hasAudio: false,
            reason:
              "Απορρίφθηκε η άδεια κάμερας/μικροφώνου! Πάτησε το εικονίδιο της κάμερας/κλειδαριάς στη γραμμή διευθύνσεων του browser → Επίτρεψε Κάμερα & Μικρόφωνο → πάτησε ξανά «Κάμερα».",
          };
        }
        if (name === "NotReadableError" || name === "TrackStartError") {
          return {
            hasVideo: false,
            hasAudio: false,
            reason:
              "Η κάμερα χρησιμοποιείται ήδη από άλλο παράθυρο/εφαρμογή (π.χ. άλλο tab, FaceTime ή Zoom). Κλείσε την εκεί και πάτησε ξανά «Κάμερα».",
          };
        }
        if (name === "NotFoundError") {
          return {
            hasVideo: false,
            hasAudio: false,
            reason: "Δεν εντοπίστηκε κάμερα ή μικρόφωνο στη συσκευή.",
          };
        }
        return {
          hasVideo: false,
          hasAudio: false,
          reason: `Δεν άνοιξε η κάμερα (${name || "σφάλμα browser"}). Πάτησε το κουμπί «Κάμερα» για επανάληψη.`,
        };
      }
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: wantVideo ? { facingMode: "user" } : false,
        audio: wantAudio,
      });
      if (!localStreamRef.current) {
        localStreamRef.current = stream;
      } else {
        stream.getTracks().forEach((t) => localStreamRef.current!.addTrack(t));
      }
      setLocalStreamVersion((v) => v + 1);
      return {
        hasVideo: localStreamRef.current.getVideoTracks().length > 0,
        hasAudio: localStreamRef.current.getAudioTracks().length > 0,
        reason: "",
      };
    } catch (err: any) {
      const name = err?.name || "";
      return {
        hasVideo: false,
        hasAudio: false,
        reason:
          name === "NotAllowedError"
            ? "Δεν δόθηκε άδεια κάμερας στον browser. Επέτρεψε την κάμερα από τις ρυθμίσεις της σελίδας."
            : name === "NotReadableError"
              ? "Η κάμερα χρησιμοποιείται ήδη από άλλο παράθυρο ή εφαρμογή."
              : `Αδυναμία ενεργοποίησης κάμερας (${name || "έλεγξε άδειες browser"}).`,
      };
    }
  };

  const joinRoom = async () => {
    if (!selectedRoomId || !user) return;
    setMediaNotice("");

    const media = await acquireMedia(true, true);
    setCamOn(media.hasVideo);
    setMicOn(media.hasAudio);
    if (media.reason) setMediaNotice(media.reason);

    const res = await fetch("/api/classroom", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ roomId: selectedRoomId, action: "join" }),
    });
    const d = await res.json();
    if (!res.ok) {
      toast({ title: d.error || "Αποτυχία εισόδου στην αίθουσα", variant: "error" });
      return;
    }

    if (d.iceServers) iceServersRef.current = d.iceServers;
    const list: Participant[] = d.participants || [];
    setParticipants(list);
    setChat(d.chat || []);
    setInCall(true);

    // Initiate WebRTC offer to everyone already in the room
    for (const p of list) {
      if (p.userId !== user.id) {
        await initiateOfferTo(p.userId);
      }
    }
  };

  const leaveRoom = useCallback(async () => {
    const rid = selectedRoomRef.current;
    peersRef.current.forEach((pc) => pc.close());
    peersRef.current.clear();
    localStreamRef.current?.getTracks().forEach((t) => t.stop());
    localStreamRef.current = null;
    screenStreamRef.current?.getTracks().forEach((t) => t.stop());
    screenStreamRef.current = null;
    setRemoteStreams({});
    setSharingScreen(false);
    setHandRaised(false);
    setInCall(false);

    if (rid) {
      await fetch("/api/classroom", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roomId: rid, action: "leave" }),
      }).catch(() => {});
    }
    loadRooms();
  }, [loadRooms]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      peersRef.current.forEach((pc) => pc.close());
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  // Heartbeat while in call
  useEffect(() => {
    if (!inCall || !selectedRoomId) return;
    const hb = setInterval(() => {
      fetch("/api/classroom", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roomId: selectedRoomId, action: "heartbeat" }),
      }).catch(() => {});
    }, 15_000);
    return () => clearInterval(hb);
  }, [inCall, selectedRoomId]);

  // Listen to SSE classroom & whiteboard sync events
  useEffect(() => {
    return subscribeRealtime(async (ev) => {
      const p = ev.payload || {};

      if (ev.type === "whiteboard:sync" && p.updatedBy !== user?.id) {
        try {
          const parsed = JSON.parse(String(p.dataJson || "{}"));
          if (Array.isArray(parsed.strokes)) setWbStrokes(parsed.strokes);
        } catch {}
        return;
      }

      if (!inCall || p.roomId !== selectedRoomRef.current) return;

      if (ev.type === "classroom:join" && p.participant) {
        const newcomer = p.participant as Participant;
        setParticipants((prev) =>
          prev.some((x) => x.userId === newcomer.userId) ? prev : [...prev, newcomer]
        );
        toast({ title: `Μπήκε στην τάξη: ${newcomer.name}` });
      }

      if (ev.type === "classroom:leave" && typeof p.userId === "string") {
        const leftId = p.userId;
        peersRef.current.get(leftId)?.close();
        peersRef.current.delete(leftId);
        setParticipants((prev) => prev.filter((x) => x.userId !== leftId));
        setRemoteStreams((prev) => {
          const next = { ...prev };
          delete next[leftId];
          return next;
        });
      }

      if (ev.type === "classroom:hand" && typeof p.userId === "string") {
        setParticipants((prev) =>
          prev.map((x) => (x.userId === p.userId ? { ...x, handRaised: Boolean(p.raised) } : x))
        );
      }

      if (ev.type === "classroom:chat" && p.message) {
        const msg = p.message as ChatMsg;
        setChat((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
      }

      if (ev.type === "classroom:signal" && typeof p.fromUserId === "string") {
        const fromId = p.fromUserId;
        const pc = createPeerConnection(fromId);
        try {
          if (p.signalType === "offer") {
            await pc.setRemoteDescription(new RTCSessionDescription(p.data as RTCSessionDescriptionInit));
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            await sendSignal(fromId, "answer", answer);
          } else if (p.signalType === "answer") {
            await pc.setRemoteDescription(new RTCSessionDescription(p.data as RTCSessionDescriptionInit));
          } else if (p.signalType === "ice" && p.data) {
            await pc.addIceCandidate(new RTCIceCandidate(p.data as RTCIceCandidateInit));
          }
        } catch {
          // ignore transient ICE timing race
        }
      }
    });
  }, [subscribeRealtime, inCall, user?.id, createPeerConnection, sendSignal, toast]);

  const toggleMic = async () => {
    const existingTracks = localStreamRef.current?.getAudioTracks() || [];
    if (existingTracks.length === 0 && !micOn) {
      const res = await acquireMedia(false, true);
      setMicOn(res.hasAudio);
      if (res.reason) setMediaNotice(res.reason);
      if (res.hasAudio && localStreamRef.current) {
        const track = localStreamRef.current.getAudioTracks()[0];
        peersRef.current.forEach((pc) => pc.addTrack(track, localStreamRef.current!));
      }
      return;
    }
    const next = !micOn;
    existingTracks.forEach((t) => (t.enabled = next));
    setMicOn(next);
  };

  const toggleCam = async () => {
    const existingTracks = localStreamRef.current?.getVideoTracks() || [];
    if (existingTracks.length === 0 && !camOn) {
      setMediaNotice("");
      const res = await acquireMedia(true, false);
      setCamOn(res.hasVideo);
      if (res.reason) {
        setMediaNotice(res.reason);
        toast({ title: res.reason, variant: "error" });
      } else if (res.hasVideo && localStreamRef.current) {
        const vTrack = localStreamRef.current.getVideoTracks()[0];
        peersRef.current.forEach((pc) => {
          const sender = pc.getSenders().find((s) => s.track?.kind === "video");
          if (sender) sender.replaceTrack(vTrack);
          else pc.addTrack(vTrack, localStreamRef.current!);
        });
        toast({ title: "Η κάμερα ενεργοποιήθηκε!", variant: "success" });
      }
      return;
    }
    const next = !camOn;
    existingTracks.forEach((t) => (t.enabled = next));
    setCamOn(next);
  };

  const toggleScreenShare = async () => {
    if (sharingScreen) {
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
      const camTrack = localStreamRef.current?.getVideoTracks()[0];
      if (camTrack) {
        peersRef.current.forEach((pc) => {
          const sender = pc.getSenders().find((s) => s.track?.kind === "video");
          sender?.replaceTrack(camTrack);
        });
      }
      if (localVideoRef.current && localStreamRef.current) {
        localVideoRef.current.srcObject = localStreamRef.current;
      }
      setSharingScreen(false);
      return;
    }

    try {
      const screen = await navigator.mediaDevices.getDisplayMedia({ video: true });
      screenStreamRef.current = screen;
      const screenTrack = screen.getVideoTracks()[0];
      peersRef.current.forEach((pc) => {
        const sender = pc.getSenders().find((s) => s.track?.kind === "video");
        if (sender) sender.replaceTrack(screenTrack);
      });
      if (localVideoRef.current) localVideoRef.current.srcObject = screen;
      screenTrack.onended = () => toggleScreenShare();
      setSharingScreen(true);
    } catch {
      toast({ title: "Η κοινοποίηση οθόνης ακυρώθηκε." });
    }
  };

  const toggleHand = async () => {
    const next = !handRaised;
    setHandRaised(next);
    await fetch("/api/classroom", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ roomId: selectedRoomId, action: "hand", raised: next }),
    }).catch(() => {});
  };

  const sendChatMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || !selectedRoomId) return;
    const content = chatInput.trim();
    setChatInput("");
    await fetch("/api/classroom", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ roomId: selectedRoomId, action: "chat", content }),
    });
  };

  // Embedded live synced whiteboard canvas render
  useEffect(() => {
    if (!showBoard) return;
    const canvas = wbCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = "rgba(213,102,27,0.1)";
    ctx.lineWidth = 1;
    for (let x = 0; x < canvas.width; x += 28) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, canvas.height); ctx.stroke();
    }
    for (let y = 0; y < canvas.height; y += 28) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(canvas.width, y); ctx.stroke();
    }
    wbStrokes.forEach((s) => {
      if (!s.points?.length) return;
      ctx.strokeStyle = s.color || "#D5661B";
      ctx.lineWidth = s.width || 3;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(s.points[0].x, s.points[0].y);
      for (let i = 1; i < s.points.length; i++) ctx.lineTo(s.points[i].x, s.points[i].y);
      ctx.stroke();
    });
  }, [wbStrokes, showBoard]);

  const syncInlineBoard = async (next: QuickStroke[]) => {
    if (!wbWorkspaceId) return;
    await fetch("/api/math-lab", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: wbWorkspaceId, data: { strokes: next } }),
    }).catch(() => {});
  };

  const selectedRoom = rooms.find((r) => r.id === selectedRoomId) || null;
  const remoteParticipants = participants.filter((p) => p.userId !== user?.id);

  return (
    <AppShell>
      <div className="space-y-5">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-ink flex items-center gap-2.5">
              <Radio className="w-6 h-6 text-[#729508]" />
              Ζωντανή Τάξη
            </h1>
            <p className="text-xs text-ink-secondary mt-0.5 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#729508]" />
              Ασφαλής κρυπτογραφημένη βιντεοκλήση WebRTC μέσα στο Aritma · Live Chat με LaTeX · Ζωντανός Πίνακας iPad
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              disabled={inCall}
              value={selectedRoomId}
              onChange={(e) => setSelectedRoomId(e.target.value)}
              className="input-aritma text-xs font-bold min-w-[240px]"
            >
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.activeCount > 0 ? "● " : ""}
                  {r.title} ({r.subtitle})
                </option>
              ))}
            </select>

            {selectedRoom?.meetingUrl && (
              <a
                href={selectedRoom.meetingUrl}
                target="_blank"
                rel="noreferrer"
                className="btn-secondary text-xs"
              >
                <ExternalLink className="w-3.5 h-3.5" /> Google Meet (Εφεδρικό)
              </a>
            )}
          </div>
        </div>

        {/* Main Classroom Layout */}
        {!inCall ? (
          /* Pre-join Lobby */
          <div className="grid lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 card-aritma p-6 space-y-5">
              <div className="rounded-2xl bg-gradient-to-br from-[#252B0D] via-[#2F2414] to-[#1A1814] p-8 text-white text-center space-y-4">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#D5661B] to-[#FD9647] flex items-center justify-center mx-auto shadow-lg">
                  <Video className="w-8 h-8 text-white" />
                </div>
                <div>
                  <span className="inline-block px-3 py-1 rounded-full bg-[#B9DB51]/25 text-[#EDFFB8] text-xs font-bold mb-2">
                    {selectedRoom?.kind === "DIRECT" ? "Ιδιαίτερο 1-προς-1" : "Αίθουσα Μαθήματος"}
                  </span>
                  <h2 className="text-xl font-extrabold">{selectedRoom?.title || "Επιλογή Αίθουσας"}</h2>
                  <p className="text-xs text-white/80 mt-1">{selectedRoom?.subtitle}</p>
                </div>

                <div className="pt-2">
                  <button
                    onClick={joinRoom}
                    disabled={!selectedRoomId}
                    className="btn-primary text-sm px-8 py-3 shadow-xl"
                  >
                    <Video className="w-4 h-4" /> Είσοδος στη Ζωντανή Τάξη
                  </button>
                </div>
              </div>

              <div className="grid sm:grid-cols-3 gap-3 text-xs">
                <div className="p-3.5 rounded-xl bg-[#FFF1E6] border border-[#FDC9A6]">
                  <p className="font-extrabold text-[#D5661B]">100% Ιδιωτικό</p>
                  <p className="text-ink-secondary mt-1">Μόνο οι εγγεγραμμένοι μαθητές αυτού του μαθήματος μπορούν να μπουν.</p>
                </div>
                <div className="p-3.5 rounded-xl bg-[#F5FFD7] border border-[#B9DB51]">
                  <p className="font-extrabold text-[#567004]">Πίνακας iPad Live</p>
                  <p className="text-ink-secondary mt-1">Άνοιξε τον πίνακα δίπλα στο βίντεο για να βλέπουν ζωντανά το Apple Pencil.</p>
                </div>
                <div className="p-3.5 rounded-xl bg-[#FFF1E6] border border-[#FDC9A6]">
                  <p className="font-extrabold text-[#D5661B]">Live Chat + LaTeX</p>
                  <p className="text-ink-secondary mt-1">Στείλε μαθηματικούς τύπους και σημειώσεις ζωντανά κατά τη διάρκεια του μαθήματος.</p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 card-aritma p-5 space-y-3">
              <h3 className="text-sm font-extrabold text-ink flex items-center gap-2">
                <Users className="w-4 h-4 text-[#729508]" /> Διαθέσιμες Αίθουσες
              </h3>
              <div className="space-y-2 max-h-[380px] overflow-y-auto">
                {rooms.map((r) => (
                  <button
                    key={r.id}
                    onClick={() => setSelectedRoomId(r.id)}
                    className={cn(
                      "w-full text-left p-3.5 rounded-xl border transition-all flex items-center justify-between gap-3",
                      selectedRoomId === r.id
                        ? "border-[#D5661B] bg-[#FFF1E6] dark:bg-orange-500/15"
                        : "border-border hover:border-[#729508]"
                    )}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-ink truncate">{r.title}</p>
                      <p className="text-[11px] text-ink-muted truncate">{r.subtitle}</p>
                    </div>
                    {r.activeCount > 0 ? (
                      <span className="px-2.5 py-0.5 rounded-full bg-[#EDFFB8] text-[#567004] text-[10px] font-extrabold shrink-0">
                        ● {r.activeCount} μέσα
                      </span>
                    ) : (
                      <span className="text-[10px] font-semibold text-ink-muted shrink-0">Έτοιμο</span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          /* Active Live Call Stage + Embedded Whiteboard + Live Chat */
          <div className="grid lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-8 space-y-4">
              {mediaNotice && (
                <div className="p-3 rounded-xl bg-[#FFF1E6] border border-[#FD9647] text-xs font-semibold text-[#9A430D]">
                  {mediaNotice}
                </div>
              )}

              {/* Video Grid */}
              <div
                className={cn(
                  "grid gap-4",
                  remoteParticipants.length === 0 ? "grid-cols-1" : "sm:grid-cols-2"
                )}
              >
                {/* Local Self Tile */}
                <div className="relative rounded-2xl overflow-hidden bg-[#1D1B16] border-2 border-[#FD9647] aspect-video flex items-center justify-center shadow-lg">
                  <video
                    ref={localVideoRef}
                    autoPlay
                    muted
                    playsInline
                    className={cn("w-full h-full object-cover", !camOn && !sharingScreen && "hidden")}
                  />
                  {!camOn && !sharingScreen && (
                    <div className="flex flex-col items-center gap-2 text-white">
                      <div
                        className="w-16 h-16 rounded-full flex items-center justify-center text-xl font-extrabold ring-4 ring-white/20"
                        style={{ backgroundColor: user?.avatarColor || "#D5661B" }}
                      >
                        {getInitials(user?.name || "?")}
                      </div>
                      <p className="text-xs text-white/75">Η κάμερα είναι κλειστή</p>
                    </div>
                  )}
                  <div className="absolute bottom-3 left-3 px-3 py-1 rounded-full bg-black/65 backdrop-blur-sm text-white text-xs font-bold flex items-center gap-2">
                    <span>{user?.name} (Εσύ)</span>
                    {!micOn && <MicOff className="w-3.5 h-3.5 text-rose-400" />}
                  </div>
                  {handRaised && (
                    <div className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-[#FD9647] text-white text-xs font-extrabold flex items-center gap-1">
                      <Hand className="w-3.5 h-3.5" /> Χέρι σηκωμένο
                    </div>
                  )}
                </div>

                {/* Remote Participant Tiles */}
                {remoteParticipants.map((p) => (
                  <RemoteVideoTile
                    key={p.userId}
                    participant={p}
                    stream={remoteStreams[p.userId]}
                  />
                ))}

                {remoteParticipants.length === 0 && (
                  <div className="rounded-2xl border-2 border-dashed border-border-strong bg-surface/70 p-6 flex flex-col items-center justify-center text-center gap-2">
                    <Users className="w-7 h-7 text-[#D5661B]" />
                    <p className="text-sm font-bold text-ink">Αναμονή για τον άλλο συμμετέχοντα...</p>
                    <p className="text-xs text-ink-muted max-w-xs">
                      Μόλις ο μαθητής ή ο καθηγητής πατήσει «Είσοδος» στην ίδια αίθουσα, θα συνδεθεί αυτόματα εδώ!
                    </p>
                  </div>
                )}
              </div>

              {/* Call Controls Bar */}
              <div className="card-aritma p-3.5 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  onClick={toggleMic}
                  className={cn(
                    "px-4 py-2.5 rounded-xl font-bold text-xs inline-flex items-center gap-2 transition-colors",
                    micOn ? "btn-secondary" : "bg-rose-600 text-white"
                  )}
                >
                  {micOn ? <Mic className="w-4 h-4 text-[#729508]" /> : <MicOff className="w-4 h-4" />}
                  {micOn ? "Μικρόφωνο" : "Σε σίγαση"}
                </button>

                <button
                  onClick={toggleCam}
                  className={cn(
                    "px-4 py-2.5 rounded-xl font-bold text-xs inline-flex items-center gap-2 transition-colors",
                    camOn ? "btn-secondary" : "bg-rose-600 text-white"
                  )}
                >
                  {camOn ? <Video className="w-4 h-4 text-[#D5661B]" /> : <VideoOff className="w-4 h-4" />}
                  {camOn ? "Κάμερα" : "Κλειστή"}
                </button>

                <button
                  onClick={toggleScreenShare}
                  className={cn(
                    "px-4 py-2.5 rounded-xl font-bold text-xs inline-flex items-center gap-2",
                    sharingScreen ? "btn-lime" : "btn-secondary"
                  )}
                >
                  <MonitorUp className="w-4 h-4" />
                  {sharingScreen ? "Διακοπή Οθόνης" : "Κοινοποίηση Οθόνης"}
                </button>

                <button
                  onClick={() => setShowBoard((v) => !v)}
                  className={cn(
                    "px-4 py-2.5 rounded-xl font-bold text-xs inline-flex items-center gap-2",
                    showBoard ? "btn-primary" : "btn-secondary"
                  )}
                >
                  <PenTool className="w-4 h-4" />
                  {showBoard ? "Απόκρυψη Πίνακα" : "Ζωντανός Πίνακας"}
                </button>

                <button
                  onClick={toggleHand}
                  className={cn(
                    "px-4 py-2.5 rounded-xl font-bold text-xs inline-flex items-center gap-2",
                    handRaised ? "bg-[#FD9647] text-white" : "btn-secondary"
                  )}
                >
                  <Hand className="w-4 h-4" /> Χέρι
                </button>

                <button
                  onClick={leaveRoom}
                  className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs inline-flex items-center gap-2 shadow-md"
                >
                  <PhoneOff className="w-4 h-4" /> Τερματισμός
                </button>
              </div>

              {/* Split-Screen Live Synced Whiteboard inside Live Call */}
              {showBoard && (
                <div className="card-aritma p-4 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-extrabold text-ink flex items-center gap-1.5">
                      <PenTool className="w-4 h-4 text-[#D5661B]" /> Ζωντανός Πίνακας Μαθήματος (Συγχρονίζεται με iPad)
                    </span>
                    <div className="flex items-center gap-1.5">
                      {["#D5661B", "#729508", "#1A1814", "#0284C7"].map((c) => (
                        <button
                          key={c}
                          onClick={() => setWbColor(c)}
                          className={cn("w-5 h-5 rounded-full border-2", wbColor === c ? "border-ink scale-125" : "border-white")}
                          style={{ backgroundColor: c }}
                        />
                      ))}
                      <button
                        onClick={() => {
                          const next = wbStrokes.slice(0, -1);
                          setWbStrokes(next);
                          syncInlineBoard(next);
                        }}
                        className="btn-secondary py-1 px-2"
                      >
                        <Undo2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => {
                          setWbStrokes([]);
                          syncInlineBoard([]);
                        }}
                        className="btn-secondary py-1 px-2"
                      >
                        <Eraser className="w-3.5 h-3.5" />
                      </button>
                      <Link href="/math-lab" className="btn-lime py-1 px-2.5 text-[11px]">
                        Πλήρης Πίνακας iPad
                      </Link>
                    </div>
                  </div>

                  <canvas
                    ref={wbCanvasRef}
                    width={900}
                    height={380}
                    onPointerDown={(e) => {
                      e.currentTarget.setPointerCapture(e.pointerId);
                      const rect = e.currentTarget.getBoundingClientRect();
                      const pt = {
                        x: ((e.clientX - rect.left) / rect.width) * e.currentTarget.width,
                        y: ((e.clientY - rect.top) / rect.height) * e.currentTarget.height,
                      };
                      const st: QuickStroke = { color: wbColor, width: 3, points: [pt] };
                      wbDrawingRef.current = st;
                      setWbStrokes((prev) => [...prev, st]);
                    }}
                    onPointerMove={(e) => {
                      if (!wbDrawingRef.current) return;
                      const rect = e.currentTarget.getBoundingClientRect();
                      const pt = {
                        x: ((e.clientX - rect.left) / rect.width) * e.currentTarget.width,
                        y: ((e.clientY - rect.top) / rect.height) * e.currentTarget.height,
                      };
                      wbDrawingRef.current.points.push(pt);
                      setWbStrokes((prev) => [
                        ...prev.slice(0, -1),
                        { ...wbDrawingRef.current!, points: [...wbDrawingRef.current!.points] },
                      ]);
                    }}
                    onPointerUp={() => {
                      if (!wbDrawingRef.current) return;
                      wbDrawingRef.current = null;
                      syncInlineBoard(wbStrokes);
                    }}
                    className="w-full h-[320px] rounded-xl border border-border touch-none cursor-crosshair block"
                  />
                </div>
              )}
            </div>

            {/* Right Interactive Live Chat Column */}
            <div className="lg:col-span-4 card-aritma flex flex-col h-[560px] overflow-hidden">
              <div className="px-4 py-3 border-b border-border bg-surface-subtle flex items-center justify-between">
                <span className="text-sm font-extrabold text-ink">Ζωντανό Chat Τάξης</span>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#EDFFB8] text-[#567004]">
                  {participants.length} online
                </span>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {chat.length === 0 ? (
                  <p className="text-center text-xs text-ink-muted py-10">
                    Γράψε εδώ σημειώσεις, απορίες ή μαθηματικούς τύπους σε `$LaTeX$` κατά τη διάρκεια του μαθήματος!
                  </p>
                ) : (
                  chat.map((m) => {
                    const isMine = m.senderId === user?.id;
                    return (
                      <div key={m.id} className={cn("flex flex-col", isMine ? "items-end" : "items-start")}>
                        <span className="text-[10px] font-bold text-ink-muted mb-0.5">
                          {m.senderName} · {formatLocalizedTime(m.createdAt, locale)}
                        </span>
                        <div
                          className={cn(
                            "max-w-[90%] rounded-2xl px-3.5 py-2 text-xs shadow-sm",
                            isMine
                              ? "bg-gradient-to-br from-[#D5661B] to-[#FD9647] text-white rounded-br-sm"
                              : "bg-surface-subtle text-ink border border-border rounded-bl-sm"
                          )}
                        >
                          <MathText text={m.content} />
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={chatBottomRef} />
              </div>

              <form onSubmit={sendChatMessage} className="p-3 border-t border-border space-y-2">
                <div className="flex gap-1">
                  {[
                    { label: "a/b", code: "$\\frac{a}{b}$" },
                    { label: "∫", code: "$\\int f(x)\\,dx$" },
                    { label: "√", code: "$\\sqrt{x}$" },
                    { label: "π", code: "$\\pi$" },
                    { label: "⇒", code: "$\\implies$" },
                  ].map((s) => (
                    <button
                      key={s.label}
                      type="button"
                      onClick={() => setChatInput((p) => (p ? `${p} ${s.code}` : s.code))}
                      className="px-2 py-0.5 rounded-lg bg-[#F5FFD7] text-[#567004] text-[11px] font-mono font-bold hover:bg-[#EDFFB8]"
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder="Μήνυμα ή τύπος $...$"
                    className="input-aritma flex-1 text-xs"
                  />
                  <button type="submit" className="btn-primary text-xs px-3">
                    <Send className="w-3.5 h-3.5" />
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
