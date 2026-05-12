import { IsNotEmpty, IsString, IsOptional, IsEnum, IsDateString } from 'class-validator';

export class CreateApplicationDto {
  @IsNotEmpty({ message: 'Tên công ty không được để trống' })
  @IsString()
  companyName: string;

  @IsNotEmpty({ message: 'Vị trí ứng tuyển không được để trống' })
  @IsString()
  position: string;

  @IsOptional()
  @IsString()
  jobLink?: string;

  @IsOptional()
  @IsString()
  salaryRange?: string;

  @IsOptional()
  @IsEnum(['applied', 'interviewing', 'rejected', 'offer'])
  status?: string;

  @IsOptional()
  @IsDateString()
  appliedDate?: string;

  @IsOptional()
  @IsDateString()
  followUpDate?: string;

  @IsString()
  @IsOptional()
  notes?: string;

  @IsString({ each: true })
  @IsOptional()
  tags?: string[];
}
