import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import env from '../config/environment.js';
import redisManager from './redisClient.js';

const WS_MAGIC_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const REDIS_WS_CHANNEL = 'peoplehub:ws';

class RealtimeHub {
  constructor() {
    this.clients = new Set();
    this.instanceId = crypto.randomUUID();
    this.redisBound = false;
  }

  async initRedisAdapter() {
    if (this.redisBound || !redisManager.isReady()) return false;
    const subscribed = await redisManager.subscribe(REDIS_WS_CHANNEL, (envelope) => {
      if (!envelope || envelope.originInstanceId === this.instanceId) return;
      if (Array.isArray(envelope.targetUserIds) && envelope.targetUserIds.length > 0) {
        this._deliverToLocalUsers(envelope.targetUserIds, envelope.payload);
      } else {
        this._deliverLocalBroadcast(envelope.payload, {
          excludeUserId: envelope.excludeUserId || null,
        });
      }
    });
    this.redisBound = subscribed;
    return subscribed;
  }

  attachToServer(httpServer) {
    httpServer.on('upgrade', (req, socket) => {
      try {
        const url = new URL(req.url || '/', 'http://localhost');
        if (url.pathname !== '/ws') {
          socket.destroy();
          return;
        }

        const key = req.headers['sec-websocket-key'];
        if (!key) {
          socket.destroy();
          return;
        }

        const token = this.extractToken(req, url);
        if (!token) {
          socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
          socket.destroy();
          return;
        }

        let decoded;
        try {
          decoded = jwt.verify(token, env.jwtSecret, {
            algorithms: ['HS256'],
            issuer: env.jwtIssuer,
            audience: env.jwtAudience,
          });
        } catch {
          socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
          socket.destroy();
          return;
        }

        const acceptKey = crypto
          .createHash('sha1')
          .update(key + WS_MAGIC_GUID)
          .digest('base64');

        socket.write(
          [
            'HTTP/1.1 101 Switching Protocols',
            'Upgrade: websocket',
            'Connection: Upgrade',
            `Sec-WebSocket-Accept: ${acceptKey}`,
            '\r\n',
          ].join('\r\n')
        );

        const client = {
          socket,
          userId: String(decoded.sub),
          role: decoded.role,
          buffer: Buffer.alloc(0),
        };
        this.clients.add(client);
        this.broadcastPresence();

        socket.on('data', (chunk) => this.handleData(client, chunk));
        socket.on('close', () => {
          this.clients.delete(client);
          this.broadcastPresence();
        });
        socket.on('error', () => {
          this.clients.delete(client);
        });
      } catch {
        socket.destroy();
      }
    });
  }

  extractToken(req, url) {
    const queryToken = url.searchParams.get('token');
    if (queryToken) return queryToken;

    const cookieHeader = req.headers.cookie || '';
    for (const part of cookieHeader.split(';')) {
      const [k, ...rest] = part.trim().split('=');
      if (k === env.cookieName) {
        return decodeURIComponent(rest.join('='));
      }
    }
    return null;
  }

