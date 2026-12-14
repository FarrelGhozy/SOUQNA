import { t } from 'elysia';

export const uploadFileSchema = {
  body: t.Object({
    folder: t.String(),
    file: t.File(),
  }),
};
