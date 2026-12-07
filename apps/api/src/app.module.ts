import './env-preload';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { resolve } from 'path';
import { AppController } from './app.controller';
import { AttendanceModule } from './modules/attendance/attendance.module';
import { AuthModule } from './modules/auth/auth.module';
import { ChatModule } from './modules/chat/chat.module';
import { CoursesModule } from './modules/courses/courses.module';
import { GamificationModule } from './modules/gamification/gamification.module';
import { QuizzesModule } from './modules/quizzes/quizzes.module';
import { RealtimeModule } from './modules/realtime/realtime.module';
import { UploadsModule } from './modules/uploads/uploads.module';
import { PrismaModule } from './prisma/prisma.module';
import { RedisModule } from './redis/redis.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: [
        resolve(process.cwd(), '.env.local'),
        resolve(process.cwd(), '..', '..', '.env.local'),
        resolve(process.cwd(), '.env'),
        resolve(process.cwd(), '..', '..', '.env'),
      ],
    }),
    PrismaModule,
    RedisModule,
    RealtimeModule,
    GamificationModule,
    AuthModule,
    CoursesModule,
    AttendanceModule,
    QuizzesModule,
    ChatModule,
    UploadsModule,
  ],
  controllers: [AppController],
})
export class AppModule {}
