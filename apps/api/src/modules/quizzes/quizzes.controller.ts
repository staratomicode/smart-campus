import { Body, Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { AuthUser, CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import {
  CheckQuestionAnswerDto,
  CreateQuizDto,
  FiftyFiftyDto,
  HostQuizControlDto,
  SubmitQuizDto,
} from './dto/quizzes.dto';
import { QuizzesService } from './quizzes.service';

@ApiTags('Quizzes')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('quizzes')
export class QuizzesController {
  constructor(private readonly quizzesService: QuizzesService) {}

  @Get()
  @ApiOperation({ summary: 'Daftar kuis interaktif dan arena battle' })
  @ApiQuery({ name: 'courseId', required: false })
  listQuizzes(@Query('courseId') courseId?: string) {
    return this.quizzesService.listQuizzes(courseId);
  }

  @Get('join/:pin')
  @ApiOperation({ summary: 'Gabung ke kuis Wayground menggunakan Join PIN 6-digit' })
  findByJoinPin(@Param('pin') pin: string, @CurrentUser() user: AuthUser) {
    return this.quizzesService.findByJoinPin(pin, user?.role);
  }

  @Post()
  @Roles(UserRole.LECTURER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Buat kuis baru (mendukung tipe soal Wayground, Power-Ups, Redemption)' })
  createQuiz(@Body() dto: CreateQuizDto) {
    return this.quizzesService.createQuiz(dto);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Ambil detail kuis beserta daftar pertanyaan' })
  getQuiz(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.quizzesService.getQuiz(id, user?.role);
  }

  @Post(':id/check-answer')
  @ApiOperation({
    summary: 'Validasi jawaban per soal secara server-side (tanpa mengekspos kunci di awal)',
  })
  checkAnswer(@Param('id') id: string, @Body() dto: CheckQuestionAnswerDto) {
    return this.quizzesService.checkSingleAnswer(id, dto);
  }

  @Post(':id/fifty-fifty')
  @ApiOperation({ summary: 'Ambil daftar opsi salah yang dieliminasi Power-Up 50-50' })
  getFiftyFifty(@Param('id') id: string, @Body() dto: FiftyFiftyDto) {
    return this.quizzesService.getFiftyFiftyOptions(id, dto.questionId);
  }

  @Post(':id/host')
  @Roles(UserRole.LECTURER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Buka/perbarui panel Host Live Dosen (Instructor-Paced vs Student-Paced)' })
  startOrUpdateHost(@Param('id') id: string, @Body() dto: HostQuizControlDto) {
    return this.quizzesService.startOrUpdateHost(id, dto.pacingMode);
  }

  @Get(':id/live-matrix')
  @Roles(UserRole.LECTURER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Matriks live jawaban mahasiswa per soal pada sesi Wayground' })
  getLiveMatrix(@Param('id') id: string) {
    return this.quizzesService.getLiveMatrix(id);
  }

  @Post(':id/submit')
  @ApiOperation({ summary: 'Kirim jawaban kuis (termasuk bonus speed/power-up/redemption) & klaim XP' })
  submitQuiz(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: SubmitQuizDto,
  ) {
    return this.quizzesService.submitQuiz(id, user.id, dto);
  }

  @Get(':id/analytics')
  @ApiOperation({ summary: 'Statistik otomatis & soal yang paling banyak dijawab salah' })
  getAnalytics(@Param('id') id: string) {
    return this.quizzesService.getAnalytics(id);
  }
}
