
import http from 'node:http';

const BACKEND = 'http://127.0.0.1:4000';
const WEBHOOK_PATH = '/api/integrations/instagram/webhook';

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url || '/', 'http://localhost');

    // Faqat Instagram webhook yo'liga ruxsat beriladi.
    if (
      url.pathname !== WEBHOOK_PATH ||
      !['GET', 'POST'].includes(req.method || '')
    ) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Not Found');
      return;
    }

    const headers = {};

    for (const name of ['content-type', 'x-hub-signature-256']) {
      const value = req.headers[name];
      if (typeof value === 'string') {
        headers[name] = value;
      }
    }

    let body;

    if (req.method === 'POST') {
      const chunks = [];

      for await (const chunk of req) {
        chunks.push(Buffer.from(chunk));
      }

      body = Buffer.concat(chunks);
    }

    const upstream = await fetch(
      `${BACKEND}${url.pathname}${url.search}`,
      {
        method: req.method,
        headers,
        ...(body ? { body } : {}),
        signal: AbortSignal.timeout(25000),
      }
    );

    const responseBody = Buffer.from(
      await upstream.arrayBuffer()
    );

    res.writeHead(upstream.status, {
      'Content-Type':
        upstream.headers.get('content-type') || 'text/plain',
      'Cache-Control': 'no-store',
    });

    res.end(responseBody);
  } catch (error) {
    console.error(
      '[Instagram webhook proxy]',
      error instanceof Error ? error.message : error
    );

    if (!res.headersSent) {
      res.writeHead(502, {
        'Content-Type': 'text/plain',
      });
      res.end('Webhook backend unavailable');
    }
  }
});

server.listen(4100, '127.0.0.1', () => {
  console.log(
    'Instagram webhook proxy: http://127.0.0.1:4100'
  );
  console.log('Only the Instagram webhook path is exposed.');
});