import { t } from 'elysia';

export const startConversationSchema = {
  body: t.Object({
    store_id: t.String(),
    buyer_id: t.Optional(t.String()),
  }),
};

export const conversationIdParamSchema = {
  params: t.Object({
    id: t.String(),
  }),
};

export const sendMessageSchema = {
  params: t.Object({
    id: t.String(),
  }),
  body: t.Object({
    body: t.String({ minLength: 1, maxLength: 2000 }),
  }),
};
