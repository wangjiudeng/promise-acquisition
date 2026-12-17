import { Controller, Get } from '@nestjs/common';
import { DbService } from './db/db.service';

@Controller()
export class HealthController {
  constructor(private readonly db: DbService) {}

  @Get('health')
  health() {
    const row = this.db.db.prepare('SELECT COUNT(*) AS n FROM users').get() as { n: number };
    return { ok: true, users: Number(row.n), db: this.db.file };
  }
}
