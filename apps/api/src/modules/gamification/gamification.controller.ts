import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { IsBoolean, IsInt, IsOptional, IsString } from 'class-validator';
import { AuthUser, CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { GamificationService } from './gamification.service';

class FinishBattleDto {
  @IsBoolean()
  won: boolean;

  @IsInt()
  score: number;

  @IsOptional()
  @IsString()
  courseId?: string;
}

@ApiTags('Gamification')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('gamification')
export class GamificationController {
  constructor(private readonly gamificationService: GamificationService) {}

  @Get('summary')
  @ApiOperation({ summary: 'Ringkasan XP, level, streak, dan badge pengguna' })
  getSummary(@CurrentUser() user: AuthUser) {
    return this.gamificationService.getSummary(user.id);
  }

  @Get('leaderboard')
  @ApiOperation({ summary: 'Papan peringkat global atau per mata kuliah' })
  @ApiQuery({ name: 'scope', required: false, enum: ['global', 'course'] })
  @ApiQuery({ name: 'courseId', required: false })
  getLeaderboard(
    @Query('scope') scope: 'global' | 'course' = 'global',
    @Query('courseId') courseId?: string,
  ) {
    return this.gamificationService.getLeaderboard(scope, courseId);
  }

  @Post('battle/finish')
  @ApiOperation({ summary: 'Catat hasil mini-game Battle Quiz 1v1 dan klaim XP' })
  finishBattle(@CurrentUser() user: AuthUser, @Body() dto: FinishBattleDto) {
    return this.gamificationService.finishBattle(user.id, dto.won, dto.score, dto.courseId);
  }
}
