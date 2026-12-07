import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';

@ApiTags('Health')
@Controller()
export class AppController {
  @Get('health')
  @ApiOperation({ summary: 'Cek status layanan API Smart Campus' })
  getHealth() {
    return {
      status: 'ok',
      service: 'smart-campus-api',
      timestamp: new Date().toISOString(),
    };
  }
}
