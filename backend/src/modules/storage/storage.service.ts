import { BadRequestException, Injectable, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'crypto';
import { promises as fs } from 'fs';
import * as path from 'path';
import { decryptBuffer, encryptBuffer, sha256 } from '../../common/crypto/field-crypto';

export const ALLOWED_UPLOAD_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  'application/pdf',
  'audio/mpeg',
  'audio/mp4',
  'audio/ogg',
  'audio/wav',
  'audio/webm',
  'video/mp4',
  'video/webm',
  'text/plain',
];

export interface StoredFile {
  storageKey: string;
  sha256: string;
  size: number;
  mimeType: string;
}

/**
 * Encrypted file storage on local disk. Each file is encrypted with the active
 * field key; the SHA-256 of the ORIGINAL bytes is kept as an integrity hash.
 */
@Injectable()
export class StorageService implements OnModuleInit {
  private dir: string;

  constructor(private readonly config: ConfigService) {}

  async onModuleInit() {
    this.dir = path.resolve(this.config.get<string>('uploadDir') ?? './storage');
    await fs.mkdir(this.dir, { recursive: true });
  }

  private filePath(key: string) {
    if (!/^[a-f0-9-]{36}$/.test(key)) throw new BadRequestException('Invalid file key.');
    return path.join(this.dir, `${key}.bin`);
  }

  assertAllowed(file: Express.Multer.File | undefined): asserts file is Express.Multer.File {
    if (!file) throw new BadRequestException('No file was uploaded.');
    if (!ALLOWED_UPLOAD_TYPES.includes(file.mimetype)) {
      throw new BadRequestException('This file type is not allowed. Use a photo, PDF, audio or video file.');
    }
  }

  async save(file: Express.Multer.File): Promise<StoredFile> {
    this.assertAllowed(file);
    const storageKey = randomUUID();
    await fs.writeFile(this.filePath(storageKey), encryptBuffer(file.buffer));
    return { storageKey, sha256: sha256(file.buffer), size: file.size, mimeType: file.mimetype };
  }

  async read(storageKey: string): Promise<Buffer> {
    return decryptBuffer(await fs.readFile(this.filePath(storageKey)));
  }

  async remove(storageKey: string): Promise<void> {
    await fs.rm(this.filePath(storageKey), { force: true });
  }
}
