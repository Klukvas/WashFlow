import { Injectable } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';

@Injectable()
export class BookingConfirmationProducer {
  constructor(
    @InjectQueue('booking-confirmations') private readonly queue: Queue,
  ) {}

  async scheduleConfirmationTimeout(
    orderId: string,
    tenantId: string,
    deadline: Date,
  ) {
    await this.queue.add(
      'confirmation-timeout',
      { orderId, tenantId },
      {
        delay: Math.max(0, deadline.getTime() - Date.now()),
        attempts: 3,
        backoff: { type: 'exponential', delay: 5000 },
        removeOnComplete: 100,
        removeOnFail: 500,
      },
    );
  }
}
