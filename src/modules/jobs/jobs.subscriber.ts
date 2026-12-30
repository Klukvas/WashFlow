import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { NotificationProducer } from './producers/notification.producer';
import { AnalyticsProducer } from './producers/analytics.producer';
import { BookingConfirmationProducer } from './producers/booking-confirmation.producer';
import { BookingConfirmationService } from '../orders/booking-confirmation.service';
import { EventType } from '../../common/events/event-types';
import { DomainEvent } from '../../common/events/domain-event';

@Injectable()
export class JobsSubscriber {
  constructor(
    private readonly notificationProducer: NotificationProducer,
    private readonly analyticsProducer: AnalyticsProducer,
    private readonly bookingProducer: BookingConfirmationProducer,
    private readonly bookingConfirmation: BookingConfirmationService,
  ) {}

  @OnEvent(EventType.ORDER_CREATED)
  async onOrderCreated(event: DomainEvent) {
    await this.notificationProducer.sendOrderConfirmation(
      event.payload.id as string,
      event.tenantId,
    );

    await this.analyticsProducer.recordOrderCreated(
      event.tenantId,
      event.payload,
    );

    if (event.payload.source === 'WEB') {
      await this.scheduleConfirmationTimeout(
        event.payload.id as string,
        event.tenantId,
      );
    }
  }

  @OnEvent(EventType.ORDER_RESCHEDULED)
  async onOrderRescheduled(event: DomainEvent) {
    await this.scheduleConfirmationTimeout(
      event.payload.orderId as string,
      event.tenantId,
    );
  }

  @OnEvent(EventType.ORDER_STATUS_CHANGED)
  async onOrderStatusChanged(event: DomainEvent) {
    await this.notificationProducer.sendStatusUpdate(
      event.payload.orderId as string,
      event.tenantId,
    );
  }

  private async scheduleConfirmationTimeout(orderId: string, tenantId: string) {
    const deadline = await this.bookingConfirmation.getDeadline(
      tenantId,
      orderId,
    );
    if (!deadline) return;

    await this.bookingProducer.scheduleConfirmationTimeout(
      orderId,
      tenantId,
      deadline,
    );
  }
}
