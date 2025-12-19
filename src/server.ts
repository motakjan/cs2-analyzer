import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import compression from 'compression';
import multer from 'multer';
import rateLimit from 'express-rate-limit';
import { logger } from './config/logger';
import { analyzeDemo } from './controllers/demo.controller';

const app = express();

/**
 * 1. RATE LIMITING
 * Protects your CPU from being overwhelmed by too many parses at once.
 */
const analyzerLimit = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // Limit each IP to 10 parses per window
  message: 'Too many demos analyzed from this IP, please try again later.',
});

/**
 * 2. DISK STORAGE (Memory Safety)
 * Instead of RAM, we save to 'uploads/' temporarily.
 * This prevents Out-of-Memory (OOM) crashes.
 */
const upload = multer({
  dest: 'uploads/', // Files are written to disk
  limits: { fileSize: 1024 * 1024 * 1024 }, // 1GB limit
});

// Middleware stack
app.use(helmet());
app.use(cors());
app.use(compression());
app.use(express.json());

// Main endpoint with specific rate limit
app.post('/api/v1/analyze', analyzerLimit, upload.single('demo'), analyzeDemo);

// Health endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'Live',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  });
});

/**
 * 3. GLOBAL ERROR HANDLER
 * Essential for catching Multer errors (like file too large)
 */
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  logger.error(err.stack);
  res.status(err.status || 500).json({
    success: false,
    error: err.message || 'Internal Server Error',
  });
});

const PORT = process.env.PORT || 3001;
const server = app.listen(PORT, () => {
  logger.info(`CS2 Analyzer ready on http://localhost:${PORT}`);
});

// Increase timeout to 2 minutes for heavy demo processing
server.timeout = 120000;
