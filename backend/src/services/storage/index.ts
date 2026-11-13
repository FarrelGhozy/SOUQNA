import { env } from '../../config/env.js';
import { LocalStorageDriver } from './local.driver.js';
import { S3StorageDriver } from './s3.driver.js';
import type { IStorageService } from './storage.interface.js';

export * from './storage.interface.js';
export * from './local.driver.js';
export * from './s3.driver.js';

export const storageService: IStorageService =
  env.STORAGE_DRIVER === 's3' ? new S3StorageDriver() : new LocalStorageDriver();
