import http from 'node:http';
import { PassThrough } from 'node:stream';
import type { Express } from 'express';

export interface HttpResponse {
  status: number;
  headers: Headers;
  body: string;
  bodyBuffer?: Buffer;
}

export interface MultipartFieldOrFile {
  fields?: Record<string, string>;
  files?: Array<{
    fieldName: string;
    filename: string;
    contentType: string;
    content: Buffer;
  }>;
}

function isSandboxNetworkError(error: unknown): boolean {
  if (!error || typeof error !== 'object') {
    return false;
  }
  const err = error as { code?: string; cause?: { code?: string } };
  return err.code === 'EACCES' || err.cause?.code === 'EACCES';
}

export class TestHttpClient {
  private server: http.Server | null = null;
  private baseUrl = '';
  private cookies = new Map<string, string>();
  private inProcessMode = false;

  constructor(private readonly app: Express) {}

  async start(): Promise<void> {
    this.server = http.createServer(this.app);
    try {
      await new Promise<void>((resolve, reject) => {
        this.server!.once('error', reject);
        this.server!.listen(0, '127.0.0.1', () => resolve());
      });
      const address = this.server.address();
      if (!address || typeof address === 'string') {
        throw new Error('Gagal mendapatkan port server uji.');
      }
      this.baseUrl = `http://127.0.0.1:${address.port}`;
    } catch (error) {
      if (isSandboxNetworkError(error)) {
        this.inProcessMode = true;
        this.server = null;
        return;
      }
      throw error;
    }
  }

  async stop(): Promise<void> {
    if (!this.server) {
      return;
    }
    this.server.closeAllConnections?.();
    await new Promise<void>((resolve, reject) => {
      this.server!.close((err) => (err ? reject(err) : resolve()));
    });
    this.server = null;
  }

  clearCookies(): void {
    this.cookies.clear();
  }

  private getCookieHeader(): string {
    return Array.from(this.cookies.entries())
      .map(([k, v]) => `${k}=${v}`)
      .join('; ');
  }

  private storeCookies(headers: Headers): void {
    const setCookies = headers.getSetCookie?.() ?? [];
    for (const raw of setCookies) {
      const pair = raw.split(';')[0];
      const eqIdx = pair.indexOf('=');
      if (eqIdx === -1) {
        continue;
      }
      const name = pair.slice(0, eqIdx).trim();
      const value = pair.slice(eqIdx + 1).trim();
      if (!value) {
        this.cookies.delete(name);
      } else {
        this.cookies.set(name, value);
      }
    }
  }

