import { Column, Entity, PrimaryGeneratedColumn, Unique } from 'typeorm';
import { Source } from './document.entity';

@Entity()
@Unique('extractor_type_idx', ['type'])
export class ExtractorSettings {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'enum', enum: Source })
  type: Source;

  @Column({ type: 'jsonb' })
  settings: Record<string, any>;
}
