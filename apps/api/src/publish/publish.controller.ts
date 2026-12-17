import { Body, Controller, Post } from '@nestjs/common';
import type { Platform } from '@pa/domain';
import { PublishService } from './publish.service';

@Controller('publish')
export class PublishController {
  constructor(private readonly service: PublishService) {}

  @Post('kit')
  kit(@Body() dto: { scriptId: string; platforms?: Platform[] }) {
    return this.service.kits(dto.scriptId, dto.platforms);
  }
}
