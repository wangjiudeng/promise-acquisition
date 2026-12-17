import asyncio
from pathlib import Path

from playwright.async_api import async_playwright

OUT = Path("/home/user/Doubao/chats/38460961928477186/shots")
OUT.mkdir(parents=True, exist_ok=True)

URL = "http://127.0.0.1:5174/"


async def shot(page, name):
    await page.wait_for_timeout(450)
    await page.screenshot(path=str(OUT / f"{name}.png"), full_page=False)
    print("shot", name)


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path="/usr/local/bin/chromium", args=["--no-sandbox"])
        page = await browser.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=2)
        logs = []
        page.on("console", lambda m: logs.append(f"{m.type}: {m.text}"))
        page.on("pageerror", lambda e: logs.append(f"pageerror: {e}"))

        await page.goto(URL, wait_until="networkidle")
        await shot(page, "m1-intake")

        # 1 选行业 → 开始诊断
        await page.get_by_text("开始诊断").click()
        await page.wait_for_timeout(900)
        await shot(page, "m2-survey")

        # 2 问卷
        areas = page.locator("textarea")
        answers = [
            "客户总说再看看、回去和家里比比价",
            "客户最怕结算时多出一堆增项，说我们算计他",
            "选我们的人说报价单一项一项写得清楚",
            "吵起来都是因为增项算谁的，合同没写",
            "不敢承诺一口价，怕自己兜不住",
        ]
        for i, text in enumerate(answers):
            if i < await areas.count():
                await areas.nth(i).fill(text)
        # 两个 choice 题
        for label in ["量房到报价", "签合同前"]:
            loc = page.get_by_text(label, exact=False)
            if await loc.count():
                await loc.first.click()
        await shot(page, "m3-survey-filled")

        await page.get_by_role("button", name="下一步：看假设").click()
        await page.wait_for_timeout(1200)
        await shot(page, "m4-risks-hypothesis")

        # 3 贴聊天
        await page.get_by_role("button", name="回去再贴几段聊天").click()
        await page.wait_for_timeout(600)
        ta = page.locator("textarea").first
        await ta.fill("你们这个报价八万，到时候结算会不会又变成十几万？我最怕这个增项。")
        await page.get_by_role("button", name="+ 再加一段").click()
        await page.locator("textarea").nth(1).fill("上次找的队就是这么加钱的，预算超了一半，我这次真不敢签。")
        await shot(page, "m5-evidence")

        await page.get_by_role("button", name="分析这 2 段话").click()
        await page.wait_for_timeout(1600)
        await shot(page, "m6-risks-verified")

        # 4 出承诺
        await page.get_by_role("button", name="就这条，写成承诺").click()
        await page.wait_for_timeout(1200)
        await shot(page, "m7-promise")

        await page.get_by_role("button", name="拿它过三关").click()
        await page.wait_for_timeout(600)
        await page.get_by_text("敢，今天就能加进合同").click()
        await page.locator("input.pa-input").first.fill("超出部分从尾款扣")
        await page.get_by_text("3 个以上").click()
        await shot(page, "m8-gate-form")

        await page.get_by_role("button", name="看结果").click()
        await page.wait_for_timeout(900)
        await shot(page, "m9-gate-result")

        await page.get_by_role("button", name="出内容：15 条脚本").click()
        await page.wait_for_timeout(1800)
        await shot(page, "m10-scripts")

        # 7 出片
        await page.get_by_role("button", name="用它出片").first.click()
        await page.wait_for_timeout(600)
        await shot(page, "m11-produce-entry")

        await page.get_by_text("真人出镜").click()
        await page.wait_for_timeout(400)
        await shot(page, "m12-produce-real")

        print("\n".join(logs[-12:]))
        await browser.close()


asyncio.run(main())
