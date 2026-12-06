import { Source } from '../entities';
import { IsEnum, IsNotEmpty } from 'class-validator';

export class AddSettingsDto {
  @IsNotEmpty()
  @IsEnum(Source)
  public type: Source;

  @IsNotEmpty()
  public settings: Record<string, any>;
}
