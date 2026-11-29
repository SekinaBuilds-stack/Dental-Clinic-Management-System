import { IsIn, IsInt, IsNotEmpty, IsNumber, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export const LAB_STATUSES = ['Sent', 'In Progress', 'Received'] as const;

export class CreateLabOrderDto {
  @IsString()
  @IsNotEmpty({ message: 'Choose a patient' })
  patientId: string;

  @IsString()
  @IsNotEmpty({ message: 'Enter the laboratory name' })
  @MaxLength(120)
  labName: string;

  @IsString()
  @IsNotEmpty({ message: 'Describe the case (type of work, shade, material)' })
  @MaxLength(2000)
  specifications: string;

  @IsNumber({}, { message: 'Cost must be a number' })
  @Min(0, { message: 'Cost cannot be negative' })
  cost: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(99)
  toothNumber?: number;
}

export class UpdateLabStatusDto {
  @IsIn(['In Progress', 'Received'], { message: 'status must be "In Progress" or "Received"' })
  status: 'In Progress' | 'Received';
}

export class UpdateLabCostDto {
  @IsNumber({}, { message: 'Cost must be a number' })
  @Min(0, { message: 'Cost cannot be negative' })
  cost: number;
}
