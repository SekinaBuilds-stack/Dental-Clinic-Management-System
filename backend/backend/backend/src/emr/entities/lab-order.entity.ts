import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, Index } from 'typeorm';

/** Dental laboratory work order. Status moves Sent -> In Progress -> Received. */
@Entity('lab_orders')
export class LabOrder {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index()
  @Column({ type: 'varchar' })
  patientId: string;

  @Column({ type: 'varchar' })
  labName: string;

  @Column({ type: 'text' })
  specifications: string;

  @Column({ type: 'decimal', precision: 10, scale: 2, default: 0 })
  cost: number;

  @Column({ type: 'int', nullable: true })
  toothNumber: number | null;

  @Column({ type: 'varchar', default: 'Sent' })
  status: string;

  /** who created the order */
  @Column({ type: 'varchar', nullable: true })
  createdBy: string | null;

  /** set when the status becomes Received */
  @Column({ type: 'timestamp', nullable: true })
  receivedAt: Date | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
