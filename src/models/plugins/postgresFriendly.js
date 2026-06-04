import { v4 as uuidv4 } from 'uuid';

/**
 * Schema conventions for a future Postgres migration:
 * - `_id` as UUID string (maps to `id UUID PRIMARY KEY`)
 * - `createdAt` / `updatedAt` timestamps
 * - Foreign keys as plain UUID strings (`userId`, `medicineId`)
 * - Money in integer minor units (`priceMinor`, `totalMinor`)
 * - Enums as VARCHAR with CHECK constraints
 */
export function postgresFriendlyPlugin(schema) {
  schema.add({
    _id: {
      type: String,
      default: () => uuidv4(),
    },
  });

  schema.set('_id', false);
  schema.set('id', false);
  schema.set('timestamps', true);
  schema.set('toJSON', {
    virtuals: true,
    transform(_doc, ret) {
      ret.id = ret._id;
      delete ret._id;
      delete ret.__v;
      if (ret.passwordHash) delete ret.passwordHash;
      return ret;
    },
  });
}
