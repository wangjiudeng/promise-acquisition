import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import type { IndustryPack } from '@pa/domain';
import { PacksService } from './packs.service';

@Controller('packs')
export class PacksController {
  constructor(private readonly service: PacksService) {}

  @Get()
  list() {
    return this.service.list();
  }

  @Get(':id')
  get(@Param('id') id: string) {
    return this.service.get(id);
  }

  /** AI 起草：只返回草稿，不落库。用户改完再 POST 保存 */
  @Post('generate')
  generate(@Body() dto: { industry: string; scene?: string }) {
    return this.service.generate(dto);
  }

  @Post()
  create(@Body() pack: IndustryPack) {
    return this.service.create(pack);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() pack: Partial<IndustryPack>) {
    return this.service.update(id, pack);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.service.remove(id);
  }

  @Post(':id/copy')
  copy(@Param('id') id: string) {
    return this.service.copy(id);
  }
}
