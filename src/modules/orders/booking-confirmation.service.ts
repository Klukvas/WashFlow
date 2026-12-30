import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { resolveBookingSettings } from '../../common/utils/booking-settings.util';
import { confirmationDeadline } from '../../common/utils/confirmation-deadline.util';
import { OrdersService } from './orders.service';

const TIMEOUT_REASON = 'Auto-cancelled: confirmation timeout';

export type ConfirmationTimeoutResult =
  | { outcome: 'cancelled' }
  | { outcome: 'skipped' }
  | { outcome: 'postponed'; deadline: Date };

interface PendingBooking {
  branchId: string;
  scheduledStart: Date;
  updatedAt: Date;
  branch: { timezone: string };
}

@Injectable()
export class BookingConfirmationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ordersService: OrdersService,
  ) {}

  /** Null when the order is not pending or must not be auto-cancelled. */
  async getDeadline(tenantId: string, orderId: string): Promise<Date | null> {
    const order = await this.findPending(tenantId, orderId);
    return order ? this.resolveDeadline(tenantId, order) : null;
  }

  async handleTimeout(
    tenantId: string,
    orderId: string,
  ): Promise<ConfirmationTimeoutResult> {
    const order = await this.findPending(tenantId, orderId);
    if (!order) return { outcome: 'skipped' };

    const deadline = await this.resolveDeadline(tenantId, order);
    const now = new Date();
    // Once the booking has started the client may already be on site.
    if (!deadline || order.scheduledStart <= now) return { outcome: 'skipped' };
    if (deadline > now) return { outcome: 'postponed', deadline };

    await this.ordersService.updateStatus(
      tenantId,
      orderId,
      { status: 'CANCELLED', cancellationReason: TIMEOUT_REASON },
      null,
      null,
      { status: 'BOOKED_PENDING_CONFIRMATION', updatedAt: order.updatedAt },
    );
    return { outcome: 'cancelled' };
  }

  private findPending(tenantId: string, orderId: string) {
    return this.prisma.order.findFirst({
      where: {
        id: orderId,
        tenantId,
        deletedAt: null,
        status: 'BOOKED_PENDING_CONFIRMATION',
      },
      select: {
        branchId: true,
        scheduledStart: true,
        updatedAt: true,
        branch: { select: { timezone: true } },
      },
    });
  }

  private async resolveDeadline(
    tenantId: string,
    order: PendingBooking,
  ): Promise<Date | null> {
    const settings = await resolveBookingSettings(
      this.prisma,
      tenantId,
      order.branchId,
    );
    // Creation and rescheduling both touch updatedAt, so each restarts the timeout.
    return confirmationDeadline({
      from: order.updatedAt,
      scheduledStart: order.scheduledStart,
      timezone: order.branch.timezone,
      workingHoursStart: settings.workingHoursStart,
      workingHoursEnd: settings.workingHoursEnd,
      workingDays: settings.workingDays,
    });
  }
}
