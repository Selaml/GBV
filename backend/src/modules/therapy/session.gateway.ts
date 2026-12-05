import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
} from '@nestjs/websockets';
import type { Socket } from 'socket.io';
import { TWO_FACTOR_ROLES } from '../../common/enums';
import type { JwtPayload } from '../auth/auth.service';
import { UsersService } from '../users/users.service';
import { BookingsService } from './bookings.service';
import { GroupsService } from './groups.service';

type PeerRole = 'therapist' | 'client' | 'host' | 'member';

interface Peer {
  id: string;
  userId: string;
  role: PeerRole;
  name: string;
  camera: boolean;
  mic: boolean;
}

interface Room {
  kind: 'booking' | 'group';
  /** Most people allowed in the call at once. */
  max: number;
  admitted: Map<string, Peer>;
  /** Group calls: people waiting for the host to let them in. */
  waiting: Map<string, Peer>;
  /** Group calls: accounts the host removed; they cannot come back to this session. */
  removed: Set<string>;
  groupSessionId?: string;
}

const publicPeer = ({ id, role, name, camera, mic }: Peer) => ({ id, role, name, camera, mic });
const clean = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f]/g, '').trim().slice(0, max) : '');

/**
 * Signaling for secure calls. Audio and video go directly between the browsers,
 * encrypted end to end by WebRTC (DTLS-SRTP); the server only helps them find
 * each other. Nothing is recorded, and in-call chat is relayed, never stored.
 *
 * 1-to-1 sessions: the client and therapist of a booking.
 * Group sessions: the group's therapist hosts; approved members wait until let in.
 * Calls connect every participant to every other one, which suits small groups.
 */
@WebSocketGateway({
  namespace: '/session',
  cors: { origin: (process.env.CORS_ORIGINS ?? 'http://localhost:5173').split(',').map((s) => s.trim()) },
})
export class SessionGateway implements OnGatewayConnection, OnGatewayDisconnect {
  private readonly logger = new Logger(SessionGateway.name);
  private readonly rooms = new Map<string, Room>();

  constructor(
    private readonly bookings: BookingsService,
    private readonly groups: GroupsService,
    private readonly jwt: JwtService,
    private readonly users: UsersService,
    private readonly config: ConfigService,
  ) {}

  private async userIdFromToken(token: unknown): Promise<string | undefined> {
    if (typeof token !== 'string' || !token) return undefined;
    try {
      const payload = this.jwt.verify<JwtPayload>(token);
      if (payload.purpose && payload.purpose !== 'session') return undefined;
      const user = await this.users.findById(payload.sub);
      if (!user?.isActive) return undefined;
      const needs2fa = this.config.get<boolean>('requireStaff2fa') && user.roles.some((r) => TWO_FACTOR_ROLES.includes(r));
      if (needs2fa && !payload.tfa) return undefined;
      return user.id;
    } catch {
      return undefined;
    }
  }

  private refuse(client: Socket, message: string) {
    client.emit('session-error', message);
    client.disconnect(true);
  }

  async handleConnection(client: Socket) {
    const { token, bookingId, groupSessionId, name, camera, mic } = client.handshake.auth ?? {};
    const userId = await this.userIdFromToken(token);
    if (!userId) return this.refuse(client, 'Please sign in to join.');
    const media = { camera: camera === true, mic: mic !== false };

    if (typeof bookingId === 'string') {
      const access = await this.bookings.authorizeSocket(bookingId, { userId });
      if (!access) return this.refuse(client, 'You cannot join this session right now.');
      const key = `booking:${access.booking.id}`;
      const room = this.room(key, { kind: 'booking', max: 2 });
      if ([...room.admitted.values()].some((p) => p.userId === userId)) return this.refuse(client, 'You are already in this session in another window.');
      if (room.admitted.size >= room.max) return this.refuse(client, 'This session already has two people in it.');
      const peer: Peer = {
        id: client.id,
        userId,
        role: access.role,
        name: access.role === 'therapist' ? access.booking.therapist.displayName : access.booking.nickname,
        ...media,
      };
      client.data.room = key;
      return this.admit(client, key, peer);
    }

    if (typeof groupSessionId === 'string') {
      const access = await this.groups.authorizeSocket(groupSessionId, userId);
      if (!access) return this.refuse(client, 'You cannot join this group session right now.');
      const key = `group:${access.session.id}`;
      const room = this.room(key, { kind: 'group', max: access.session.group.capacity + 1, groupSessionId: access.session.id });
      if (room.removed.has(userId)) return this.refuse(client, 'The host removed you from this session.');
      const already = [...room.admitted.values(), ...room.waiting.values()].some((p) => p.userId === userId);
      if (already) return this.refuse(client, 'You are already in this session in another window.');
      const host = access.role === 'host';
      const peer: Peer = {
        id: client.id,
        userId,
        role: access.role,
        name: host ? access.session.group.therapist.displayName : clean(name, 30) || 'Member',
        ...media,
      };
      client.data.room = key;
      if (host) {
        this.admit(client, key, peer);
        client.emit('waiting-list', [...room.waiting.values()].map(publicPeer));
        return;
      }
      if (room.admitted.size >= room.max) return this.refuse(client, 'This session is full.');
      room.waiting.set(client.id, peer);
      client.emit('waiting');
      this.sendWaitingList(client, room);
      return;
    }

    this.refuse(client, 'Unknown session.');
  }

  handleDisconnect(client: Socket) {
    const key = client.data?.room as string | undefined;
    const room = key ? this.rooms.get(key) : undefined;
    if (!key || !room) return;
    if (room.waiting.delete(client.id)) this.sendWaitingList(client, room);
    if (room.admitted.delete(client.id)) client.to(key).emit('peer-left', { id: client.id });
    if (!room.admitted.size && !room.waiting.size) this.rooms.delete(key);
  }

