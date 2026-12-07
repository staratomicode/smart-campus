import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { IsEmail, IsEnum, IsOptional, IsString, MinLength } from 'class-validator';

export class RegisterDto {
  @ApiProperty({ example: 'mahasiswa@smartcampus.ac.id' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'Password123!' })
  @IsString()
  @MinLength(6)
  password: string;

  @ApiProperty({ example: 'Ahmad Fauzi' })
  @IsString()
  fullName: string;

  @ApiPropertyOptional({ enum: UserRole, default: UserRole.STUDENT })
  @IsOptional()
  @IsEnum(UserRole)
  role?: UserRole;

  @ApiPropertyOptional({ example: '220101099' })
  @IsOptional()
  @IsString()
  nimOrNip?: string;

  @ApiPropertyOptional({ example: 'Teknik Informatika' })
  @IsOptional()
  @IsString()
  department?: string;
}

export class LoginDto {
  @ApiProperty({ example: 'budi.santoso@smartcampus.ac.id' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'Password123!' })
  @IsString()
  password: string;
}
