import { createHelper } from './runtime.mjs';
import { reviewDelivery, verifyNumericPrecision } from './review.mjs';

export const run = createHelper(import.meta.url, 'field-delivery', reviewDelivery, {
  verifyInputText: verifyNumericPrecision
});
