import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { MediaService } from './media.service';
import type { CreateSignalDto, CreateVideoDto } from './media.service';

@Controller()
export class MediaController {
  constructor(private readonly service: MediaService) {}

  @Post('videos')
  create(@Body() dto: CreateVideoDto) {
    return this.service.createVideo(dto);
  }

  @Get('videos/:id')
  get(@Param('id') id: string) {
    return this.service.getVideo(id);
  }

  @Post('signals')
  signal(@Body() dto: CreateSignalDto) {
    return this.service.addSignal(dto);
  }

  @Get('signals/summary')
  summary(@Query('scriptId') scriptId?: string) {
    return this.service.summary(scriptId);
  }
}
