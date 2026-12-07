import { BadGatewayException, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { UploadsController, validateUploadedFileSecurity } from './uploads.controller';

describe('UploadsController', () => {
  const controller = new UploadsController();

  it('returns structured upload metadata when a file is provided', async () => {
    const res = await controller.uploadFile({
      filename: '1760000-abc123.pdf',
      originalname: 'materi-pertemuan-4.pdf',
      mimetype: 'application/pdf',
      size: 204800,
    });

    expect(res).toEqual({
      url: '/uploads/1760000-abc123.pdf',
      filename: '1760000-abc123.pdf',
      originalName: 'materi-pertemuan-4.pdf',
      mimeType: 'application/pdf',
      size: 204800,
    });
  });

  it('accepts browser MediaRecorder (.webm) and native Android expo-av (.m4a) voice notes', async () => {
    const webRes = await controller.uploadFile({
      filename: '1760001-vn.webm',
      originalname: 'voice-note.webm',
      mimetype: 'audio/webm;codecs=opus',
      size: 40960,
    });

    expect(webRes.mimeType).toBe('audio/webm;codecs=opus');
    expect(webRes.url).toBe('/uploads/1760001-vn.webm');

    const androidRes = await controller.uploadFile({
      filename: '1760002-vn.m4a',
      originalname: 'voicenote-android.m4a',
      mimetype: 'audio/m4a',
      size: 51200,
    });

    expect(androidRes.mimeType).toBe('audio/m4a');
    expect(androidRes.url).toBe('/uploads/1760002-vn.m4a');
  });

  it('rejects dangerous XSS or executable extensions/MIME types', () => {
    expect(() =>
      validateUploadedFileSecurity({ originalname: 'xss.html', mimetype: 'text/html' }),
    ).toThrow(BadRequestException);

    expect(() =>
      validateUploadedFileSecurity({ originalname: 'vector.svg', mimetype: 'image/svg+xml' }),
    ).toThrow(BadRequestException);

    expect(() =>
      validateUploadedFileSecurity({
        originalname: 'payload.exe',
        mimetype: 'application/x-msdownload',
      }),
    ).toThrow(BadRequestException);
  });

  it('throws BadRequestException when no file is uploaded', async () => {
    await expect(controller.uploadFile(undefined)).rejects.toThrow(BadRequestException);
  });

  describe('Supabase Storage mode', () => {
    const originalFetch = global.fetch;

    afterEach(() => {
      global.fetch = originalFetch;
    });

    it('uploads to Supabase Storage and returns the public URL when configured', async () => {
      const fetchMock = jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        text: async () => '',
      });
      global.fetch = fetchMock as unknown as typeof fetch;

      const configService = {
        get: (key: string) => {
          if (key === 'SUPABASE_URL') return 'https://demo.supabase.co/';
          if (key === 'SUPABASE_SERVICE_ROLE_KEY') return 'service-role-secret';
          if (key === 'SUPABASE_STORAGE_BUCKET') return 'smart-campus-uploads';
          return undefined;
        },
      } as unknown as ConfigService;

      const supabaseController = new UploadsController(configService);
      const res = await supabaseController.uploadFile({
        filename: '1760003-materi.pdf',
        originalname: 'modul-1.pdf',
        mimetype: 'application/pdf',
        size: 12,
        buffer: Buffer.from('hello-upload'),
      });

      expect(fetchMock).toHaveBeenCalledWith(
        'https://demo.supabase.co/storage/v1/object/smart-campus-uploads/1760003-materi.pdf',
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({
            Authorization: 'Bearer service-role-secret',
            apikey: 'service-role-secret',
            'Content-Type': 'application/pdf',
          }),
        }),
      );
      expect(res).toEqual({
        url: 'https://demo.supabase.co/storage/v1/object/public/smart-campus-uploads/1760003-materi.pdf',
        filename: '1760003-materi.pdf',
        originalName: 'modul-1.pdf',
        mimeType: 'application/pdf',
        size: 12,
      });
    });

    it('throws BadGatewayException when Supabase Storage returns an error', async () => {
      global.fetch = jest.fn().mockResolvedValue({
        ok: false,
        status: 403,
        text: async () => 'Bucket not found',
      }) as unknown as typeof fetch;

      const configService = {
        get: (key: string) => {
          if (key === 'SUPABASE_URL') return 'https://demo.supabase.co';
          if (key === 'SUPABASE_SERVICE_ROLE_KEY') return 'bad-key';
          return undefined;
        },
      } as unknown as ConfigService;

      const supabaseController = new UploadsController(configService);
      await expect(
        supabaseController.uploadFile({
          filename: '1760004-materi.pdf',
          originalname: 'modul-2.pdf',
          mimetype: 'application/pdf',
          size: 5,
          buffer: Buffer.from('12345'),
        }),
      ).rejects.toThrow(BadGatewayException);
    });

    it('accepts SUPABASE_SECRET_KEY (new sb_secret_* format) as well', async () => {
      const fetchMock = jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        text: async () => '',
      });
      global.fetch = fetchMock as unknown as typeof fetch;

      const configService = {
        get: (key: string) => {
          if (key === 'SUPABASE_URL') return 'https://demo.supabase.co';
          if (key === 'SUPABASE_SECRET_KEY') return 'sb_secret_example';
          return undefined;
        },
      } as unknown as ConfigService;

      const supabaseController = new UploadsController(configService);
      const res = await supabaseController.uploadFile({
        filename: '1760005-vn.m4a',
        originalname: 'vn.m4a',
        mimetype: 'audio/m4a',
        size: 8,
        buffer: Buffer.from('audio123'),
      });

      expect(fetchMock).toHaveBeenCalledWith(
        'https://demo.supabase.co/storage/v1/object/smart-campus-uploads/1760005-vn.m4a',
        expect.objectContaining({
          headers: expect.objectContaining({
            Authorization: 'Bearer sb_secret_example',
            apikey: 'sb_secret_example',
          }),
        }),
      );
      expect(res.url).toBe(
        'https://demo.supabase.co/storage/v1/object/public/smart-campus-uploads/1760005-vn.m4a',
      );
    });
  });
});
