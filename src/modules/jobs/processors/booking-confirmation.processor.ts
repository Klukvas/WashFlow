import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { BookingConfirmationService } from '../../orders/booking-confirmation.service';
import { BookingConfirmationProducer } from '../producers/booking-confirmation.producer';

interface BookingConfirmationJobData {
  orderId: string;
  tenantId: string;
}

@Processor('booking-confirmations')
export class BookingConfirmationProcessor extends WorkerHost {
  private readonly logger = new Logger(BookingConfirmationProcessor.name);

  constructor(
    private readonly bookingConfirmation: BookingConfirmationService,
    private readonly producer: BookingConfirmationProducer,
  ) {
    super();
  }

  async process(job: Job<BookingConfirmationJobData>): Promise<void> {
    if (job.name === 'confirmation-timeout') {
      await this.handleConfirmationTimeout(job.data);
    }
  }

  private async handleConfirmationTimeout(data: {
    orderId: string;
    tenantId: string;
  }) {
    const result = await this.bookingConfirmation.handleTimeout(
      data.tenantId,
      data.orderId,
    );

    if (result.outcome === 'postponed') {
      await this.producer.scheduleConfirmationTimeout(
        data.orderId,
        data.tenantId,
        result.deadline,
      );
      return;
    }

    if (result.outcome === 'cancelled') {
      this.logger.log(
        `Auto-cancelled order ${data.orderId} due to confirmation timeout`,
      );
    }
  }
}
