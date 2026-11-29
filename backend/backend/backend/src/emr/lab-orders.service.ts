import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, FindOptionsWhere, Repository } from 'typeorm';
import { LabOrder } from './entities/lab-order.entity';

/** The only legal moves. A case cannot skip a step or go backwards. */
export const NEXT_STATUS: Record<string, string | undefined> = {
  Sent: 'In Progress',
  'In Progress': 'Received',
  Received: undefined,
};

@Injectable()
export class LabOrdersService {
  constructor(
    @InjectRepository(LabOrder) private readonly repo: Repository<LabOrder>,
    private readonly dataSource: DataSource,
  ) {}

  /** Newest first, with the patient's name when it can be found. */
  async list(filter: { status?: string; patientId?: string } = {}) {
    const where: FindOptionsWhere<LabOrder> = {};
    if (filter.status) where.status = filter.status;
    if (filter.patientId) where.patientId = filter.patientId;
    const orders = await this.repo.find({ where, order: { createdAt: 'DESC' } });
    const names = await this.patientNames(orders.map((o) => o.patientId));
    return orders.map((o) => ({ ...o, cost: Number(o.cost), patientName: names.get(o.patientId) ?? null }));
  }

  create(dto: { patientId: string; labName: string; specifications: string; cost: number; toothNumber?: number }, userId: string) {
    return this.repo.save(
      this.repo.create({
        patientId: dto.patientId,
        labName: dto.labName.trim(),
        specifications: dto.specifications.trim(),
        cost: dto.cost,
        toothNumber: dto.toothNumber ?? null,
        status: 'Sent',
        createdBy: userId,
      }),
    );
  }

  async advance(id: string, status: string) {
    const order = await this.mustFind(id);
    if (NEXT_STATUS[order.status] !== status) {
      throw new BadRequestException(
        order.status === 'Received'
          ? 'This case has already been received'
          : `A case that is "${order.status}" can only move to "${NEXT_STATUS[order.status]}"`,
      );
    }
    order.status = status;
    if (status === 'Received') order.receivedAt = new Date();
    return this.repo.save(order);
  }

  async updateCost(id: string, cost: number) {
    const order = await this.mustFind(id);
    order.cost = cost;
    return this.repo.save(order);
  }

  private async mustFind(id: string) {
    if (!/^[0-9a-f-]{36}$/i.test(id)) throw new NotFoundException('Lab order not found');
    const order = await this.repo.findOne({ where: { id } });
    if (!order) throw new NotFoundException('Lab order not found');
    return order;
  }

  /** Best effort: show names instead of ids, but never fail the list because of it. */
  private async patientNames(ids: string[]): Promise<Map<string, string>> {
    const out = new Map<string, string>();
    const unique = [...new Set(ids)].filter((i) => /^[0-9a-f-]{36}$/i.test(i));
    if (unique.length === 0) return out;
    try {
      const rows: any[] = await this.dataSource
        .getRepository('patients')
        .createQueryBuilder('p')
        .where('p.id IN (:...ids)', { ids: unique })
        .getMany();
      for (const p of rows) {
        const name = p.fullName ?? [p.firstName, p.lastName].filter(Boolean).join(' ');
        if (name) out.set(p.id, name);
      }
    } catch {
      /* names are a convenience only */
    }
    return out;
  }
}
