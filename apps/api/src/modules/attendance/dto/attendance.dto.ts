import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsInt, IsNumber, IsOptional, IsString, Max, Min } from 'class-validator';

export class CreateAttendanceSessionDto {
  @ApiProperty()
  @IsString()
  courseId: string;

  @ApiProperty({ example: 'Pertemuan 7 — WebRTC & Live Streaming' })
  @IsString()
  title: string;

  @ApiPropertyOptional({ example: 'Lab Mobile R.302' })
  @IsOptional()
  @IsString()
  roomName?: string;

  @ApiProperty({ example: -6.2088 })
  @IsNumber()
  latitude: number;

  @ApiProperty({ example: 106.8456 })
  @IsNumber()
  longitude: number;

  @ApiPropertyOptional({ default: 50 })
  @IsOptional()
  @IsInt()
  @Min(15)
  @Max(250)
  radiusMeters?: number;

  @ApiPropertyOptional({ default: 15 })
  @IsOptional()
  @IsInt()
  @Min(10)
  @Max(60)
  rotationSeconds?: number;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  requireFaceVerify?: boolean;
}

export class CheckInDto {
  @ApiProperty()
  @IsString()
  sessionId: string;

  @ApiProperty({ description: 'Token QR dinamis atau payload JSON dari QR' })
  @IsString()
  qrToken: string;

  @ApiProperty({ example: -6.20885 })
  @IsNumber()
  latitude: number;

  @ApiProperty({ example: 106.84562 })
  @IsNumber()
  longitude: number;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  faceVerified?: boolean;
}
