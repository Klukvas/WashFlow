import { Test, TestingModule } from '@nestjs/testing';
import { getQueueToken } from '@nestjs/bullmq';
import { BookingConfirmationProducer } from './booking-confirmation.producer';

describe('BookingConfirmationProducer', () => {
  let producer: BookingConfirmationProducer;
  let queue: { add: jest.Mock };

  beforeEach(async () => {
    queue = { add: jest.fn().mockResolvedValue({ id: 'job-1' }) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BookingConfirmationProducer,
        {
          provide: getQueueToken('booking-confirmations'),
          useValue: queue,
        },
      ],
    }).compile();

    producer = module.get<BookingConfirmationProducer>(
      BookingConfirmationProducer,
    );
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe('scheduleConfirmationTimeout', () => {
    it('should add confirmation-timeout job with delay until deadline', async () => {
      jest.useFakeTimers();
      jest.setSystemTime(new Date('2027-01-11T10:00:00Z'));
      const deadline = new Date('2027-01-11T10:30:00Z');

      await producer.scheduleConfirmationTimeout(
        'order-1',
        'tenant-1',
        deadline,
      );

      expect(queue.add).toHaveBeenCalledWith(
        'confirmation-timeout',
        { orderId: 'order-1', tenantId: 'tenant-1' },
        expect.objectContaining({
          delay: 30 * 60_000,
          attempts: 3,
        }),
      );
    });

    it('should use delay 0 when deadline is in the past', async () => {
      jest.useFakeTimers();
      jest.setSystemTime(new Date('2027-01-11T11:00:00Z'));
      const deadline = new Date('2027-01-11T10:30:00Z');

      await producer.scheduleConfirmationTimeout(
        'order-2',
        'tenant-1',
        deadline,
      );

      expect(queue.add.mock.calls[0][2].delay).toBe(0);
    });
  });
});
