export interface ApiValidationErrorItem {
  field: string;
  message: string;
}

export interface ApiErrorPayload {
  success: false;
  message: string;
  code: string;
  errors?: ApiValidationErrorItem[];
}

export interface ApiPaginationMeta {
  page: number;
  limit: number;
  total_items: number;
  total_pages: number;
}

export interface ApiSuccessEnvelope<T> {
  success: true;
  message: string;
  data: T;
  meta?: ApiPaginationMeta;
}

export interface Paged<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
}

export interface UploadResult {
  url: string;
  key: string;
  size: number;
  mime_type: string;
}
