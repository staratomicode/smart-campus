import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { AuthUser, CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { CoursesService } from './courses.service';
import {
  CreateCourseDto,
  CreateInvitationDto,
  CreateMaterialDto,
  JoinCourseDto,
} from './dto/courses.dto';

@ApiTags('Courses')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('courses')
export class CoursesController {
  constructor(private readonly coursesService: CoursesService) {}

  @Get()
  @ApiOperation({ summary: 'Daftar kelas yang diikuti atau diampu pengguna' })
  listCourses(@CurrentUser() user: AuthUser) {
    return this.coursesService.listCourses(user.id, user.role);
  }

  @Post('join')
  @ApiOperation({ summary: 'Gabung ke kelas menggunakan kode undangan 6-8 karakter' })
  joinViaCode(@CurrentUser() user: AuthUser, @Body() dto: JoinCourseDto) {
    return this.coursesService.joinViaCode(user.id, dto);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Detail mata kuliah beserta materi, peserta, dan riwayat' })
  getCourseDetail(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.coursesService.getCourseDetail(id, user.id, user.role);
  }

  @Post()
  @Roles(UserRole.LECTURER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Buat mata kuliah baru (Dosen/Admin)' })
  createCourse(@CurrentUser() user: AuthUser, @Body() dto: CreateCourseDto) {
    return this.coursesService.createCourse(user.id, dto);
  }

  @Post(':id/invitations')
  @Roles(UserRole.LECTURER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Buat kode undangan baru dengan batas waktu dan role' })
  createInvitation(
    @Param('id') courseId: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateInvitationDto,
  ) {
    return this.coursesService.createInvitation(courseId, user.id, dto);
  }

  @Post(':id/materials')
  @Roles(UserRole.LECTURER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Tambah materi kuliah' })
  addMaterial(
    @Param('id') courseId: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateMaterialDto,
  ) {
    return this.coursesService.addMaterial(courseId, user.id, user.role, dto);
  }
}
