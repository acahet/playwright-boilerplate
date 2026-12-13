import type { Route } from '@playwright/test';
import type { z } from 'zod';
import { HTTP_STATUS } from './api-constants';

/**
 * Fulfills a mocked route only after the payload passes the consumer Zod schema from
 * `src/models/`, so UI mocks cannot drift from the contract. Define consumer schemas with
 * `.passthrough()` so extra provider fields are tolerated while renamed, missing or mistyped
 * consumer fields throw here immediately.
 */
export async function fulfillWithContract<S extends z.ZodType>(
  route: Route,
  schema: S,
  payload: z.input<S>,
  status: number = HTTP_STATUS.Status200_Ok
): Promise<void> {
  const body = schema.parse(payload);
  await route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
}
