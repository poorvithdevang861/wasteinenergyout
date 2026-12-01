import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';

const ALLOWED_MIME = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

@Injectable()
export class StorageService {
  private readonly rootDir: string;

  constructor() {
    this.rootDir = path.resolve(process.env.STORAGE_ROOT ?? './storage');
    fs.mkdirSync(this.rootDir, { recursive: true });
  }

  savePrivateFile(
    folder: 'verification' | 'listings' | 'deliveries',
    file: { originalname: string; mimetype: string; buffer: Buffer; size: number },
  ): { storageKey: string; originalFilename: string; mimeType: string; sizeBytes: number } {
    if (!ALLOWED_MIME.has(file.mimetype)) {
      throw new BadRequestException('Unsupported file type. Allowed: JPEG, PNG, WEBP, PDF.');
    }
    if (file.size > 10 * 1024 * 1024) {
      throw new BadRequestException('File exceeds 10 MB limit.');
    }
    const ext = path.extname(file.originalname).replace(/[^a-zA-Z0-9.]/g, '') || '.bin';
    const key = `${folder}/${crypto.randomUUID()}${ext}`;
    const dest = path.join(this.rootDir, key);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, file.buffer);
    return {
      storageKey: key,
      originalFilename: file.originalname,
      mimeType: file.mimetype,
      sizeBytes: file.size,
    };
  }

  readPrivateFile(storageKey: string): Buffer {
    const resolved = path.resolve(this.rootDir, storageKey);
    if (!resolved.startsWith(this.rootDir) || !fs.existsSync(resolved)) {
      throw new NotFoundException('Stored file not found');
    }
    return fs.readFileSync(resolved);
  }
}
