/**
 * Tipos mínimos do pacote `web-push` 4.0.0, que não traz os próprios (ESM, exports
 * nomeados). Só o que lib/push.ts usa, conferido em node_modules/web-push/src/index.js,
 * web-push-lib.js e web-push-error.js. O @types/web-push descreve a 3.x (CommonJS) e não serve.
 */
declare module 'web-push' {
  export type PushSubscription = { endpoint: string; keys: { p256dh: string; auth: string } };
  export type VapidDetails = { subject: string; publicKey: string; privateKey: string };
  export type RequestOptions = {
    vapidDetails?: VapidDetails;
    TTL?: number;
    urgency?: 'very-low' | 'low' | 'normal' | 'high';
    topic?: string;
    timeout?: number;
  };
  export type SendResult = { statusCode: number; body: string; headers: Record<string, string | string[] | undefined> };
  export function sendNotification(subscription: PushSubscription, payload?: string | Buffer | null, options?: RequestOptions): Promise<SendResult>;
  export function generateVAPIDKeys(): { publicKey: string; privateKey: string };
  export class WebPushError extends Error {
    statusCode: number;
    headers: Record<string, string | string[] | undefined>;
    body: string;
    endpoint: string;
  }
}
