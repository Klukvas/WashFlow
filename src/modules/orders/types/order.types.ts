import { OrderStatus } from '@prisma/client';

export const VALID_STATUS_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  BOOKED_PENDING_CONFIRMATION: ['BOOKED', 'CANCELLED', 'NO_SHOW'],
  BOOKED: ['IN_PROGRESS', 'CANCELLED', 'NO_SHOW'],
  IN_PROGRESS: ['COMPLETED', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: [],
  NO_SHOW: [],
};

/** Guards a status change against edits made after the caller read the order. */
export interface ExpectedOrderState {
  status: OrderStatus;
  updatedAt: Date;
}
