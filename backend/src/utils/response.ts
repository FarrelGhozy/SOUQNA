export interface ApiSuccessResponse<T> {
  success: true;
  message: string;
  data: T;
}

export interface ApiPaginationMeta {
  page: number;
  limit: number;
  total_items: number;
  total_pages: number;
}

export interface ApiPaginationResponse<T> {
  success: true;
  message: string;
  data: T[];
  meta: ApiPaginationMeta;
}

export interface ApiErrorResponse {
  success: false;
  message: string;
  code: string;
  errors?: Array<{ field: string; message: string }>;
}

export function ok<T>(data: T, message = 'Operasi berhasil'): ApiSuccessResponse<T> {
  return {
    success: true,
    message,
    data,
  };
}

export function okPage<T>(
  data: T[],
  meta: ApiPaginationMeta,
  message = 'Data berhasil dimuat'
): ApiPaginationResponse<T> {
  return {
    success: true,
    message,
    data,
    meta,
  };
}

export class AppError extends Error {
  public statusCode: number;
  public code: string;
  public errors?: Array<{ field: string; message: string }>;

  constructor(
    statusCode: number,
    code: string,
    message: string,
    errors?: Array<{ field: string; message: string }>
  ) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.errors = errors;
  }
}
