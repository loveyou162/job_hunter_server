import { IsEnum, IsInt, IsNotEmpty, IsOptional, IsString, IsDateString } from 'class-validator';
import type { InterviewType, InterviewResult } from '../schemas/application.schema';

export class AddInterviewDto {
  @IsInt()
  @IsNotEmpty()
  round: number;

  @IsDateString()
  @IsNotEmpty()
  date: string;

  @IsEnum(['online', 'offline'])
  @IsOptional()
  type?: InterviewType;

  @IsString()
  @IsOptional()
  locationOrLink?: string;

  @IsString()
  @IsOptional()
  notes?: string;

  @IsEnum(['pending', 'passed', 'failed'])
  @IsOptional()
  result?: InterviewResult;
}
