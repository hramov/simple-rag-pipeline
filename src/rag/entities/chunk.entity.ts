import {
  Column,
  Entity,
  Index,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Document } from './document.entity';

@Entity()
@Index(['document', 'chunkIndex'], { unique: true })
export class Chunk {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'int4' })
  chunkIndex: number;

  @Column({ type: 'text' })
  text: string;

  @Column({ type: 'vector', length: 768 })
  vector: number[];

  @ManyToOne(() => Document, (document) => document.chunks)
  document: Document;
}
