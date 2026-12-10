import path from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, loadEnv, type ViteDevServer } from 'vite';
import { readConsultation, sendConsultation } from './server/consultation';

const root = path.dirname(fileURLToPath(import.meta.url));

function consultationApi(apiKey: string | undefined) {
  return {
    name: 'consultation-api',
    configureServer(server: ViteDevServer) {
      server.middlewares.use('/api/consultation', (req, res, next) => {
        if (req.method !== 'POST') {
          next();
          return;
        }

        let raw = '';
        req.setEncoding('utf8');
        req.on('data', (chunk: string) => {
          raw += chunk;
        });
        req.on('end', async () => {
          const send = (status: number, body: unknown) => {
            res.statusCode = status;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify(body));
          };

          let input: unknown;
          try {
            input = raw ? JSON.parse(raw) : {};
          } catch {
            send(400, { error: 'Please complete every field.' });
            return;
          }

          const request = readConsultation(input);
          if (typeof request === 'string') {
            send(400, { error: request });
            return;
          }
          if (!apiKey) {
            send(500, { error: 'Email is not configured.' });
            return;
          }

          try {
            await sendConsultation(request, apiKey);
            send(200, { ok: true });
          } catch (error) {
            console.error(error);
            send(502, {
              error: 'The request could not be sent. Please try again or email info@permitengineeringgroup.com.',
            });
          }
        });
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, root, '');

  return {
    plugins: [react(), tailwindcss(), consultationApi(env.RESEND_API_KEY)],
    resolve: {
      alias: {
        '@': path.resolve(root, 'src'),
      },
    },
    server: {
      port: 5173,
      host: '127.0.0.1',
    },
  };
});
