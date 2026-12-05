import {
  Crown,
  Lock,
  MessageSquare,
  Mic,
  MicOff,
  PhoneOff,
  Send,
  UserCheck,
  UserMinus,
  Users,
  Video,
  VideoOff,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { io, type Socket } from 'socket.io-client';
import { useSession } from '../app/hooks';
import { Alert, Button, cx } from './kit';

type PeerRole = 'therapist' | 'client' | 'host' | 'member';
interface PeerInfo {
  id: string;
  role: PeerRole;
  name: string;
  camera: boolean;
  mic: boolean;
}
interface ChatLine {
  id: string;
  name: string;
  text: string;
  at: number;
  own: boolean;
}
type Phase = 'setup' | 'connecting' | 'waiting' | 'in-call' | 'ended' | 'removed' | 'error';

/** Plays a stream in a <video> or <audio> element. */
function Media({ stream, kind, muted, className }: { stream: MediaStream | null; kind: 'video' | 'audio'; muted?: boolean; className?: string }) {
  const ref = useRef<HTMLVideoElement & HTMLAudioElement>(null);
  useEffect(() => {
    if (ref.current && ref.current.srcObject !== stream) ref.current.srcObject = stream;
  }, [stream]);
  return kind === 'video' ? (
    <video ref={ref} autoPlay playsInline muted={muted} className={className} />
  ) : (
    <audio ref={ref} autoPlay />
  );
}

function Tile({ name, camera, mic, stream, self, host }: { name: string; camera: boolean; mic: boolean; stream: MediaStream | null; self?: boolean; host?: boolean }) {
  const showVideo = camera && !!stream?.getVideoTracks().some((t) => t.readyState === 'live');
  return (
    <div className="relative flex aspect-video items-center justify-center overflow-hidden rounded-xl bg-[#241d3d]">
      {showVideo ? (
        <Media stream={stream} kind="video" muted className={cx('h-full w-full object-cover', self && '-scale-x-100')} />
      ) : (
        <span className="flex h-20 w-20 items-center justify-center rounded-full bg-lavender-300 text-3xl font-semibold text-brand-950">
          {name.slice(0, 1).toUpperCase()}
        </span>
      )}
      <span className="absolute bottom-3 left-3 flex items-center gap-1.5 rounded-full bg-black/45 px-3 py-1 text-sm text-white">
        {host && <Crown className="h-3.5 w-3.5 text-accent-300" aria-hidden />}
        {name}
        {!mic && <MicOff className="h-3.5 w-3.5 text-sos-100" aria-label="muted" />}
      </span>
    </div>
  );
}

/**
 * A secure call: 1-to-1 therapy (booking) or a live group session.
 * Audio and video go directly between browsers, encrypted (WebRTC). Nothing is recorded.
 * Voice or video is chosen before joining; the camera can be switched on and off at any time.
 */
export function CallRoom({
  kind,
  id,
  title,
  iceServers,
  isHost,
  onLeave,
}: {
  kind: 'booking' | 'group';
  id: string;
  title: string;
  iceServers: RTCIceServer[];
  isHost?: boolean;
  onLeave: () => void;
}) {
  const { t } = useTranslation();
  const { token } = useSession();
  const [phase, setPhase] = useState<Phase>('setup');
  const [message, setMessage] = useState<string | null>(null);
  const [wantVideo, setWantVideo] = useState(false);
  const [nickname, setNickname] = useState('');
  const [camera, setCamera] = useState(false);
  const [mic, setMic] = useState(true);
  const [self, setSelf] = useState<PeerInfo | null>(null);
  const [peers, setPeers] = useState<PeerInfo[]>([]);
  const [streams, setStreams] = useState<Record<string, MediaStream>>({});
  const [waitingList, setWaitingList] = useState<PeerInfo[]>([]);
  const [chat, setChat] = useState<ChatLine[]>([]);
  const [chatText, setChatText] = useState('');
  const [panel, setPanel] = useState<'chat' | 'people' | null>(null);

  const socket = useRef<Socket | null>(null);
  const audioStream = useRef<MediaStream | null>(null);
  const videoTrack = useRef<MediaStreamTrack | null>(null);
  const [localView, setLocalView] = useState<MediaStream | null>(null);
  const pcs = useRef(new Map<string, { pc: RTCPeerConnection; video: RTCRtpSender | null; pending: RTCIceCandidateInit[] }>());

  const isGroup = kind === 'group';

  // Clean up everything when leaving the page.
  useEffect(() => () => hangUp(), []); // eslint-disable-line react-hooks/exhaustive-deps

  function hangUp() {
    pcs.current.forEach(({ pc }) => pc.close());
    pcs.current.clear();
    socket.current?.disconnect();
    socket.current = null;
    audioStream.current?.getTracks().forEach((tr) => tr.stop());
    videoTrack.current?.stop();
    audioStream.current = null;
    videoTrack.current = null;
  }

  /**
   * The caller adds its microphone and an empty video slot right away. The person
   * being called attaches its own after reading the offer (see attachLocal), so both
   * sides share one video slot and the camera can be switched on later without re-connecting.
   */
  function peerConnection(peerId: string, caller: boolean) {
    const existing = pcs.current.get(peerId);
    if (existing) return existing;
    const pc = new RTCPeerConnection({ iceServers });
    let video: RTCRtpSender | null = null;
    if (caller) {
      const audio = audioStream.current!;
      audio.getAudioTracks().forEach((tr) => pc.addTrack(tr, audio));
      video = pc.addTransceiver('video', { direction: 'sendrecv' }).sender;
      if (videoTrack.current) void video.replaceTrack(videoTrack.current);
    }
    const remote = new MediaStream();
    pc.ontrack = (e) => {
      remote.addTrack(e.track);
      setStreams((s) => ({ ...s, [peerId]: new MediaStream(remote.getTracks()) }));
    };
    pc.onicecandidate = (e) => e.candidate && socket.current?.emit('signal', { to: peerId, type: 'ice', payload: e.candidate });
    const entry = { pc, video, pending: [] as RTCIceCandidateInit[] };
    pcs.current.set(peerId, entry);
    return entry;
  }

  /** Called side: after reading the offer, reuse its slots for our microphone and camera. */
  async function attachLocal(entry: { pc: RTCPeerConnection; video: RTCRtpSender | null }) {
    if (entry.video) return;
    const audio = audioStream.current!;
    audio.getAudioTracks().forEach((tr) => entry.pc.addTrack(tr, audio));
    const vt = entry.pc.getTransceivers().find((tr) => tr.receiver.track.kind === 'video');
    if (vt) {
      vt.direction = 'sendrecv';
      entry.video = vt.sender;
      if (videoTrack.current) await vt.sender.replaceTrack(videoTrack.current);
    }
  }

  function dropPeer(peerId: string) {
    pcs.current.get(peerId)?.pc.close();
    pcs.current.delete(peerId);
    setPeers((p) => p.filter((x) => x.id !== peerId));
    setStreams((s) => {
      const copy = { ...s };
      delete copy[peerId];
      return copy;
    });
  }

  async function join() {
    setMessage(null);
    setPhase('connecting');
    try {
      audioStream.current = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (wantVideo) {
        const v = await navigator.mediaDevices.getUserMedia({ video: true });
        videoTrack.current = v.getVideoTracks()[0];
        setLocalView(new MediaStream([videoTrack.current]));
      }
    } catch {
      setMessage(t('session.permission'));
      setPhase('setup');
      hangUp();
      return;
    }
    setCamera(wantVideo);
    setMic(true);

    const s = io('/session', {
      path: '/socket.io',
      transports: ['websocket'],
      auth: {
        token: token ?? undefined,
        ...(isGroup ? { groupSessionId: id, name: nickname.trim() } : { bookingId: id }),
        camera: wantVideo,
        mic: true,
      },
    });
    socket.current = s;

    s.on('session-error', (m: string) => {
      setMessage(m);
      setPhase('error');
      hangUp();
    });
    s.on('waiting', () => setPhase('waiting'));
    s.on('removed', () => {
      setPhase('removed');
      hangUp();
    });
    s.on('ended', () => {
      setPhase('ended');
      hangUp();
    });
    s.on('joined', async (data: { self: PeerInfo; peers: PeerInfo[] }) => {
      setSelf(data.self);
      setPeers(data.peers);
      setPhase('in-call');
      // The newcomer calls everyone already in the room.
      for (const p of data.peers) {
        const { pc } = peerConnection(p.id, true);
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        s.emit('signal', { to: p.id, type: 'offer', payload: offer });
      }
    });
    s.on('peer-joined', (p: PeerInfo) => setPeers((list) => [...list.filter((x) => x.id !== p.id), p]));
    s.on('peer-left', ({ id: peerId }: { id: string }) => dropPeer(peerId));
    s.on('peer-media', (m: { id: string; camera: boolean; mic: boolean }) =>
      setPeers((list) => list.map((p) => (p.id === m.id ? { ...p, camera: m.camera, mic: m.mic } : p))),
    );
    s.on('signal', async (msg: { from: string; type: string; payload: RTCSessionDescriptionInit & RTCIceCandidateInit }) => {
      const entry = peerConnection(msg.from, false);
      const { pc } = entry;
      try {
        if (msg.type === 'offer') {
          await pc.setRemoteDescription(msg.payload);
          await attachLocal(entry);
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          s.emit('signal', { to: msg.from, type: 'answer', payload: answer });
        } else if (msg.type === 'answer') {
          await pc.setRemoteDescription(msg.payload);
        } else if (msg.type === 'ice') {
          if (pc.remoteDescription) await pc.addIceCandidate(msg.payload);
          else entry.pending.push(msg.payload);
        }
        if (pc.remoteDescription && entry.pending.length) {
          for (const c of entry.pending.splice(0)) await pc.addIceCandidate(c);
        }
      } catch {
        /* out-of-order candidates are harmless */
      }
    });
    s.on('waiting-list', (list: PeerInfo[]) => setWaitingList(list));
    s.on('chat', (m: { id: string; name: string; text: string; at: number }) =>
      setChat((c) => [...c.slice(-199), { ...m, own: m.id === s.id }]),
    );
    s.on('force-mute', () => setMicOn(false));
  }

  function setMicOn(on: boolean) {
    audioStream.current?.getAudioTracks().forEach((tr) => (tr.enabled = on));
    setMic(on);
    socket.current?.emit('media', { mic: on });
  }

  async function setCameraOn(on: boolean) {
    if (on) {
      try {
        const v = await navigator.mediaDevices.getUserMedia({ video: true });
        videoTrack.current = v.getVideoTracks()[0];
      } catch {
        setMessage(t('session.permission'));
        return;
      }
    } else {
      videoTrack.current?.stop();
      videoTrack.current = null;
    }
    pcs.current.forEach(({ video }) => void video?.replaceTrack(videoTrack.current));
    setLocalView(videoTrack.current ? new MediaStream([videoTrack.current]) : null);
    setCamera(on);
    socket.current?.emit('media', { camera: on });
  }

  function leave() {
    hangUp();
    onLeave();
  }

  // ------------------------------------------------------------ screens

  if (phase === 'setup' || phase === 'connecting') {
    return (
      <div className="container-page flex max-w-lg flex-col py-12">
        <div className="card">
          <p className="mb-1 flex items-center gap-2 text-sm font-semibold text-brand-600"><Lock className="h-4 w-4" /> {t('session.e2e')}</p>
          <h1 className="text-2xl">{title}</h1>
          <p className="mt-4 mb-2 font-semibold text-brand-950">{t('call.howJoin')}</p>
          <div className="grid grid-cols-2 gap-3">
            {[
              { v: false, icon: Mic, label: t('call.voice'), hint: t('call.voiceHint') },
              { v: true, icon: Video, label: t('call.video'), hint: t('call.videoHint') },
            ].map((o) => (
              <button
                key={o.label}
                type="button"
                onClick={() => setWantVideo(o.v)}
                aria-pressed={wantVideo === o.v}
                className={cx(
                  'flex flex-col items-center gap-1 rounded-xl border-2 p-4 text-center transition',
                  wantVideo === o.v ? 'border-brand-400 bg-brand-50' : 'border-brand-100 hover:border-brand-200',
                )}
              >
                <o.icon className="h-6 w-6 text-brand-600" aria-hidden />
                <span className="font-semibold text-brand-950">{o.label}</span>
                <span className="text-xs text-brand-600">{o.hint}</span>
              </button>
            ))}
          </div>
          {isGroup && !isHost && (
            <label className="mt-5 block">
              <span className="label">{t('call.nickname')}</span>
              <input className="input" value={nickname} onChange={(e) => setNickname(e.target.value)} maxLength={30} placeholder={t('call.nicknamePlaceholder')} />
              <span className="hint">{t('call.nicknameHint')}</span>
            </label>
          )}
          {isGroup && (
            <Alert className="mt-5" title={t('call.rulesTitle')}>
              <ul className="mt-1 list-disc space-y-0.5 pl-4">
                <li>{t('call.rule1')}</li>
                <li>{t('call.rule2')}</li>
                <li>{t('call.rule3')}</li>
              </ul>
            </Alert>
          )}
          {message && <Alert tone="error" className="mt-4">{message}</Alert>}
          <Button className="mt-6 w-full" size="lg" loading={phase === 'connecting'} onClick={() => void join()}>
            {isGroup && !isHost ? t('call.joinAgree') : t('call.join')}
          </Button>
          <p className="mt-3 text-center text-xs text-brand-600">{t('call.notRecorded')}</p>
        </div>
      </div>
    );
  }

  if (phase === 'waiting') {
    return (
      <div className="container-page flex max-w-lg flex-col items-center py-20 text-center">
        <span className="mb-5 flex h-20 w-20 animate-pulse items-center justify-center rounded-full border border-border bg-muted text-foreground">
          <Users className="h-9 w-9" aria-hidden />
        </span>
        <h1 className="text-2xl">{t('call.waitingTitle')}</h1>
        <p className="mt-2 text-brand-700">{t('call.waitingText')}</p>
        <Button variant="secondary" className="mt-6" onClick={leave}>{t('session.leave')}</Button>
      </div>
    );
  }

  if (phase === 'ended' || phase === 'removed' || phase === 'error') {
    const text = phase === 'ended' ? t('call.endedByHost') : phase === 'removed' ? t('call.removed') : message ?? t('common.error');
    return (
      <div className="container-page max-w-lg py-20 text-center">
        <Alert tone={phase === 'error' ? 'warning' : 'info'}>{text}</Alert>
        <Button className="mt-6" variant="secondary" onClick={leave}>{t('common.back')}</Button>
      </div>
    );
  }

  // in-call
  const everyone = [...peers];
  const cols = everyone.length + 1 <= 1 ? 'grid-cols-1' : everyone.length + 1 <= 4 ? 'sm:grid-cols-2' : 'sm:grid-cols-2 lg:grid-cols-3';
  return (
    <div className="flex min-h-[calc(100vh-8rem)] flex-col bg-[#141022] text-white">
      <div className="container-page flex flex-wrap items-center gap-3 py-3 text-sm">
        <span className="flex items-center gap-2 text-white/70"><Lock className="h-4 w-4 text-accent-300" /> {t('session.e2e')}</span>
        <span className="font-semibold">{title}</span>
        <span className="ml-auto rounded-full bg-white/10 px-3 py-1">
          {everyone.length ? t('call.inCall', { n: everyone.length + 1 }) : t('session.waiting')}
        </span>
      </div>

      <div className="container-page flex min-h-0 flex-1 gap-4 pb-4">
        <div className={cx('grid flex-1 content-start gap-3', cols)}>
          <Tile name={`${self?.name ?? ''} (${t('track.you')})`} camera={camera} mic={mic} stream={localView} self host={self?.role === 'host'} />
          {everyone.map((p) => (
            <Tile key={p.id} name={p.name} camera={p.camera} mic={p.mic} stream={streams[p.id] ?? null} host={p.role === 'host'} />
          ))}
          {/* Audio of every other person, separate from the video tiles so it keeps playing when cameras are off. */}
          {everyone.map((p) => (
            <Media key={`a-${p.id}`} stream={streams[p.id] ?? null} kind="audio" />
          ))}
        </div>

        {panel && (
          <aside className="flex w-full max-w-sm flex-col overflow-hidden rounded-xl bg-white text-brand-950">
            <div className="flex items-center justify-between border-b border-brand-100 px-4 py-3">
              <p className="font-semibold">{panel === 'chat' ? t('call.chat') : t('call.people')}</p>
              <button onClick={() => setPanel(null)} className="rounded-full p-1 hover:bg-sand" aria-label={t('common.close')}><X className="h-4 w-4" /></button>
            </div>
            {panel === 'chat' ? (
              <>
                <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-3 text-sm">
                  <p className="rounded-xl bg-lavender-50 p-2 text-center text-xs text-brand-700">{t('call.chatNotSaved')}</p>
                  {chat.map((c, i) => (
                    <div key={i} className={cx('flex', c.own ? 'justify-end' : 'justify-start')}>
                      <div className={cx('max-w-[85%] rounded-xl px-3 py-2', c.own ? 'bg-brand-600 text-white' : 'bg-sand')}>
                        {!c.own && <p className="text-[11px] font-semibold opacity-75">{c.name}</p>}
                        <p className="whitespace-pre-wrap">{c.text}</p>
                      </div>
                    </div>
                  ))}
                </div>
                <form
                  className="flex gap-2 border-t border-brand-100 p-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!chatText.trim()) return;
                    socket.current?.emit('chat', { text: chatText });
                    setChatText('');
                  }}
                >
                  <input className="input !rounded-full !py-2" value={chatText} onChange={(e) => setChatText(e.target.value)} maxLength={1000} aria-label={t('call.chat')} />
                  <button className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-600 text-white" aria-label={t('track.send')}><Send className="h-4 w-4" /></button>
                </form>
              </>
            ) : (
              <div className="min-h-0 flex-1 overflow-y-auto p-3 text-sm">
                {isHost && (
                  <>
                    <div className="mb-2 flex items-center justify-between">
                      <p className="font-semibold">{t('call.waitingRoom')} ({waitingList.length})</p>
                      {waitingList.length > 1 && <Button size="sm" variant="secondary" onClick={() => socket.current?.emit('admit', { id: '*' })}>{t('call.admitAll')}</Button>}
                    </div>
                    {!waitingList.length && <p className="mb-3 text-brand-600">{t('call.nobodyWaiting')}</p>}
                    {waitingList.map((w) => (
                      <div key={w.id} className="mb-2 flex items-center gap-2 rounded-xl bg-sand p-2">
                        <span className="flex-1 truncate">{w.name}</span>
                        <Button size="sm" icon={<UserCheck className="h-4 w-4" />} onClick={() => socket.current?.emit('admit', { id: w.id })}>{t('call.admit')}</Button>
                        <button onClick={() => socket.current?.emit('remove', { id: w.id })} className="rounded-full p-1.5 text-sos-600 hover:bg-white" aria-label={t('call.remove')}><X className="h-4 w-4" /></button>
                      </div>
                    ))}
                    <hr className="my-3 border-brand-100" />
                  </>
                )}
                <p className="mb-2 font-semibold">{t('call.inThisCall')}</p>
                <div className="mb-2 flex items-center gap-2 rounded-xl p-2">
                  <span className="flex-1 truncate">{self?.name} ({t('track.you')})</span>
                </div>
                {everyone.map((p) => (
                  <div key={p.id} className="mb-1 flex items-center gap-2 rounded-xl p-2 hover:bg-sand">
                    {p.role === 'host' && <Crown className="h-4 w-4 text-accent-500" aria-hidden />}
                    <span className="flex-1 truncate">{p.name}</span>
                    {!p.mic && <MicOff className="h-4 w-4 text-brand-500" aria-label="muted" />}
                    {isHost && p.role !== 'host' && (
                      <>
                        <button onClick={() => socket.current?.emit('mute', { id: p.id })} disabled={!p.mic} className="rounded-full p-1.5 hover:bg-white disabled:opacity-40" aria-label={t('session.mute')} title={t('session.mute')}><MicOff className="h-4 w-4" /></button>
                        <button
                          onClick={() => {
                            if (confirm(t('call.removeConfirm', { name: p.name }))) socket.current?.emit('remove', { id: p.id });
                          }}
                          className="rounded-full p-1.5 text-sos-600 hover:bg-white"
                          aria-label={t('call.remove')}
                          title={t('call.remove')}
                        >
                          <UserMinus className="h-4 w-4" />
                        </button>
                      </>
                    )}
                  </div>
                ))}
              </div>
            )}
          </aside>
        )}
      </div>

      {message && <Alert tone="warning" className="container-page mb-2">{message}</Alert>}
      <div className="flex flex-wrap items-center justify-center gap-3 border-t border-white/10 py-5">
        <button onClick={() => setMicOn(!mic)} className={cx('flex h-14 w-14 items-center justify-center rounded-full transition', mic ? 'bg-white/15 hover:bg-white/25' : 'bg-white text-brand-950')} aria-label={mic ? t('session.mute') : t('session.unmute')} title={mic ? t('session.mute') : t('session.unmute')}>
          {mic ? <Mic className="h-6 w-6" /> : <MicOff className="h-6 w-6" />}
        </button>
        <button onClick={() => void setCameraOn(!camera)} className={cx('flex h-14 w-14 items-center justify-center rounded-full transition', camera ? 'bg-white/15 hover:bg-white/25' : 'bg-white text-brand-950')} aria-label={camera ? t('session.cameraOff') : t('session.cameraOn')} title={camera ? t('session.cameraOff') : t('session.cameraOn')}>
          {camera ? <Video className="h-6 w-6" /> : <VideoOff className="h-6 w-6" />}
        </button>
        {isGroup && (
          <>
            <button onClick={() => setPanel(panel === 'chat' ? null : 'chat')} className={cx('relative flex h-14 w-14 items-center justify-center rounded-full transition', panel === 'chat' ? 'bg-white text-brand-950' : 'bg-white/15 hover:bg-white/25')} aria-label={t('call.chat')} title={t('call.chat')}>
              <MessageSquare className="h-6 w-6" />
            </button>
            <button onClick={() => setPanel(panel === 'people' ? null : 'people')} className={cx('relative flex h-14 w-14 items-center justify-center rounded-full transition', panel === 'people' ? 'bg-white text-brand-950' : 'bg-white/15 hover:bg-white/25')} aria-label={t('call.people')} title={t('call.people')}>
              <Users className="h-6 w-6" />
              {isHost && !!waitingList.length && (
                <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-accent-300 px-1 text-xs font-semibold text-brand-950">{waitingList.length}</span>
              )}
            </button>
          </>
        )}
        <button onClick={leave} className="flex h-14 items-center gap-2 rounded-full bg-sos-500 px-6 text-lg font-semibold text-white transition hover:bg-sos-600">
          <PhoneOff className="h-6 w-6" /> {t('session.leave')}
        </button>
        {isHost && (
          <Button
            variant="secondary"
            onClick={() => {
              if (confirm(t('call.endConfirm'))) socket.current?.emit('end');
            }}
          >
            {t('call.endForAll')}
          </Button>
        )}
      </div>
      {isHost && !!waitingList.length && panel !== 'people' && (
        <button onClick={() => setPanel('people')} className="fixed top-24 left-1/2 z-40 -translate-x-1/2 rounded-full bg-accent-300 px-5 py-2 text-sm font-semibold text-brand-950 shadow-lg">
          {t('call.someoneWaiting', { n: waitingList.length })}
        </button>
      )}
    </div>
  );
}
