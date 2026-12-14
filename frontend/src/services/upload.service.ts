import type { UploadResult } from '../types/index.js';
import { http } from './http/axios-instance.js';
import { isMockActive } from './http/env.js';

export type UploadFolder = 'avatars' | 'stores' | 'products';

export const uploadService = {
  async uploadMedia(file: File, folder: UploadFolder): Promise<UploadResult> {
    if (isMockActive()) {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.addEventListener('load', () => resolve(String(reader.result ?? '')));
        reader.addEventListener('error', () => reject(new Error('Gagal membaca berkas gambar.')));
        reader.readAsDataURL(file);
      });
      return {
        url: dataUrl,
        key: `${folder}/mock-${Date.now()}-${file.name}`,
        size: file.size,
        mime_type: file.type,
      };
    }

    const formData = new FormData();
    formData.append('folder', folder);
    formData.append('file', file);

    const { data } = await http.post('/uploads', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data.data as UploadResult;
  },
};
