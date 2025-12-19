import { Worker } from 'node:worker_threads';
import path from 'node:path';
import { logger } from '../config/logger';

export class DemoService {
  public static async process(filePath: string): Promise<any> {
    return new Promise((resolve, reject) => {
      const workerPath = path.resolve(__dirname, '../workers/parser.worker.ts');

      const worker = new Worker(workerPath, {
        workerData: { filePath }, // Passing the path string
        execArgv: ['-r', 'ts-node/register'],
      });

      const timeout = setTimeout(() => {
        worker.terminate();
        reject(new Error('Analysis timed out after 60 seconds'));
      }, 60000);

      worker.on('message', (msg) => {
        clearTimeout(timeout); // Cancel timeout on success
        if (msg.success) {
          resolve(msg.data);
        } else {
          reject(new Error(msg.error));
        }
      });

      worker.on('error', (err) => {
        clearTimeout(timeout);
        reject(err);
      });

      worker.on('exit', (code) => {
        clearTimeout(timeout);
        if (code !== 0) {
          reject(new Error(`Worker stopped with exit code ${code}`));
        }
      });
    });
  }
}
