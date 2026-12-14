import { Prisma } from '@prisma/client';

export interface ValidationFieldError {
  field: string;
  message: string;
}

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly errors?: ValidationFieldError[];

  constructor(
    statusCode: number,
    code: string,
    message: string,
    errors?: ValidationFieldError[]
  ) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.errors = errors;
  }
}

export const Errors = {
  validation(message: string, errors?: ValidationFieldError[]): AppError {
    return new AppError(400, 'VALIDATION_ERROR', message, errors);
  },
  badRequest(message: string): AppError {
    return new AppError(400, 'BAD_REQUEST', message);
  },
  insufficientStock(message: string): AppError {
    return new AppError(400, 'INSUFFICIENT_STOCK', message);
  },
  invalidVoucher(message: string): AppError {
    return new AppError(400, 'INVALID_VOUCHER', message);
  },
  voucherLimitExceeded(message = 'Batas penggunaan kupon voucher telah habis.'): AppError {
    return new AppError(400, 'VOUCHER_LIMIT_EXCEEDED', message);
  },
  unauthorized(message = 'Sesi tidak ditemukan atau telah berakhir. Silakan masuk kembali.'): AppError {
    return new AppError(401, 'UNAUTHORIZED', message);
  },
  forbidden(message = 'Akses ditolak: Anda tidak memiliki izin untuk operasi ini.'): AppError {
    return new AppError(403, 'FORBIDDEN', message);
  },
  notFound(message = 'Data yang diminta tidak ditemukan.'): AppError {
    return new AppError(404, 'NOT_FOUND', message);
  },
  conflict(message: string): AppError {
    return new AppError(409, 'CONFLICT', message);
  },
  tooManyRequests(message = 'Terlalu banyak permintaan. Silakan coba beberapa saat lagi.'): AppError {
    return new AppError(429, 'TOO_MANY_REQUESTS', message);
  },
  internal(message = 'Terjadi kesalahan internal pada server.'): AppError {
    return new AppError(500, 'INTERNAL_ERROR', message);
  },
};

/**
 * Memetakan error umum Prisma Client (unique conflict, not found, foreign key) ke AppError standar.
 */
export function mapPrismaError(error: unknown): AppError | null {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError)) {
    return null;
  }

  switch (error.code) {
    case 'P2002':
      return Errors.conflict('Data yang dimasukkan sudah terdaftar dan melanggar keunikan sistem.');
    case 'P2025':
      return Errors.notFound('Data target tidak ditemukan atau telah dihapus.');
    case 'P2003':
      return Errors.badRequest('Operasi ditolak karena relasi referensi data tidak valid.');
    default:
      return null;
  }
}
