import type { IncomingMessage, ServerResponse } from 'node:http';
import { recordRealVisitorVisit } from '../../server/visitorTrackerService';

interface VercelLikeRequest extends IncomingMessage {
  body?: unknown;
}

interface VercelLikeResponse extends ServerResponse {
  status?: (statusCode: number) => VercelLikeResponse;
  json?: (body: unknown) => VercelLikeResponse | void;
}

const sendJson = (res: VercelLikeResponse, statusCode: number, payload: unknown) => {
  if (typeof res.status === 'function') {
    const withStatus = res.status(statusCode);
    if (typeof withStatus?.json === 'function') {
      withStatus.json(payload);
      return;
    }
  }
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
};

const readJsonBody = async (req: VercelLikeRequest): Promise<Record<string, unknown>> => {
  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === 'string') {
      return req.body.trim() ? (JSON.parse(req.body) as Record<string, unknown>) : {};
    }
    if (Buffer.isBuffer(req.body)) {
      const text = req.body.toString('utf8').trim();
      return text ? (JSON.parse(text) as Record<string, unknown>) : {};
    }
    if (typeof req.body === 'object') {
      return req.body as Record<string, unknown>;
    }
  }

  const chunks: Buffer[] = [];
  let totalBytes = 0;
  const maxBytes = 64 * 1024;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    totalBytes += buf.length;
    if (totalBytes > maxBytes) {
      throw new Error('요청 크기가 허용 한도를 초과했습니다.');
    }
    chunks.push(buf);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  return JSON.parse(raw) as Record<string, unknown>;
};

export default async function handler(req: VercelLikeRequest, res: VercelLikeResponse) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  if (req.method !== 'POST') {
    sendJson(res, 405, { success: false, error: 'Method Not Allowed' });
    return;
  }

  try {
    const body = await readJsonBody(req).catch(() => ({} as Record<string, unknown>));
    const visitorId = typeof body.visitorId === 'string' ? body.visitorId : '';

    const result = await recordRealVisitorVisit({
      headers: req.headers,
      remoteAddress: req.socket?.remoteAddress,
      visitorId,
    });

    sendJson(res, 200, result);
  } catch (err: any) {
    console.warn('[api/visitors/record] error:', err);
    sendJson(res, 500, {
      success: false,
      recorded: false,
      error: '방문자 접속 기록 중 오류가 발생했습니다.',
    });
  }
}
