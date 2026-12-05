import { existsSync } from 'fs';
import * as path from 'path';

/**
 * Loads backend/.env into process.env before anything reads configuration
 * (field encryption keys are read outside Nest's ConfigService).
 * Values already set in the real environment win.
 */
export function loadEnvFile(file = path.resolve(process.cwd(), '.env')): void {
  if (!existsSync(file)) return;
  process.loadEnvFile(file);
}
