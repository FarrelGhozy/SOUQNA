import { describe, expect, it } from 'bun:test';
import { Prisma } from '@prisma/client';
import { AppError, Errors, mapPrismaError } from '../../src/lib/errors.js';

describe('Unit Test: Centralized Errors & Prisma Error Mapping', () => {
  it('membangun domain AppError dengan status code dan code konsisten api-spec', () => {
    const err = Errors.insufficientStock('Stok sisa 1');
    expect(err).toBeInstanceOf(AppError);
    expect(err.statusCode).toBe(400);
    expect(err.code).toBe('INSUFFICIENT_STOCK');
    expect(err.message).toBe('Stok sisa 1');

    const conflict = Errors.conflict('Email sudah dipakai');
    expect(conflict.statusCode).toBe(409);
    expect(conflict.code).toBe('CONFLICT');
  });

  it('memetakan PrismaClientKnownRequestError P2002, P2025, P2003 ke AppError standar', () => {
    const uniqueErr = new Prisma.PrismaClientKnownRequestError('Unique failed', {
      code: 'P2002',
      clientVersion: '6.4.1',
    });
    const mappedUnique = mapPrismaError(uniqueErr);
    expect(mappedUnique?.statusCode).toBe(409);
    expect(mappedUnique?.code).toBe('CONFLICT');

    const notFoundErr = new Prisma.PrismaClientKnownRequestError('Record not found', {
      code: 'P2025',
      clientVersion: '6.4.1',
    });
    const mappedNotFound = mapPrismaError(notFoundErr);
    expect(mappedNotFound?.statusCode).toBe(404);
    expect(mappedNotFound?.code).toBe('NOT_FOUND');

    const fkErr = new Prisma.PrismaClientKnownRequestError('FK failed', {
      code: 'P2003',
      clientVersion: '6.4.1',
    });
    const mappedFk = mapPrismaError(fkErr);
    expect(mappedFk?.statusCode).toBe(400);
    expect(mappedFk?.code).toBe('BAD_REQUEST');
  });

  it('mengembalikan null untuk error bukan PrismaClientKnownRequestError', () => {
    expect(mapPrismaError(new Error('Random failure'))).toBeNull();
  });
});
