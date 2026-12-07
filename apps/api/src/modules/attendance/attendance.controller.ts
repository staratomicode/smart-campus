import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { AuthUser, CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { AttendanceService } from './attendance.service';
import { CheckInDto, CreateAttendanceSessionDto } from './dto/attendance.dto';

@ApiTags('Attendance')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('attendance')
export class AttendanceController {
  constructor(private readonly attendanceService: AttendanceService) {}

  @Post('sessions')
  @Roles(UserRole.LECTURER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Buka sesi absensi real-time baru (QR dinamis + GPS geofencing)' })
  createSession(@CurrentUser() user: AuthUser, @Body() dto: CreateAttendanceSessionDto) {
    return this.attendanceService.createSession(user.id, dto, user.role);
  }

  @Get('sessions/active')
  @ApiOperation({ summary: 'Daftar sesi absensi yang sedang aktif' })
  getActiveSessions(@CurrentUser() user: AuthUser) {
    return this.attendanceService.getActiveSessions(user.id, user.role);
  }

  @Get('sessions/:id/qr')
  @Roles(UserRole.LECTURER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Ambil token QR dinamis terbaru yang berotasi tiap 10-15 detik' })
  getDynamicQr(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.attendanceService.getDynamicQr(id, user);
  }

  @Get('sessions/:id/live')
  @Roles(UserRole.LECTURER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Live dashboard rekap kehadiran sesi absensi' })
  getLiveDashboard(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.attendanceService.getLiveDashboard(id, user);
  }

  @Post('sessions/:id/close')
  @Roles(UserRole.LECTURER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Tutup sesi absensi' })
  closeSession(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.attendanceService.closeSession(id, user);
  }

  @Post('check-in')
  @ApiOperation({ summary: 'Check-in mahasiswa (validasi QR dinamis, GPS geofencing, & opsional wajah)' })
  checkIn(@CurrentUser() user: AuthUser, @Body() dto: CheckInDto) {
    return this.attendanceService.checkIn(user.id, dto);
  }

  @Get('my-history')
  @ApiOperation({ summary: 'Riwayat dan statistik kehadiran mahasiswa' })
  getMyHistory(@CurrentUser() user: AuthUser) {
    return this.attendanceService.getMyHistory(user.id);
  }
}