  handleData(client, chunk) {
    client.buffer = Buffer.concat([client.buffer, chunk]);
    while (client.buffer.length >= 2) {
      const firstByte = client.buffer[0];
      const secondByte = client.buffer[1];
      const opcode = firstByte & 0x0f;
      const isMasked = (secondByte & 0x80) !== 0;
      let payloadLen = secondByte & 0x7f;
      let offset = 2;

      if (payloadLen === 126) {
        if (client.buffer.length < 4) return;
        payloadLen = client.buffer.readUInt16BE(2);
        offset = 4;
      } else if (payloadLen === 127) {
        if (client.buffer.length < 10) return;
        payloadLen = Number(client.buffer.readBigUInt64BE(2));
        offset = 10;
      }

      const maskLen = isMasked ? 4 : 0;
      if (client.buffer.length < offset + maskLen + payloadLen) return;

      const maskKey = isMasked ? client.buffer.subarray(offset, offset + 4) : null;
      offset += maskLen;
      const payload = Buffer.from(client.buffer.subarray(offset, offset + payloadLen));
      client.buffer = client.buffer.subarray(offset + payloadLen);

      if (isMasked && maskKey) {
        for (let i = 0; i < payload.length; i += 1) {
          payload[i] ^= maskKey[i % 4];
        }
      }

      if (opcode === 0x8) {
        client.socket.end();
        this.clients.delete(client);
        return;
      }
      if (opcode === 0x9) {
        this.sendRawFrame(client.socket, 0x0a, payload);
        continue;
      }
      if (opcode === 0x1) {
        try {
          const event = JSON.parse(payload.toString('utf8'));
          if (event?.type === 'typing') {
            this.broadcast(
              {
                type: 'typing',
                channelId: event.channelId || null,
                recipientUserId: event.recipientUserId || null,
                userId: client.userId,
                userName: event.userName || 'Teammate',
              },
              { excludeUserId: client.userId }
            );
          } else if (
            ['huddle_join', 'huddle_leave'].includes(event?.type) &&
            event?.roomId
          ) {
            this.broadcast(
              {
                type: event.type,
                roomId: String(event.roomId),
                userId: client.userId,
                userName: event.userName || 'Teammate',
              },
              { excludeUserId: client.userId }
            );
          } else if (
            ['webrtc_offer', 'webrtc_answer', 'webrtc_ice'].includes(event?.type) &&
            event?.targetUserId
          ) {
            this.sendToUsers([String(event.targetUserId)], {
              type: event.type,
              roomId: event.roomId || null,
              fromUserId: client.userId,
              userName: event.userName || 'Teammate',
              sdp: event.sdp || null,
              candidate: event.candidate || null,
            });
          }
        } catch {
          // ignore malformed client frames
        }
      }
    }
  }

  sendRawFrame(socket, opcode, payloadBuf) {
    if (socket.destroyed) return;
    const len = payloadBuf.length;
    let header;
    if (len < 126) {
      header = Buffer.from([0x80 | opcode, len]);
    } else if (len < 65536) {
      header = Buffer.alloc(4);
      header[0] = 0x80 | opcode;
      header[1] = 126;
      header.writeUInt16BE(len, 2);
    } else {
      header = Buffer.alloc(10);
      header[0] = 0x80 | opcode;
      header[1] = 127;
      header.writeBigUInt64BE(BigInt(len), 2);
    }
    socket.write(Buffer.concat([header, payloadBuf]));
  }

  sendJson(client, payload) {
    try {
      const buf = Buffer.from(JSON.stringify(payload), 'utf8');
      this.sendRawFrame(client.socket, 0x1, buf);
    } catch {
      // ignore socket errors
    }
  }

  _deliverLocalBroadcast(payload, { excludeUserId = null } = {}) {
    for (const client of this.clients) {
      if (excludeUserId && client.userId === String(excludeUserId)) continue;
      this.sendJson(client, payload);
    }
  }

  _deliverToLocalUsers(userIds, payload) {
    const targets = new Set(userIds.filter(Boolean).map(String));
    for (const client of this.clients) {
      if (targets.has(client.userId)) {
        this.sendJson(client, payload);
      }
    }
  }

  broadcast(payload, { excludeUserId = null } = {}) {
    this._deliverLocalBroadcast(payload, { excludeUserId });
    if (this.redisBound) {
      void redisManager.publish(REDIS_WS_CHANNEL, {
        originInstanceId: this.instanceId,
        excludeUserId,
        payload,
      });
    }
  }

  sendToUsers(userIds, payload) {
    this._deliverToLocalUsers(userIds, payload);
    if (this.redisBound && Array.isArray(userIds) && userIds.length > 0) {
      void redisManager.publish(REDIS_WS_CHANNEL, {
        originInstanceId: this.instanceId,
        targetUserIds: userIds.map(String),
        payload,
      });
    }
  }

  getOnlineUserIds() {
    return [...new Set([...this.clients].map((c) => c.userId))];
  }

  broadcastPresence() {
    this.broadcast({
      type: 'presence',
      onlineCount: this.getOnlineUserIds().length,
    });
  }

  emitNotification(recipientIds, notification) {
    const ids = Array.isArray(recipientIds) ? recipientIds : [recipientIds];
    if (!ids.filter(Boolean).length) return;
    this.sendToUsers(ids, {
      type: 'notification:new',
      notification,
      timestamp: new Date().toISOString(),
    });
  }

  emitDomainUpdate(module, _details = {}) {
    this.broadcast({
      type: 'domain:update',
      module: String(module),
      timestamp: new Date().toISOString(),
    });
  }
}

export const realtimeHub = new RealtimeHub();
export default realtimeHub;
