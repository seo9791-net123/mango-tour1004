import type { IncomingMessage, ServerResponse } from 'node:http';
import { fetchDailyVisitorLogsAuthorized } from '../../server/visitorTrackerService';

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

export default async function handler(req: IncomingMessage, res: VercelLikeResponse) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  if (req.method !== 'GET') {
    sendJson(res, 405, { success: false, error: 'Method Not Allowed' });
    return;
  }

  try {
    const result = await fetchDailyVisitorLogsAuthorized({
      headers: req.headers,
      remoteAddress: req.socket?.remoteAddress,
    });

    sendJson(res, result.statusCode, {
      success: result.success,
      visitDate: result.visitDate,
      currentAdminIp: result.currentAdminIp,
      logs: result.logs,
      source: result.source,
      requiresAdminAuth: result.requiresAdminAuth,
      error: result.error,
    });
  } catch (err: any) {
    console.warn('[api/visitors/daily] error:', err);
    sendJson(res, 500, {
      success: false,
      logs: [],
      error: '일일 방문자 IP/국가 내역을 불러오는 중 오류가 발생했습니다.',
    });
  }
}
