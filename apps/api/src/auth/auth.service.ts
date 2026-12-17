import { Injectable, UnauthorizedException } from '@nestjs/common';
import { StoreService } from '../store/store.service';

/**
 * 试用期的身份：一个邀请码，进来就是一个人。
 *
 * 同一个码在手机上登录、再到电脑上登录，看到的是同一批单子；
 * 不同的码就是不同的人，互相看不见对方的客户聊天记录。
 *
 * 为什么不做手机号验证码：给几个朋友试用，注册每多一步就少一个人用。
 * 为什么不做密码：试用期没有值得被偷的东西，多一道密码只有多一个"忘了密码"的工单。
 */
@Injectable()
export class AuthService {
  constructor(private readonly store: StoreService) {}

  /** 支持一人一码：TRIAL_CODES=a-7k2,b-3m9（逗号分隔）。没配就退回到单个 TRIAL_CODE。 */
  private codes(): string[] {
    const raw = process.env.TRIAL_CODES ?? process.env.TRIAL_CODE ?? 'pa-trial';
    return raw
      .split(',')
      .map((c) => c.trim())
      .filter(Boolean);
  }

  login(code: string, name?: string) {
    const input = (code ?? '').trim();
    if (!input || !this.codes().includes(input)) {
      throw new UnauthorizedException('邀请码不对，问一下给你链接的人');
    }
    return this.store.findOrCreateUserByCode(input, name);
  }

  me(userId: string) {
    const user = this.store.getUser(userId);
    if (!user) throw new UnauthorizedException('登录已失效，重新进一次');
    return user;
  }
}
