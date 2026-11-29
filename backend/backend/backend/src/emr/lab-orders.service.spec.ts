import { describe, it, expect, beforeEach, vi } from 'vitest';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { LabOrdersService } from './lab-orders.service';

const ID = '11111111-1111-1111-1111-111111111111';

describe('LabOrdersService (FR-EMR-005 / FR-EMR-006)', () => {
  let service: LabOrdersService;
  let repo: any;

  beforeEach(() => {
    repo = {
      find: vi.fn(async () => []),
      findOne: vi.fn(),
      create: vi.fn((x: any) => ({ ...x })),
      save: vi.fn(async (x: any) => ({ id: ID, ...x })),
    };
    // dataSource with no patients table: the list must still work
    const dataSource = { getRepository: vi.fn(() => { throw new Error('no table'); }) };
    service = new LabOrdersService(repo, dataSource as any);
  });

  it('creates an order in the Sent status, recording who made it', async () => {
    await service.create({ patientId: 'p1', labName: ' Smile Lab ', specifications: ' Zirconia crown, A2 ', cost: 120, toothNumber: 16 }, 'u1');
    expect(repo.create).toHaveBeenCalledWith({
      patientId: 'p1', labName: 'Smile Lab', specifications: 'Zirconia crown, A2', cost: 120, toothNumber: 16, status: 'Sent', createdBy: 'u1',
    });
  });

  it('moves Sent -> In Progress -> Received and stamps the receipt time', async () => {
    repo.findOne.mockResolvedValue({ id: ID, status: 'Sent' });
    const mid = await service.advance(ID, 'In Progress');
    expect(mid.status).toBe('In Progress');

    repo.findOne.mockResolvedValue({ id: ID, status: 'In Progress', receivedAt: null });
    const done = await service.advance(ID, 'Received');
    expect(done.status).toBe('Received');
    expect(done.receivedAt).toBeInstanceOf(Date);
  });

  it('refuses to skip a step, go backwards or touch a received case', async () => {
    repo.findOne.mockResolvedValue({ id: ID, status: 'Sent' });
    await expect(service.advance(ID, 'Received')).rejects.toThrow(/can only move to "In Progress"/);
    repo.findOne.mockResolvedValue({ id: ID, status: 'In Progress' });
    await expect(service.advance(ID, 'In Progress')).rejects.toThrow(BadRequestException);
    repo.findOne.mockResolvedValue({ id: ID, status: 'Received' });
    await expect(service.advance(ID, 'Received')).rejects.toThrow(/already been received/);
  });

  it('404s for an unknown or malformed id', async () => {
    await expect(service.advance('nope', 'In Progress')).rejects.toThrow(NotFoundException);
    repo.findOne.mockResolvedValue(null);
    await expect(service.updateCost(ID, 10)).rejects.toThrow(NotFoundException);
  });

  it('updates the cost (cost tracking)', async () => {
    repo.findOne.mockResolvedValue({ id: ID, status: 'Sent', cost: 100 });
    const updated = await service.updateCost(ID, 135.5);
    expect(updated.cost).toBe(135.5);
  });

  it('lists newest first and still works when patient names cannot be looked up', async () => {
    repo.find.mockResolvedValue([{ id: ID, patientId: ID, cost: '120.00', status: 'Sent' }]);
    const rows = await service.list({ status: 'Sent' });
    expect(repo.find).toHaveBeenCalledWith({ where: { status: 'Sent' }, order: { createdAt: 'DESC' } });
    expect(rows[0]).toMatchObject({ cost: 120, patientName: null });
  });
});
