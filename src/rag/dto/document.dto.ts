import { Source } from '../entities';
import { IsEnum, IsNotEmpty, IsUrl } from 'class-validator';

export class AddDocumentDto {
  @IsNotEmpty()
  @IsEnum(Source)
  public source: Source;

  @IsNotEmpty()
  @IsUrl()
  public url: string;
}
