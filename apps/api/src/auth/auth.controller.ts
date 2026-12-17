import { Body, Controller, Get, Headers, Post } from '@nestjs/common';
import { AuthService } from './auth.service';

@Controller('auth')
export class AuthController {
  constructor(private readonly service: AuthService) {}

  @Post('login')
  login(@Body() body: { code?: string; name?: string }) {
    return this.service.login(body?.code ?? '', body?.name);
  }

  @Get('me')
  me(@Headers('x-pa-user') userId: string) {
    return this.service.me(userId);
  }
}
