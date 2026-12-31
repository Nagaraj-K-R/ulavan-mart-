import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import os from 'node:os';
import { corsOptions } from './config/cors.js';
import { requestLogger } from './middleware/requestLogger.js';
import { verifyMailConnection } from './config/mail.js';
import { ensureBuyerQuantityAccessTable } from './repositories/buyer.repository.js';
import apiRoutes from './routes/index.js';
import authRoutes from './routes/auth.routes.js';
import { notFound, errorHandler } from './middleware/errorHandler.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;
const HOST = '0.0.0.0'; // Binds to all network interfaces on this machine

// Trust reverse proxies securely (1 hop: Next.js dev server, Nginx, Cloudflare, or AWS ALB)
// Guarantees express-rate-limit identifies authentic client IPs while preventing header spoofing
app.set('trust proxy', 1);

// Helper: Dynamically get this computer's active LAN IPv4 address
const getActiveLocalIp = () => {
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name]) {
      if (net.family === 'IPv4' && !net.internal) {
        return net.address;
      }
    }
  }
  return 'localhost';
};

// Hide Express signature header
app.disable('x-powered-by');

// 1. Baseline HTTP Security Headers (H-05)
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(), geolocation=()');
  res.setHeader('X-DNS-Prefetch-Control', 'off');
  if (process.env.NODE_ENV === 'production') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
});

// 2. Strict CORS Configuration governed by corsOptions (H-01)
app.use(cors(corsOptions));

// 3. Body Parsers
app.use(express.json({
  verify: (req, res, buf) => {
    req.rawBody = buf;
  },
}));
app.use(express.urlencoded({ extended: true }));

// 4. Request Logger
app.use(requestLogger);

// 5. Server Health Check (minimal info in production — L-01)
app.get('/', (req, res) => {
  if (process.env.NODE_ENV === 'production') {
    return res.json({
      status: 'ONLINE',
      service: 'Ulavan Santhai API',
      time: new Date().toISOString(),
    });
  }
  const clientIp = req.headers['x-forwarded-for'] || req.socket.remoteAddress;
  const activeIp = getActiveLocalIp();

  res.json({
    status: 'ONLINE',
    service: 'Ulavan Santhai API',
    clientIp,
    activeHostIp: activeIp,
    serverUrls: {
      local: `http://localhost:${PORT}`,
      activeLan: `http://${activeIp}:${PORT}`,
      allInterfaces: `http://${HOST}:${PORT}`,
    },
    time: new Date().toISOString(),
  });
});

// 6. Mount API Routes
app.use('/api', apiRoutes);
app.use('/auth', authRoutes); // Fallback without /api prefix

// 7. Error Handling
app.use(notFound);
app.use(errorHandler);

// 8. Start Server on all interfaces (0.0.0.0)
let server = null;
if (!process.env.VERCEL && process.env.NODE_ENV !== 'test') {
  server = app.listen(PORT, HOST, async () => {
    const activeIp = getActiveLocalIp();

    console.log(`\n=============================================================`);
    console.log(`[SERVER] Running & Listening on ALL Interfaces (0.0.0.0:${PORT})`);
    console.log(`  Local Machine:     http://localhost:${PORT}`);
    console.log(`  Active Network IP: http://${activeIp}:${PORT}`);
    console.log(
      process.env.NODE_ENV === 'production'
        ? `[CORS] STRICT: Allowing only configured CLIENT_URL origins`
        : `[CORS] DEV MODE: Allowing local LAN / dev origins`
    );
    console.log(`=============================================================\n`);

    await verifyMailConnection();
    await ensureBuyerQuantityAccessTable().catch(() => {});
  });

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`[SERVER FATAL] Port ${PORT} is already in use by another process.`);
    } else {
      console.error(`[SERVER FATAL] Unexpected server error:`, err);
    }
  });
}

export { app, server };
export default app;
