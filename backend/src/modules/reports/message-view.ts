import { ReportMessage } from './entities/report-message.entity';

/** What either side sees of a chat message. The storage key never leaves the server. */
export function messageView(m: ReportMessage) {
  return {
    id: m.id,
    sender: m.sender,
    body: m.body,
    createdAt: m.createdAt,
    readAt: m.readAt,
    attachment: m.attachmentKey
      ? { name: m.attachmentName ?? 'file', mimeType: m.attachmentMime ?? 'application/octet-stream', size: m.attachmentSize ?? 0 }
      : null,
  };
}
