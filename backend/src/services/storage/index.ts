import { S3StorageDriver } from './s3.driver.js';
import type { IStorageService } from './storage.interface.js';

export * from './storage.interface.js';
export * from './s3.driver.js';

export const storageService: IStorageService = new S3StorageDriver();
