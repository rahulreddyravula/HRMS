import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, PhoneOff, Video, VideoOff } from 'lucide-react';
import Button from '../../components/common/Button';
import Modal from '../../components/common/Modal';

export const HuddleModal = ({
  isOpen,
  onClose,
  roomId,
  roomTitle,
  wsRef,
  userName,
}) => {
  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const localStreamRef = useRef(null);
  const peersRef = useRef(new Map());

  const [micEnabled, setMicEnabled] = useState(true);
  const [camEnabled, setCamEnabled] = useState(true);
  const [mediaStatus, setMediaStatus] = useState('Connecting media...');
  const [participants, setParticipants] = useState([]);

  useEffect(() => {
    if (!isOpen || !roomId) return undefined;
    let active = true;

    const createPeer = (targetUserId, initiator) => {
      if (peersRef.current.has(targetUserId)) {
        return peersRef.current.get(targetUserId);
      }
      const pc = new RTCPeerConnection({
        iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
      });
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((track) => {
          pc.addTrack(track, localStreamRef.current);
        });
      }
      pc.onicecandidate = (evt) => {
        if (evt.candidate && wsRef.current?.readyState === WebSocket.OPEN) {
          wsRef.current.send(
            JSON.stringify({
              type: 'webrtc_ice',
              roomId,
              targetUserId,
              userName,
              candidate: evt.candidate,
            })
          );
        }
      };
      pc.ontrack = (evt) => {
        if (remoteVideoRef.current && evt.streams?.[0]) {
          remoteVideoRef.current.srcObject = evt.streams[0];
        }
      };

      peersRef.current.set(targetUserId, pc);

      if (initiator) {
        pc.createOffer()
          .then((offer) => pc.setLocalDescription(offer).then(() => offer))
          .then((offer) => {
            if (wsRef.current?.readyState === WebSocket.OPEN) {
              wsRef.current.send(
                JSON.stringify({
                  type: 'webrtc_offer',
                  roomId,
                  targetUserId,
                  userName,
                  sdp: offer,
                })
              );
            }
          })
          .catch(() => {});
      }
      return pc;
    };

    const handleWsMessage = async (evt) => {
      try {
        const msg = JSON.parse(evt.data);
        if (msg.roomId !== roomId) return;

        if (msg.type === 'huddle_join') {
          setParticipants((prev) =>
            prev.some((p) => p.userId === msg.userId)
              ? prev
              : [...prev, { userId: msg.userId, userName: msg.userName }]
          );
          createPeer(msg.userId, true);
        } else if (msg.type === 'huddle_leave') {
          setParticipants((prev) => prev.filter((p) => p.userId !== msg.userId));
          const pc = peersRef.current.get(msg.userId);
          if (pc) {
            pc.close();
            peersRef.current.delete(msg.userId);
          }
        } else if (msg.type === 'webrtc_offer' && msg.sdp) {
          const pc = createPeer(msg.fromUserId, false);
          await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          if (wsRef.current?.readyState === WebSocket.OPEN) {
            wsRef.current.send(
              JSON.stringify({
                type: 'webrtc_answer',
                roomId,
                targetUserId: msg.fromUserId,
                userName,
                sdp: answer,
              })
            );
          }
        } else if (msg.type === 'webrtc_answer' && msg.sdp) {
          const pc = peersRef.current.get(msg.fromUserId);
          if (pc) {
            await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
          }
        } else if (msg.type === 'webrtc_ice' && msg.candidate) {
          const pc = peersRef.current.get(msg.fromUserId);
          if (pc) {
            await pc.addIceCandidate(new RTCIceCandidate(msg.candidate));
          }
        }
      } catch {
        // ignore signaling parse error
      }
    };

    const startMedia = async () => {
      try {
        if (navigator.mediaDevices?.getUserMedia) {
          const stream = await navigator.mediaDevices.getUserMedia({
            audio: true,
            video: true,
          });
          if (!active) {
            stream.getTracks().forEach((t) => t.stop());
            return;
          }
          localStreamRef.current = stream;
          if (localVideoRef.current) {
            localVideoRef.current.srcObject = stream;
          }
          setMediaStatus('Camera & microphone active (WebRTC ready)');
        } else {
          setMediaStatus('Browser media device unavailable — signaling active');
        }
      } catch {
        setMediaStatus('Camera/mic permission declined — signaling active');
      }

      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'huddle_join', roomId, userName }));
      }
    };

    const ws = wsRef.current;
    ws?.addEventListener('message', handleWsMessage);
    void startMedia();

    return () => {
      active = false;
      ws?.removeEventListener('message', handleWsMessage);
      if (ws?.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'huddle_leave', roomId, userName }));
      }
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((t) => t.stop());
        localStreamRef.current = null;
      }
      for (const pc of peersRef.current.values()) pc.close();
      peersRef.current.clear();
    };
  }, [isOpen, roomId, userName, wsRef]);

  const toggleMic = () => {
    const next = !micEnabled;
    setMicEnabled(next);
    localStreamRef.current?.getAudioTracks().forEach((t) => {
      t.enabled = next;
    });
  };

  const toggleCam = () => {
    const next = !camEnabled;
    setCamEnabled(next);
    localStreamRef.current?.getVideoTracks().forEach((t) => {
      t.enabled = next;
    });
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Live Huddle — ${roomTitle || roomId}`}
      description={mediaStatus}
      size="lg"
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="overflow-hidden rounded-xl border border-border bg-slate-900">
            <video
              ref={localVideoRef}
              autoPlay
              muted
              playsInline
              className="h-48 w-full object-cover"
            />
            <p className="bg-slate-950 px-3 py-1.5 text-xs text-white">You ({userName})</p>
          </div>
          <div className="overflow-hidden rounded-xl border border-border bg-slate-900">
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              className="h-48 w-full object-cover"
            />
            <p className="bg-slate-950 px-3 py-1.5 text-xs text-white">
              {participants.length > 0
                ? `${participants.map((p) => p.userName).join(', ')} connected`
                : 'Waiting for teammates to join...'}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-center gap-3">
          <Button size="sm" variant={micEnabled ? 'secondary' : 'danger'} onClick={toggleMic}>
            {micEnabled ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
            {micEnabled ? 'Mute' : 'Unmute'}
          </Button>
          <Button size="sm" variant={camEnabled ? 'secondary' : 'danger'} onClick={toggleCam}>
            {camEnabled ? <Video className="h-4 w-4" /> : <VideoOff className="h-4 w-4" />}
            {camEnabled ? 'Camera On' : 'Camera Off'}
          </Button>
          <Button size="sm" variant="danger" onClick={onClose}>
            <PhoneOff className="h-4 w-4" />
            Leave Huddle
          </Button>
        </div>
      </div>
    </Modal>
  );
};

export default HuddleModal;
