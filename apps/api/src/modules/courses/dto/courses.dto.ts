import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { EnrollmentRole, MaterialType } from '@prisma/client';
import { IsEnum, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

export class CreateCourseDto {
  @ApiProperty({ example: 'IF405' })
  @IsString()
  code: string;

  @ApiProperty({ example: 'Pemrograman Sistem Terdistribusi' })
  @IsString()
  title: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ example: 'Lab Jaringan R.305' })
  @IsOptional()
  @IsString()
  roomName?: string;

  @ApiPropertyOptional({ example: 'Kamis' })
  @IsOptional()
  @IsString()
  scheduleDay?: string;

  @ApiPropertyOptional({ example: '09:00 - 11:30' })
  @IsOptional()
  @IsString()
  scheduleTime?: string;

  @ApiPropertyOptional({ default: 3 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(6)
  credits?: number;

  @ApiPropertyOptional({ example: '#2563EB' })
  @IsOptional()
  @IsString()
  colorHex?: string;
}

export class CreateInvitationDto {
  @ApiPropertyOptional({ enum: EnrollmentRole, default: EnrollmentRole.STUDENT })
  @IsOptional()
  @IsEnum(EnrollmentRole)
  role?: EnrollmentRole;

  @ApiPropertyOptional({ default: 168, description: 'Masa berlaku dalam jam' })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(720)
  expiresInHours?: number;

  @ApiPropertyOptional({ default: 100 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(500)
  maxUses?: number;
}

export class JoinCourseDto {
  @ApiProperty({ example: 'SEC2026' })
  @IsString()
  code: string;
}

export class CreateMaterialDto {
  @ApiProperty({ example: 'Slide Pertemuan 4' })
  @IsString()
  title: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ enum: MaterialType, default: MaterialType.PDF })
  @IsOptional()
  @IsEnum(MaterialType)
  type?: MaterialType;

  @ApiProperty({ example: 'https://smartcampus.ac.id/materials/week4.pdf' })
  @IsString()
  url: string;

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @IsInt()
  weekNumber?: number;
}
