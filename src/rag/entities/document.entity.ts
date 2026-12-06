import {
  Column,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { Chunk } from './chunk.entity';

export enum Source {
  Confluence = 'confluence',
}

@Entity()
@Unique('document_external_id_source_idx', ['source', 'externalId'])
export class Document {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  externalId: string;

  @Column({ type: 'enum', enum: Source })
  source: Source;

  @Column()
  title: string;

  @Column()
  url: string;

  @Column({ type: 'timestamptz' })
  updatedAt: Date;

  @Column()
  hash: string;

  @OneToMany(() => Chunk, (chunk) => chunk.document, {
    onDelete: 'CASCADE',
  })
  chunks: Chunk[];
}
