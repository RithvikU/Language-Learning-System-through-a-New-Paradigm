import { t } from "@/app/i18n.ts";
import { interactive, type PartnerRole } from "@mh/core";
import Peer, { type DataConnection, type MediaConnection } from "peerjs";
import { useCallback, useEffect, useRef, useState } from "react";

export type SessionStatus = "idle" | "searching" | "waiting" | "connected" | "error";
export type SessionMode = "lobby" | "room" | "solo";

export type WireMessage =
  | { type: "welcome"; roundIndex: number; turnIndex: number }
  | { type: "busy" }
  | {
      type: "pick";
      roundIndex: number;
      turnIndex: number;
      choice: string;
      correct: boolean;
      attempt: number;
    }
  | { type: "advance"; roundIndex: number; turnIndex: number }
  | { type: "restart" };

export type MicStatus = "idle" | "prompting" | "active" | "denied" | "unsupported";

export interface PartnerSessionOptions {
  moduleId: string;
  onMessage: (msg: WireMessage) => void;
  onPartnerJoined?: () => void;
  onPartnerLeft?: () => void;
}

const JOIN_TIMEOUT_MS = 3800;

export function usePartnerSession({
  moduleId,
  onMessage,
  onPartnerJoined,
  onPartnerLeft,
}: PartnerSessionOptions) {
  const [status, setStatus] = useState<SessionStatus>("idle");
  const [mode, setMode] = useState<SessionMode>("lobby");
  const [role, setRole] = useState<PartnerRole>("A");
  const [slotLabel, setSlotLabel] = useState<string>("");
  const [errorText, setErrorText] = useState<string | null>(null);
  const [micStatus, setMicStatus] = useState<MicStatus>("idle");
  const [muted, setMuted] = useState(false);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);

  const peerRef = useRef<Peer | null>(null);
  const connRef = useRef<DataConnection | null>(null);
  const callRef = useRef<MediaConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const cancelledRef = useRef(false);

  const onMessageRef = useRef(onMessage);
  const onJoinedRef = useRef(onPartnerJoined);
  const onLeftRef = useRef(onPartnerLeft);

  useEffect(() => {
    onMessageRef.current = onMessage;
    onJoinedRef.current = onPartnerJoined;
    onLeftRef.current = onPartnerLeft;
  }, [onMessage, onPartnerJoined, onPartnerLeft]);

  const cleanup = useCallback(() => {
    cancelledRef.current = true;
    try {
      callRef.current?.close();
    } catch {
      // Ignore already-closed media connections.
    }
    callRef.current = null;
    try {
      connRef.current?.close();
    } catch {
      // Ignore already-closed data connections.
    }
    connRef.current = null;
    try {
      peerRef.current?.destroy();
    } catch {
      // Ignore already-destroyed PeerJS instances.
    }
    peerRef.current = null;
    if (localStreamRef.current) {
      for (const track of localStreamRef.current.getTracks()) {
        track.stop();
      }
      localStreamRef.current = null;
    }
    setRemoteStream(null);
    setMuted(false);
    setMicStatus("idle");
  }, []);

  useEffect(() => cleanup, [cleanup]);

  const attachMediaCall = useCallback((call: MediaConnection) => {
    callRef.current?.close();
    callRef.current = call;
    call.on("stream", (stream) => {
      setRemoteStream(stream);
    });
    call.on("close", () => {
      setRemoteStream(null);
    });
  }, []);

  const dialPartnerIfReady = useCallback(() => {
    const peer = peerRef.current;
    const conn = connRef.current;
    const stream = localStreamRef.current;
    if (!peer || peer.destroyed || !conn || !conn.open || !stream) return;
    const outbound = peer.call(conn.peer, stream);
    if (outbound) attachMediaCall(outbound);
  }, [attachMediaCall]);

  /**
   * Requests microphone access in the background without blocking P2P pairing.
   * As soon as the user clicks "Allow" on the browser's mic prompt (before or
   * after pairing completes), live WebRTC audio is attached automatically.
   */
  const requestMicInBackground = useCallback(async () => {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setMicStatus("unsupported");
      return;
    }
    setMicStatus("prompting");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: false,
      });
      if (cancelledRef.current) {
        for (const track of stream.getTracks()) track.stop();
        return;
      }
      localStreamRef.current = stream;
      setMicStatus("active");
      setMuted(false);
      dialPartnerIfReady();
    } catch {
      if (!cancelledRef.current) {
        setMicStatus("denied");
      }
    }
  }, [dialPartnerIfReady]);

  const send = useCallback((msg: WireMessage) => {
    if (connRef.current?.open) {
      void connRef.current.send(msg);
    }
  }, []);

  /**
   * Attempts one deterministic slot/room ID:
   * - If nobody owns `targetHostId`, claims it as Student A (`"hosted"`).
   * - If someone already owns `targetHostId`, connects as Student B (`"joined"`).
   * - If that host is already paired with another learner, returns `"busy"` so
   *   auto-lobby discovery can move to the next slot seamlessly.
   */
  const tryConnectTarget = useCallback(
    (targetHostId: string, label: string): Promise<"hosted" | "joined" | "busy" | "failed"> =>
      new Promise((resolve) => {
        let settled = false;
        const finish = (outcome: "hosted" | "joined" | "busy" | "failed") => {
          if (settled) return;
          settled = true;
          resolve(outcome);
        };

        const hostCandidate = new Peer(targetHostId);
        peerRef.current = hostCandidate;

        hostCandidate.on("open", () => {
          if (cancelledRef.current) {
            hostCandidate.destroy();
            finish("failed");
            return;
          }
          setRole("A");
          setSlotLabel(label);
          setStatus("waiting");

          hostCandidate.on("call", (incomingCall) => {
            incomingCall.answer(localStreamRef.current ?? undefined);
            attachMediaCall(incomingCall);
          });

          hostCandidate.on("connection", (incoming) => {
            if (connRef.current && connRef.current.open) {
              incoming.on("open", () => {
                void incoming.send({ type: "busy" } satisfies WireMessage);
                setTimeout(() => incoming.close(), 250);
              });
              return;
            }

            connRef.current = incoming;
            incoming.on("open", () => {
              setStatus("connected");
              void incoming.send({
                type: "welcome",
                roundIndex: 0,
                turnIndex: 0,
              } satisfies WireMessage);
              onJoinedRef.current?.();
              if (localStreamRef.current) {
                setTimeout(() => {
                  if (!callRef.current) dialPartnerIfReady();
                }, 600);
              }
            });

            incoming.on("data", (raw) => {
              if (raw && typeof raw === "object" && "type" in raw) {
                onMessageRef.current(raw as WireMessage);
              }
            });

            incoming.on("close", () => {
              connRef.current = null;
              setRemoteStream(null);
              if (!cancelledRef.current) {
                setStatus("waiting");
                onLeftRef.current?.();
              }
            });
          });

          finish("hosted");
        });

        hostCandidate.on("error", (err: { type?: string; message?: string }) => {
          if (err.type !== "unavailable-id") {
            if (!settled) {
              hostCandidate.destroy();
              finish("failed");
            }
            return;
          }

          hostCandidate.destroy();
          if (cancelledRef.current) {
            finish("failed");
            return;
          }

          const joiner = new Peer();
          peerRef.current = joiner;

          const timer = setTimeout(() => {
            if (!settled) {
              joiner.destroy();
              finish("busy");
            }
          }, JOIN_TIMEOUT_MS);

          joiner.on("call", (incomingCall) => {
            incomingCall.answer(localStreamRef.current ?? undefined);
            attachMediaCall(incomingCall);
          });

          joiner.on("open", () => {
            if (cancelledRef.current) {
              clearTimeout(timer);
              joiner.destroy();
              finish("failed");
              return;
            }
            const conn = joiner.connect(targetHostId, { reliable: true });
            connRef.current = conn;

            conn.on("data", (raw) => {
              if (!raw || typeof raw !== "object" || !("type" in raw)) return;
              const msg = raw as WireMessage;
              if (msg.type === "busy") {
                clearTimeout(timer);
                connRef.current = null;
                joiner.destroy();
                finish("busy");
                return;
              }
              if (msg.type === "welcome") {
                clearTimeout(timer);
                setRole("B");
                setSlotLabel(label);
                setStatus("connected");
                dialPartnerIfReady();
                onJoinedRef.current?.();
                onMessageRef.current(msg);
                finish("joined");
                return;
              }
              onMessageRef.current(msg);
            });

            conn.on("close", () => {
              if (settled && !cancelledRef.current) {
                connRef.current = null;
                setRemoteStream(null);
                setStatus("idle");
                onLeftRef.current?.();
              }
            });
          });

          joiner.on("error", () => {
            clearTimeout(timer);
            if (!settled) {
              joiner.destroy();
              finish("busy");
            }
          });
        });
      }),
    [attachMediaCall, dialPartnerIfReady],
  );

  const startLobby = useCallback(async () => {
    cleanup();
    cancelledRef.current = false;
    setErrorText(null);
    setMode("lobby");
    setStatus("searching");

    void requestMicInBackground();

    for (let slot = 1; slot <= interactive.LOBBY_SLOT_COUNT; slot++) {
      if (cancelledRef.current) return;
      const targetId = interactive.hostPeerId(moduleId, slot);
      const outcome = await tryConnectTarget(targetId, t("Lobby {n}", { n: slot }));
      if (outcome === "hosted" || outcome === "joined") return;
      if (outcome === "failed") break;
    }

    if (!cancelledRef.current) {
      setStatus("error");
      setErrorText(t("Could not reach the voice pairing service right now. Please try again."));
    }
  }, [cleanup, moduleId, requestMicInBackground, tryConnectTarget]);

  const startRoom = useCallback(
    async (rawCode: string) => {
      const clean = interactive.normalizeRoomCode(rawCode);
      if (!clean) return;
      cleanup();
      cancelledRef.current = false;
      setErrorText(null);
      setMode("room");
      setStatus("searching");

      void requestMicInBackground();

      const targetId = interactive.hostPeerId(moduleId, clean);
      const outcome = await tryConnectTarget(
        targetId,
        t("Room {code}", { code: clean.toUpperCase() }),
      );
      if (outcome === "busy") {
        setStatus("error");
        setErrorText(
          t("Room “{code}” already has two learners. Pick another code.", {
            code: clean.toUpperCase(),
          }),
        );
      } else if (outcome === "failed") {
        setStatus("error");
        setErrorText(t("Could not connect to the pairing service. Please try again."));
      }
    },
    [cleanup, moduleId, requestMicInBackground, tryConnectTarget],
  );

  const leave = useCallback(() => {
    cleanup();
    setStatus("idle");
    setErrorText(null);
  }, [cleanup]);

  const toggleMute = useCallback(() => {
    const stream = localStreamRef.current;
    if (!stream) return;
    setMuted((prev) => {
      const next = !prev;
      for (const track of stream.getAudioTracks()) {
        track.enabled = !next;
      }
      return next;
    });
  }, []);

  return {
    status,
    mode,
    role,
    slotLabel,
    errorText,
    micStatus,
    muted,
    remoteStream,
    startLobby,
    startRoom,
    enableMic: requestMicInBackground,
    leave,
    send,
    toggleMute,
  };
}
