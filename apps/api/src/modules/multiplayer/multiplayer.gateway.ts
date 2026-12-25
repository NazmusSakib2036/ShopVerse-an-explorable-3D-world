import {
  ConnectedSocket,
  MessageBody,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';

interface PresenceEntry {
  socketId: string;
  name: string;
  color: string;
  x: number;
  z: number;
}

@WebSocketGateway({
  namespace: '/room',
  cors: { origin: true, credentials: true },
})
export class MultiplayerGateway implements OnGatewayDisconnect {
  @WebSocketServer()
  server!: Server;

  private readonly rooms = new Map<string, Map<string, PresenceEntry>>();

  handleDisconnect(client: Socket) {
    for (const [code, members] of this.rooms.entries()) {
      if (members.delete(client.id)) {
        this.server.to(code).emit('room:presence', [...members.values()]);
        if (members.size === 0) this.rooms.delete(code);
      }
    }
  }

  @SubscribeMessage('room:join')
  handleJoin(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { code: string; name: string; color?: string },
  ) {
    const code = (payload.code || '').toUpperCase();
    if (!code) return;
    void client.join(code);

    if (!this.rooms.has(code)) this.rooms.set(code, new Map());
    this.rooms.get(code)!.set(client.id, {
      socketId: client.id,
      name: (payload.name || 'Guest').slice(0, 40),
      color: payload.color || '#6366f1',
      x: 0,
      z: 0,
    });
    this.server.to(code).emit('room:presence', [...this.rooms.get(code)!.values()]);
  }

  @SubscribeMessage('room:move')
  handleMove(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { code: string; x: number; z: number },
  ) {
    const code = (payload.code || '').toUpperCase();
    const entry = this.rooms.get(code)?.get(client.id);
    if (!entry) return;
    entry.x = Math.max(-40, Math.min(40, Number(payload.x) || 0));
    entry.z = Math.max(-40, Math.min(40, Number(payload.z) || 0));
    this.server.to(code).emit('room:presence', [...this.rooms.get(code)!.values()]);
  }

  @SubscribeMessage('room:chat')
  handleChat(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { code: string; name: string; text: string },
  ) {
    const code = (payload.code || '').toUpperCase();
    const text = (payload.text || '').trim().slice(0, 300);
    if (!code || !text) return;
    this.server.to(code).emit('room:chatMessage', {
      id: `${Date.now()}-${client.id.slice(0, 4)}`,
      name: (payload.name || 'Guest').slice(0, 40),
      text,
      sentAt: new Date().toISOString(),
    });
  }
}
