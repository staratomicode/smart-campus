import {
  BadGatewayException,
  BadRequestException,
  Controller,
  Optional,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import * as crypto from 'crypto';
import * as fs from 'fs';
import { extname, join } from 'path';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const multer = require('multer');

export interface UploadedFilePayload {
  filename: string;
  originalname: string;
  mimetype: string;
  size: number;
  path?: string;
  buffer?: Buffer;
}

export interface UploadResponsePayload {
  url: string;
  filename: string;
  originalName: string;
  mimeType: string;
  size: number;
}

interface SupabaseStorageConfig {
  supabaseUrl: string;
  serviceRoleKey: string;
  bucket: string;
}

const UPLOAD_DIR = join(process.cwd(), 'uploads');

const ALLOWED_EXTENSIONS = new Set([
  '.pdf',
  '.doc',
  '.docx',
  '.ppt',
  '.pptx',
  '.xls',
  '.xlsx',
  '.txt',
  '.csv',
  '.zip',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.mp3',
  '.wav',
  '.ogg',
  '.webm',
  '.m4a',
  '.mp4',
]);

const ALLOWED_EXACT_MIMES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.ms-excel',
  'application/vnd.ms-powerpoint',
  'text/plain',
  'text/csv',
  'application/zip',
  'application/x-zip-compressed',
  'image/png',
  'image/jpeg',
  'image/webp',
  'video/mp4',
  'video/webm',
]);

export function validateUploadedFileSecurity(file: {
  originalname?: string;
  mimetype?: string;
}): void {
  const ext = extname(file.originalname || '').toLowerCase();
  const baseMime = (file.mimetype || '').toLowerCase().split(';')[0].trim();

  const isMimeAllowed =
    ALLOWED_EXACT_MIMES.has(baseMime) ||
    baseMime.startsWith('application/vnd.openxmlformats-officedocument.') ||
    baseMime.startsWith('audio/');

  if (!ALLOWED_EXTENSIONS.has(ext) || !isMimeAllowed) {
    throw new BadRequestException('Tipe atau ekstensi file tidak diizinkan demi keamanan');
  }
}

function ensureUploadDir() {
  if (!fs.existsSync(UPLOAD_DIR)) {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  }
}

const storage = multer.diskStorage({
  destination: (_req: unknown, _file: unknown, cb: (err: Error | null, dest: string) => void) => {
    ensureUploadDir();
    cb(null, UPLOAD_DIR);
  },
  filename: (
    _req: unknown,
    file: { originalname?: string },
    cb: (err: Error | null, filename: string) => void,
  ) => {
    const ext = extname(file.originalname || '').replace(/[^a-zA-Z0-9.]/g, '').slice(0, 10);
    const suffix = crypto.randomBytes(6).toString('hex');
    cb(null, `${Date.now()}-${suffix}${ext}`);
  },
});

@ApiTags('Uploads')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('uploads')
export class UploadsController {
  constructor(@Optional() private readonly configService?: ConfigService) {}

  private getSupabaseConfig(): SupabaseStorageConfig | null {
    const supabaseUrl = (
      this.configService?.get<string>('SUPABASE_URL') ??
      process.env.SUPABASE_URL ??
      ''
    )
      .trim()
      .replace(/\/+$/, '');
    const serviceRoleKey = (
      this.configService?.get<string>('SUPABASE_SECRET_KEY') ??
      this.configService?.get<string>('SUPABASE_SERVICE_ROLE_KEY') ??
      process.env.SUPABASE_SECRET_KEY ??
      process.env.SUPABASE_SERVICE_ROLE_KEY ??
      ''
    ).trim();
    const bucket =
      (
        this.configService?.get<string>('SUPABASE_STORAGE_BUCKET') ??
        process.env.SUPABASE_STORAGE_BUCKET ??
        'smart-campus-uploads'
      ).trim() || 'smart-campus-uploads';

    if (!supabaseUrl || !serviceRoleKey) {
      return null;
    }

    return { supabaseUrl, serviceRoleKey, bucket };
  }

  private async uploadToSupabase(
    file: UploadedFilePayload,
    config: SupabaseStorageConfig,
  ): Promise<UploadResponsePayload> {
    const diskPath = !file.buffer ? file.path || join(UPLOAD_DIR, file.filename) : null;
    try {
      const fileBytes = file.buffer ?? (await fs.promises.readFile(diskPath!));
      const encodedBucket = encodeURIComponent(config.bucket);
      const encodedName = encodeURIComponent(file.filename);
      const uploadUrl = `${config.supabaseUrl}/storage/v1/object/${encodedBucket}/${encodedName}`;

      const res = await fetch(uploadUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${config.serviceRoleKey}`,
          apikey: config.serviceRoleKey,
          'Content-Type': file.mimetype || 'application/octet-stream',
          'x-upsert': 'true',
        },
        body: new Uint8Array(fileBytes),
      });

      if (!res.ok) {
        const detail = await res.text().catch(() => '');
        throw new BadGatewayException(
          `Gagal mengunggah file ke Supabase Storage (${res.status})${detail ? `: ${detail}` : ''}`,
        );
      }

      return {
        url: `${config.supabaseUrl}/storage/v1/object/public/${encodedBucket}/${encodedName}`,
        filename: file.filename,
        originalName: file.originalname,
        mimeType: file.mimetype,
        size: file.size,
      };
    } finally {
      if (diskPath) {
        await fs.promises.unlink(diskPath).catch(() => undefined);
      }
    }
  }

  @Post()
  @ApiOperation({ summary: 'Unggah file materi kuliah atau rekaman Voice Note (maks 15MB)' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: { type: 'string', format: 'binary' },
      },
    },
  })
  @UseInterceptors(
    FileInterceptor('file', {
      storage,
      limits: { fileSize: 15 * 1024 * 1024 },
      fileFilter: (
        _req: unknown,
        file: { originalname?: string; mimetype?: string },
        cb: (err: Error | null, acceptFile: boolean) => void,
      ) => {
        try {
          validateUploadedFileSecurity(file);
          cb(null, true);
        } catch (err) {
          cb(err as Error, false);
        }
      },
    }),
  )
  async uploadFile(
    @UploadedFile() file?: UploadedFilePayload,
  ): Promise<UploadResponsePayload> {
    if (!file) {
      throw new BadRequestException('File wajib dilampirkan pada field "file"');
    }
    validateUploadedFileSecurity(file);

    const supabaseConfig = this.getSupabaseConfig();
    if (supabaseConfig) {
      return this.uploadToSupabase(file, supabaseConfig);
    }

    return {
      url: `/uploads/${file.filename}`,
      filename: file.filename,
      originalName: file.originalname,
      mimeType: file.mimetype,
      size: file.size,
    };
  }
}
