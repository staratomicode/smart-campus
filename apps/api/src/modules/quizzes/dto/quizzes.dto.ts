import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { QuestionType, QuizMode } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';

export class CreateQuestionDto {
  @ApiProperty({ enum: QuestionType })
  @IsEnum(QuestionType)
  type: QuestionType;

  @ApiProperty()
  @IsString()
  prompt: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  options?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  correctAnswer?: string;

  @ApiPropertyOptional({ default: 100 })
  @IsOptional()
  @IsInt()
  points?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  explanation?: string;
}

export class CreateQuizDto {
  @ApiProperty()
  @IsString()
  courseId: string;

  @ApiProperty()
  @IsString()
  title: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ enum: QuizMode, default: QuizMode.LIVE })
  @IsOptional()
  @IsEnum(QuizMode)
  mode?: QuizMode;

  @ApiPropertyOptional({ enum: ['STUDENT_PACED', 'INSTRUCTOR_PACED'], default: 'STUDENT_PACED' })
  @IsOptional()
  @IsIn(['STUDENT_PACED', 'INSTRUCTOR_PACED'])
  pacingMode?: 'STUDENT_PACED' | 'INSTRUCTOR_PACED';

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  enablePowerUps?: boolean;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  enableRedemption?: boolean;

  @ApiPropertyOptional({ default: 20 })
  @IsOptional()
  @IsInt()
  @Min(5)
  durationPerQ?: number;

  @ApiPropertyOptional({ default: 100 })
  @IsOptional()
  @IsInt()
  xpReward?: number;

  @ApiProperty({ type: [CreateQuestionDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateQuestionDto)
  questions: CreateQuestionDto[];
}

export class SubmitQuizDto {
  @ApiProperty({
    description: 'Mapping questionId -> answer string',
    example: { q1: 'Benar' },
  })
  @IsObject()
  answers: Record<string, string>;

  @ApiPropertyOptional({ default: 30 })
  @IsOptional()
  @IsInt()
  timeSpentSec?: number;

  @ApiPropertyOptional({ default: 0, description: 'Speed + Streak + Power-Up bonus score' })
  @IsOptional()
  @IsInt()
  @Min(0)
  bonusScore?: number;

  @ApiPropertyOptional({ default: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  maxStreak?: number;

  @ApiPropertyOptional({ default: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  redeemedCount?: number;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  powerUpsUsed?: string[];
}

export class HostQuizControlDto {
  @ApiPropertyOptional({ enum: ['STUDENT_PACED', 'INSTRUCTOR_PACED'] })
  @IsOptional()
  @IsIn(['STUDENT_PACED', 'INSTRUCTOR_PACED'])
  pacingMode?: 'STUDENT_PACED' | 'INSTRUCTOR_PACED';
}

export class CheckQuestionAnswerDto {
  @ApiProperty()
  @IsString()
  questionId: string;

  @ApiProperty()
  @IsString()
  answer: string;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  immunityArmed?: boolean;
}

export class FiftyFiftyDto {
  @ApiProperty()
  @IsString()
  questionId: string;
}
