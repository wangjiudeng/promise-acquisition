import asyncio
from pathlib import Path

from playwright.async_api import async_playwright

OUT = Path("/home/user/Doubao/chats/38460961928477186/shots")
OUT.mkdir(parents=True, exist_ok=True)
URL = "http://127.0.0.1:5175/"


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path="/usr/local/bin/chromium", args=["--no-sandbox"])
        page = await browser.new_page(viewport={"width": 1440, "height": 900})
        logs = []
        page.on("pageerror", lambda e: logs.append(f"pageerror: {e}"))
        page.on("console", lambda m: logs.append(f"{m.type}: {m.text}") if m.type == "error" else None)

        await page.goto(URL, wait_until="networkidle")
        await page.wait_for_timeout(1200)
        await page.screenshot(path=str(OUT / "p1-promise.png"))
        print("p1")

        await page.get_by_role("tab", name="脚本").click()
        await page.wait_for_timeout(600)
        await page.screenshot(path=str(OUT / "p2-scripts.png"))
        print("p2")

        await page.get_by_role("tab", name="出片").click()
        await page.wait_for_timeout(400)
        await page.get_by_role("button", name="为选中的 5 条批量出片").click()
        await page.wait_for_timeout(3000)
        await page.screenshot(path=str(OUT / "p3-videos.png"))
        print("p3")

        await page.get_by_role("tab", name="信号").click()
        await page.wait_for_timeout(800)
        await page.screenshot(path=str(OUT / "p4-signals.png"))
        print("p4")

        print("\n".join(logs[-10:]))
        await browser.close()


asyncio.run(main())
