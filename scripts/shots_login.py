import sys
from playwright.sync_api import sync_playwright

OUT = "/home/user/Doubao/chats/38460961928477186/shots"

with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/local/bin/chromium", args=["--no-sandbox"])

    m = b.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=2)
    m.goto("http://localhost:3001/", wait_until="networkidle")
    m.wait_for_timeout(600)
    m.screenshot(path=f"{OUT}/m0-login.png")

    m.fill("input >> nth=0", "pa-trial")
    m.fill("input >> nth=1", "老周（装修）")
    m.screenshot(path=f"{OUT}/m0-login-filled.png")
    m.click("text=进去看看")
    m.wait_for_timeout(1500)
    m.screenshot(path=f"{OUT}/m1-after-login.png")

    pc = b.new_page(viewport={"width": 1440, "height": 900}, device_scale_factor=1)
    pc.goto("http://localhost:3001/pc/", wait_until="networkidle")
    pc.wait_for_timeout(600)
    pc.screenshot(path=f"{OUT}/p0-login.png")

    b.close()
print("done")
