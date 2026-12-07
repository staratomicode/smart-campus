import * as DocumentPicker from 'expo-document-picker';
import { Platform } from 'react-native';
import { API_BASE_URL, getApiToken } from '../services/api';

export interface PickedDocument {
  name: string;
  uri: string;
  mimeType: string;
  size?: number;
  file?: any;
}

export interface UploadableAsset {
  uri?: string;
  name: string;
  mimeType?: string;
  file?: any;
}

const MIME_BY_EXT: Record<string, string> = {
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  txt: 'text/plain',
  csv: 'text/csv',
  zip: 'application/zip',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  ogg: 'audio/ogg',
  webm: 'audio/webm',
  m4a: 'audio/m4a',
  mp4: 'video/mp4',
};

export function inferMimeFromName(name: string): string {
  const ext = name.split('.').pop()?.toLowerCase() || '';
  return MIME_BY_EXT[ext] || 'application/pdf';
}

/**
 * Cross-platform document/media picker.
 * Uses <input type="file"> on Web and expo-document-picker on Android/iOS.
 */
export async function pickDocumentFile(): Promise<PickedDocument | null> {
  if (Platform.OS !== 'web') {
    const result = await DocumentPicker.getDocumentAsync({
      type: '*/*',
      copyToCacheDirectory: true,
      multiple: false,
    });
    if (result.canceled || !result.assets?.length) {
      return null;
    }
    const asset = result.assets[0];
    const name = asset.name || `materi-${Date.now()}.pdf`;
    return {
      name,
      uri: asset.uri,
      mimeType: asset.mimeType || inferMimeFromName(name),
      size: asset.size,
      file: (asset as any).file,
    };
  }

  const g = globalThis as any;
  const doc = g?.document;
  const URLApi = g?.URL;
  if (!doc) return null;

  return new Promise((resolve) => {
    const input = doc.createElement('input');
    input.type = 'file';
    input.accept = '.pdf,.ppt,.pptx,.doc,.docx,.xls,.xlsx,.txt,.csv,.zip,.png,.jpg,.jpeg,.webp,.mp4,.m4a,.webm';

    let settled = false;
    input.onchange = () => {
      settled = true;
      const selected = input.files && input.files[0];
      if (!selected) {
        resolve(null);
        return;
      }
      const objectUrl = URLApi?.createObjectURL ? URLApi.createObjectURL(selected) : '';
      resolve({
        name: selected.name || 'materi-kuliah',
        uri: objectUrl,
        mimeType: selected.type || inferMimeFromName(selected.name || ''),
        size: selected.size,
        file: selected,
      });
    };

    // Handle dialog cancel cleanly on browsers supporting 'cancel'
    input.addEventListener?.('cancel', () => {
      if (!settled) {
        settled = true;
        resolve(null);
      }
    });

    input.click();
  });
}

/**
 * Uploads either a Web File/Blob or a native Expo { uri, name, type } asset to POST /api/uploads.
 * Never sets a manual Content-Type header so fetch supplies the multipart boundary automatically.
 */
export async function uploadAssetToApi(asset: UploadableAsset): Promise<string> {
  const form = new FormData();
  if (Platform.OS === 'web' && asset.file) {
    form.append('file', asset.file, asset.name);
  } else if (asset.uri) {
    form.append('file', {
      uri: asset.uri,
      name: asset.name,
      type: asset.mimeType || inferMimeFromName(asset.name),
    } as any);
  } else if (asset.file) {
    form.append('file', asset.file, asset.name);
  } else {
    throw new Error('Asset tidak memiliki file atau URI yang valid untuk diunggah.');
  }

  const token = getApiToken();
  const headers: Record<string, string> = {};
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE_URL}/uploads`, {
    method: 'POST',
    headers,
    body: form as any,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.message || `Upload gagal (${res.status})`);
  }

  const baseOrigin = API_BASE_URL.replace(/\/api\/?$/, '');
  return data.url?.startsWith('http') ? data.url : `${baseOrigin}${data.url}`;
}

/**
 * Uploads a File/Blob to POST /api/uploads and returns an absolute URL.
 */
export async function uploadFileToApi(
  fileOrBlob: any,
  filename: string,
  mimeType?: string,
): Promise<string> {
  return uploadAssetToApi({
    file: fileOrBlob,
    uri: fileOrBlob?.uri,
    name: filename,
    mimeType,
  });
}