  // ------------------------------------------------------------ everyone

  @SubscribeMessage('signal')
  relay(@ConnectedSocket() client: Socket, @MessageBody() msg: { to?: string; type?: string; payload?: unknown }) {
    const room = this.admittedRoom(client);
    if (!room || !msg || typeof msg.to !== 'string' || !room.admitted.has(msg.to)) return;
    if (!['offer', 'answer', 'ice'].includes(msg.type ?? '')) return;
    if (JSON.stringify(msg.payload ?? null).length > 100_000) {
      this.logger.warn('Dropped an oversized signaling message');
      return;
    }
    client.nsp.to(msg.to).emit('signal', { from: client.id, type: msg.type, payload: msg.payload });
  }

  /** Camera / microphone on or off, so others can show a name tile instead of a frozen picture. */
  @SubscribeMessage('media')
  media(@ConnectedSocket() client: Socket, @MessageBody() msg: { camera?: boolean; mic?: boolean }) {
    const room = this.admittedRoom(client);
    const peer = room?.admitted.get(client.id);
    if (!room || !peer || !msg) return;
    if (typeof msg.camera === 'boolean') peer.camera = msg.camera;
    if (typeof msg.mic === 'boolean') peer.mic = msg.mic;
    client.to(client.data.room).emit('peer-media', { id: client.id, camera: peer.camera, mic: peer.mic });
  }

  /** In-call chat: passed on to the others in the call, never stored. */
  @SubscribeMessage('chat')
  chat(@ConnectedSocket() client: Socket, @MessageBody() msg: { text?: string }) {
    const room = this.admittedRoom(client);
    const peer = room?.admitted.get(client.id);
    const text = clean(msg?.text, 1000);
    if (!room || !peer || !text) return;
    client.nsp.to(client.data.room).emit('chat', { id: client.id, name: peer.name, text, at: Date.now() });
  }

  // ------------------------------------------------------------ host only (group calls)

  @SubscribeMessage('admit')
  admitOne(@ConnectedSocket() client: Socket, @MessageBody() msg: { id?: string }) {
    const room = this.hostRoom(client);
    if (!room) return;
    const ids = msg?.id === '*' ? [...room.waiting.keys()] : typeof msg?.id === 'string' ? [msg.id] : [];
    for (const id of ids) {
      const peer = room.waiting.get(id);
      const target = client.nsp.sockets.get(id);
      if (!peer || !target) continue;
      if (room.admitted.size >= room.max) {
        target.emit('session-error', 'This session is full.');
        target.disconnect(true);
        continue;
      }
      room.waiting.delete(id);
      this.admit(target, client.data.room, peer);
    }
    this.sendWaitingList(client, room);
  }

  @SubscribeMessage('mute')
  muteOne(@ConnectedSocket() client: Socket, @MessageBody() msg: { id?: string }) {
    const room = this.hostRoom(client);
    if (!room || typeof msg?.id !== 'string' || !room.admitted.has(msg.id)) return;
    client.nsp.to(msg.id).emit('force-mute');
  }

  @SubscribeMessage('remove')
  removeOne(@ConnectedSocket() client: Socket, @MessageBody() msg: { id?: string }) {
    const room = this.hostRoom(client);
    if (!room || typeof msg?.id !== 'string' || msg.id === client.id) return;
    const peer = room.admitted.get(msg.id) ?? room.waiting.get(msg.id);
    const target = client.nsp.sockets.get(msg.id);
    if (!peer || !target) return;
    room.removed.add(peer.userId);
    target.emit('removed');
    target.disconnect(true);
  }

  @SubscribeMessage('end')
  async endForAll(@ConnectedSocket() client: Socket) {
    const room = this.hostRoom(client);
    if (!room) return;
    const key = client.data.room as string;
    if (room.groupSessionId) await this.groups.endSession(room.groupSessionId);
    for (const id of [...room.admitted.keys(), ...room.waiting.keys()]) {
      const s = client.nsp.sockets.get(id);
      s?.emit('ended');
      s?.disconnect(true);
    }
    this.rooms.delete(key);
  }

  // ------------------------------------------------------------ helpers

  private room(key: string, init: Pick<Room, 'kind' | 'max' | 'groupSessionId'>): Room {
    let room = this.rooms.get(key);
    if (!room) {
      room = { ...init, admitted: new Map(), waiting: new Map(), removed: new Set() };
      this.rooms.set(key, room);
    }
    return room;
  }

  /** Puts a person in the call. The newcomer then calls everyone already there. */
  private admit(client: Socket, key: string, peer: Peer) {
    const room = this.rooms.get(key)!;
    const others = [...room.admitted.values()].map(publicPeer);
    room.admitted.set(client.id, peer);
    void client.join(key);
    client.emit('joined', { kind: room.kind, self: publicPeer(peer), peers: others });
    client.to(key).emit('peer-joined', publicPeer(peer));
  }

  private admittedRoom(client: Socket) {
    const room = this.rooms.get(client.data?.room);
    return room?.admitted.has(client.id) ? room : undefined;
  }

  private hostRoom(client: Socket) {
    const room = this.admittedRoom(client);
    return room?.kind === 'group' && room.admitted.get(client.id)?.role === 'host' ? room : undefined;
  }

  private sendWaitingList(client: Socket, room: Room) {
    const list = [...room.waiting.values()].map(publicPeer);
    for (const p of room.admitted.values()) {
      if (p.role === 'host') client.nsp.to(p.id).emit('waiting-list', list);
    }
  }
}
