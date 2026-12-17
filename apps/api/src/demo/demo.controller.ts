import { Controller, Post } from '@nestjs/common';
import { DemoService } from './demo.service';

@Controller('demo')
export class DemoController {
  constructor(private readonly service: DemoService) {}

  @Post('seed')
  seed() {
    return this.service.seed();
  }
}