  private async dispatchInProcess(
    method: string,
    pathname: string,
    extraHeaders: Record<string, string> = {},
    bodyBuffer?: Buffer
  ): Promise<HttpResponse> {
    const reqSock = new PassThrough();
    const resSock = new PassThrough({ highWaterMark: 16 * 1024 * 1024 });
    const rawChunks: Buffer[] = [];
    resSock.on('data', (chunk: Buffer) => rawChunks.push(chunk));

    const req = new http.IncomingMessage(reqSock);
    req.method = method;
    req.url = pathname;
    const cookieHeader = this.getCookieHeader();
    const headers: Record<string, string> = {
      host: '127.0.0.1',
      ...extraHeaders
    };
    if (cookieHeader) {
      headers.cookie = cookieHeader;
    }
    if (bodyBuffer) {
      headers['content-length'] = String(bodyBuffer.length);
    }
    req.headers = Object.fromEntries(
      Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v])
    );

    const res = new http.ServerResponse(req);
    res.assignSocket(resSock);
    resSock.on('drain', () => {
      if (!res.writableEnded) {
        res.emit('drain');
      }
    });

    const done = new Promise<void>((resolve) => {
      res.on('finish', () => resolve());
    });

    this.app(req, res);

    if (bodyBuffer && bodyBuffer.length > 0) {
      req.push(bodyBuffer);
    }
    req.push(null);

    await done;

    const fullRaw = Buffer.concat(rawChunks);
    const sepIdx = fullRaw.indexOf('\r\n\r\n');
    const rawBody = sepIdx === -1 ? Buffer.alloc(0) : fullRaw.subarray(sepIdx + 4);

    const responseHeaders = new Headers();
    const rawHeaders = res.getHeaders();
    for (const [key, val] of Object.entries(rawHeaders)) {
      if (val === undefined) {
        continue;
      }
      if (Array.isArray(val)) {
        for (const item of val) {
          responseHeaders.append(key, String(item));
        }
      } else {
        responseHeaders.set(key, String(val));
      }
    }

    this.storeCookies(responseHeaders);
    return {
      status: res.statusCode,
      headers: responseHeaders,
      body: rawBody.toString('utf8'),
      bodyBuffer: rawBody
    };
  }

  private async requestWithFallback(
    method: string,
    pathname: string,
    extraHeaders: Record<string, string> = {},
    bodyBuffer?: Buffer
  ): Promise<HttpResponse> {
    if (this.inProcessMode) {
      return this.dispatchInProcess(method, pathname, extraHeaders, bodyBuffer);
    }

    const cookieHeader = this.getCookieHeader();
    const headers: Record<string, string> = { ...extraHeaders };
    if (cookieHeader) {
      headers.Cookie = cookieHeader;
    }

    try {
      const res = await fetch(`${this.baseUrl}${pathname}`, {
        method,
        redirect: 'manual',
        headers,
        body: bodyBuffer ? new Uint8Array(bodyBuffer) : undefined
      });
      this.storeCookies(res.headers);
      const buf = Buffer.from(await res.arrayBuffer());
      return {
        status: res.status,
        headers: res.headers,
        body: buf.toString('utf8'),
        bodyBuffer: buf
      };
    } catch (error) {
      if (isSandboxNetworkError(error)) {
        this.inProcessMode = true;
        if (this.server) {
          await this.stop();
        }
        return this.dispatchInProcess(method, pathname, extraHeaders, bodyBuffer);
      }
      throw error;
    }
  }

  async get(pathname: string): Promise<HttpResponse> {
    return this.requestWithFallback('GET', pathname);
  }

  async head(pathname: string): Promise<HttpResponse> {
    return this.requestWithFallback('HEAD', pathname);
  }

  async postForm(
    pathname: string,
    fields: Record<string, string>,
    extraHeaders: Record<string, string> = {}
  ): Promise<HttpResponse> {
    const params = new URLSearchParams(fields);
    return this.requestWithFallback(
      'POST',
      pathname,
      { 'Content-Type': 'application/x-www-form-urlencoded', ...extraHeaders },
      Buffer.from(params.toString(), 'utf8')
    );
  }

  async postMultipart(
    pathname: string,
    payload: MultipartFieldOrFile,
    extraHeaders: Record<string, string> = {}
  ): Promise<HttpResponse> {
    const boundary = `----SdamBoundary${Date.now()}`;
    const chunks: Buffer[] = [];

    for (const [key, value] of Object.entries(payload.fields ?? {})) {
      chunks.push(
        Buffer.from(
          `--${boundary}\r\nContent-Disposition: form-data; name="${key}"\r\n\r\n${value}\r\n`,
          'utf8'
        )
      );
    }

    for (const file of payload.files ?? []) {
      chunks.push(
        Buffer.from(
          `--${boundary}\r\nContent-Disposition: form-data; name="${file.fieldName}"; filename="${file.filename}"\r\nContent-Type: ${file.contentType}\r\n\r\n`,
          'utf8'
        )
      );
      chunks.push(file.content);
      chunks.push(Buffer.from('\r\n', 'utf8'));
    }

    chunks.push(Buffer.from(`--${boundary}--\r\n`, 'utf8'));

    return this.requestWithFallback(
      'POST',
      pathname,
      { 'Content-Type': `multipart/form-data; boundary=${boundary}`, ...extraHeaders },
      Buffer.concat(chunks)
    );
  }
}
