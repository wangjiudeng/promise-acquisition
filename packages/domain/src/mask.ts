/**
 * 脱敏：客户聊天记录里最常出现的三类硬信息。
 *
 * 为什么要在服务端做，而不是在界面上做：
 * 中介贴进来的是公司资产里的客户信息，一旦存进库，界面上藏起来也没用。
 * 落库前就换掉，后面导数据、做备份、给人看，都不再带这些东西。
 *
 * 只换"能定位到具体人"的部分，不换对话内容——地址、小区名留着，
 * 因为"老小区一楼返潮"这种话脱离了房子就没有分析价值。
 */
export function maskSensitive(text: string): string {
  return (
    text
      // 手机号：138 1234 5678 / 138-1234-5678 / 13812345678
      .replace(/\b(1[3-9]\d)[\s-]?\d{4}[\s-]?(\d{4})\b/g, (_m, head: string, tail: string) => `${head}****${tail}`)
      // 身份证：保留前 6 位（地区）和后 4 位
      .replace(/\b(\d{6})\d{8}(\d{3}[\dXx])\b/g, (_m, head: string, tail: string) => `${head}********${tail}`)
      // 银行卡：只留后四位
      .replace(/\b(\d{12,15})(\d{4})\b/g, (_m, _head: string, tail: string) => `**** **** **** ${tail}`)
  );
}

/** 脱敏后是否还有可疑的未处理号码，用于给用户一个"已脱敏"的提示 */
export function looksMasked(text: string): boolean {
  return maskSensitive(text) === text;
}
