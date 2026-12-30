import { Test, TestingModule } from '@nestjs/testing';
import { BookingConfirmationProcessor } from './booking-confirmation.processor';
import { BookingConfirmationService } from '../../orders/booking-confirmation.service';
import { BookingConfirmationProducer } from '../producers/booking-confirmation.producer';
import { Job } from 'bullmq';

function makeJob(name: string, data: Record<string, unknown>): Job {
  return { name, data } as unknown as Job;
}

describe('BookingConfirmationProcessor', () => {
  let processor: BookingConfirmationProcessor;
  let bookingConfirmation: { handleTimeout: jest.Mock };
  let producer: { scheduleConfirmationTimeout: jest.Mock };

  beforeEach(async () => {
    bookingConfirmation = { handleTimeout: jest.fn() };
    producer = {
      scheduleConfirmationTimeout: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BookingConfirmationProcessor,
        {
          provide: BookingConfirmationService,
          useValue: bookingConfirmation,
        },
        { provide: BookingConfirmationProducer, useValue: producer },
      ],
    }).compile();

    processor = module.get<BookingConfirmationProcessor>(
      BookingConfirmationProcessor,
    );
  });

  const jobData = { orderId: 'order-1', tenantId: 'tenant-1' };

  describe('process — confirmation-timeout', () => {
    it('logs when outcome is cancelled', async () => {
      bookingConfirmation.handleTimeout.mockResolvedValue({
        outcome: 'cancelled',
      });

      await processor.process(makeJob('confirmation-timeout', jobData));

      expect(bookingConfirmation.handleTimeout).toHaveBeenCalledWith(
        'tenant-1',
        'order-1',
      );
      expect(producer.scheduleConfirmationTimeout).not.toHaveBeenCalled();
    });

    it('reschedules when outcome is postponed', async () => {
      const deadline = new Date('2027-01-12T06:30:00Z');
      bookingConfirmation.handleTimeout.mockResolvedValue({
        outcome: 'postponed',
        deadline,
      });

      await processor.process(makeJob('confirmation-timeout', jobData));

      expect(producer.scheduleConfirmationTimeout).toHaveBeenCalledWith(
        'order-1',
        'tenant-1',
        deadline,
      );
    });

    it('does nothing when outcome is skipped', async () => {
      bookingConfirmation.handleTimeout.mockResolvedValue({
        outcome: 'skipped',
      });

      await processor.process(makeJob('confirmation-timeout', jobData));

      expect(producer.scheduleConfirmationTimeout).not.toHaveBeenCalled();
    });

    it('propagates errors from handleTimeout', async () => {
      bookingConfirmation.handleTimeout.mockRejectedValue(
        new Error('Order was changed by another request'),
      );

      await expect(
        processor.process(makeJob('confirmation-timeout', jobData)),
      ).rejects.toThrow('Order was changed by another request');
    });
  });

  describe('process — unknown job name', () => {
    it('should resolve without error for unrecognised job names', async () => {
      await expect(
        processor.process(makeJob('unknown-job', { tenantId: 'tenant-1' })),
      ).resolves.toBeUndefined();
      expect(bookingConfirmation.handleTimeout).not.toHaveBeenCalled();
    });
  });
});
