import { t } from 'elysia';

export const updateProfileSchema = {
  body: t.Object({
    full_name: t.Optional(t.String({ minLength: 1 })),
    phone: t.Optional(t.String()),
    default_location: t.Optional(t.String()),
    avatar_url: t.Optional(t.String()),
  }),
};
