import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { Source } from './document.entity';

export enum TaskStatus {
  Pending = 'pending',
  Success = 'success',
  Error = 'error',
  Terminate = 'terminate',
}

@Entity()
export class TaskQueue {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'enum', enum: Source })
  source: Source;

  @Column()
  url: string;

  @Column({ type: 'enum', enum: TaskStatus })
  status: TaskStatus;

  @Column({ type: 'timestamptz' })
  createdAt: Date;

  @Column({ type: 'timestamptz', nullable: true })
  claimedAt: Date | undefined;

  @Column({ type: 'int', default: 0 })
  attempts: number;

  @Column({ type: 'timestamptz', nullable: true })
  finishedAt: Date | undefined;

  @Column({ nullable: true })
  error?: string;
}
