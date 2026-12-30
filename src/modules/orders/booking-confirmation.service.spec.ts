import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { BookingConfirmationService } from './booking-confirmation.service';
import { OrdersService } from './orders.service';

const TENANT_ID = 'tenant-1';
const ORDER_ID = 'order-1';
const BRANCH_ID = 'branch-1';

describe('BookingConfirmationService', () => {
  let service: BookingConfirmationService;
  let prisma: {
    order: { findFirst: jest.Mock };
    bookingSettings: { findUnique: jest.Mock; findFirst: jest.Mock };
  };
  let ordersService: { updateStatus: jest.Mock };

  const pendingOrder = {
    branchId: BRANCH_ID,
    scheduledStart: new Date('2027-01-12T10:00:00Z'),
    updatedAt: new Date('2027-01-11T20:00:00Z'),
    branch: { timezone: 'Europe/Kyiv' },
  };

  beforeEach(async () => {
    prisma = {
      order: { findFirst: jest.fn() },
      bookingSettings: {
        findUnique: jest.fn().mockResolvedValue(null),
        findFirst: jest.fn().mockResolvedValue(null),
      },
    };
    ordersService = { updateStatus: jest.fn().mockResolvedValue(undefined) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BookingConfirmationService,
        { provide: PrismaService, useValue: prisma },
        { provide: OrdersService, useValue: ordersService },
      ],
    }).compile();

    service = module.get(BookingConfirmationService);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('night booking, before deadline → postponed', async () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2027-01-11T20:30:00Z'));
    prisma.order.findFirst.mockResolvedValue(pendingOrder);

    const result = await service.handleTimeout(TENANT_ID, ORDER_ID);

    expect(result).toEqual({
      outcome: 'postponed',
      deadline: new Date('2027-01-12T06:30:00.000Z'),
    });
    expect(ordersService.updateStatus).not.toHaveBeenCalled();
  });

  it('night booking, at deadline → cancelled', async () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2027-01-12T06:30:00Z'));
    prisma.order.findFirst.mockResolvedValue(pendingOrder);

    const result = await service.handleTimeout(TENANT_ID, ORDER_ID);

    expect(result).toEqual({ outcome: 'cancelled' });
    expect(ordersService.updateStatus).toHaveBeenCalledWith(
      TENANT_ID,
      ORDER_ID,
      {
        status: 'CANCELLED',
        cancellationReason: 'Auto-cancelled: confirmation timeout',
      },
      null,
      null,
      {
        status: 'BOOKED_PENDING_CONFIRMATION',
        updatedAt: pendingOrder.updatedAt,
      },
    );
  });

  it('findFirst null → skipped', async () => {
    prisma.order.findFirst.mockResolvedValue(null);

    expect(await service.handleTimeout(TENANT_ID, ORDER_ID)).toEqual({
      outcome: 'skipped',
    });
    expect(ordersService.updateStatus).not.toHaveBeenCalled();
  });

  it('reschedule restarts timeout → postponed with new deadline', async () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2027-01-11T10:30:00Z'));
    prisma.order.findFirst.mockResolvedValue({
      ...pendingOrder,
      updatedAt: new Date('2027-01-11T10:20:00Z'),
    });

    const result = await service.handleTimeout(TENANT_ID, ORDER_ID);

    expect(result).toEqual({
      outcome: 'postponed',
      deadline: new Date('2027-01-11T10:50:00.000Z'),
    });
  });

  it('retry after cancel: first run cancels, second skipped — updateStatus once', async () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2027-01-12T06:30:00Z'));
    prisma.order.findFirst.mockImplementation(() => {
      if (ordersService.updateStatus.mock.calls.length > 0) {
        return Promise.resolve(null);
      }
      return Promise.resolve(pendingOrder);
    });

    await service.handleTimeout(TENANT_ID, ORDER_ID);
    await service.handleTimeout(TENANT_ID, ORDER_ID);

    expect(ordersService.updateStatus).toHaveBeenCalledTimes(1);
  });

  it('past scheduledStart → skipped', async () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2027-01-12T11:00:00Z'));
    prisma.order.findFirst.mockResolvedValue(pendingOrder);

    expect(await service.handleTimeout(TENANT_ID, ORDER_ID)).toEqual({
      outcome: 'skipped',
    });
    expect(ordersService.updateStatus).not.toHaveBeenCalled();
  });

  it('updateStatus ConflictException propagates', async () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2027-01-12T06:30:00Z'));
    prisma.order.findFirst.mockResolvedValue(pendingOrder);
    ordersService.updateStatus.mockRejectedValue(
      new ConflictException('Order was changed by another request'),
    );

    await expect(service.handleTimeout(TENANT_ID, ORDER_ID)).rejects.toThrow(
      ConflictException,
    );
  });

  it('findPending where clause', async () => {
    prisma.order.findFirst.mockResolvedValue(null);
    await service.handleTimeout(TENANT_ID, ORDER_ID);

    expect(prisma.order.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: ORDER_ID,
          tenantId: TENANT_ID,
          deletedAt: null,
          status: 'BOOKED_PENDING_CONFIRMATION',
        },
      }),
    );
  });

  it('getDeadline returns deadline or null', async () => {
    prisma.order.findFirst.mockResolvedValue(pendingOrder);
    await expect(service.getDeadline(TENANT_ID, ORDER_ID)).resolves.toEqual(
      new Date('2027-01-12T06:30:00.000Z'),
    );

    prisma.order.findFirst.mockResolvedValue(null);
    await expect(service.getDeadline(TENANT_ID, ORDER_ID)).resolves.toBeNull();
  });
});
