import { Request, Response } from 'express';
import { DemoService } from '../services/demo.service';
import { logger } from '../config/logger';
import fs from 'node:fs/promises'; // Use promise-based fs for cleanup

export const analyzeDemo = async (req: Request, res: Response) => {
  // 1. Validation
  if (!req.file) {
    return res.status(400).json({ error: 'No demo file provided' });
  }

  const filePath = req.file.path;

  try {
    logger.info(
      {
        file: req.file.originalname,
        size: req.file.size,
        tempPath: filePath,
      },
      'Starting analysis from disk',
    );

    const result = await DemoService.process(filePath);

    logger.info({ file: req.file.originalname }, 'Analysis completed successfully');

    return res.json(result);
  } catch (err: any) {
    logger.error(
      {
        err: err.message,
        file: req.file.originalname,
      },
      'Analysis failed',
    );

    return res.status(500).json({
      error: 'Failed to parse demo',
      details: err.message,
    });
  } finally {
    /**
     * 3. Automatic Cleanup (CRITICAL)
     * Regardless of success or failure, we must delete the temp file
     * from the 'uploads/' folder to prevent disk saturation.
     */
    try {
      await fs.unlink(filePath);
      logger.debug({ filePath }, 'Temporary file cleaned up');
    } catch (cleanupErr: any) {
      logger.error({ cleanupErr: cleanupErr.message }, 'Failed to delete temporary file');
    }
  }
};
