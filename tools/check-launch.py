"""Run with Python Playwright and Chromium. All requests stay local."""
from datetime import datetime
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
BASE = "https://nyte.test/"


def serve(route):
    url = urlsplit(route.request.url)
    path = (ROOT / (url.path.lstrip("/") or "index.html")).resolve()
    if url.hostname == "nyte.test" and ROOT in path.parents and path.is_file():
        route.fulfill(path=path)
    else:
        route.abort()


with sync_playwright() as pw:
    browser = pw.chromium.launch()
    context = browser.new_context(viewport={"width": 390, "height": 844},
                                  timezone_id="America/New_York", service_workers="block")
    context.route("**/*", serve)
    context.route_web_socket("**/*", lambda socket: socket.close())
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.set_default_timeout(9000)
    page.clock.set_fixed_time(datetime.fromisoformat("2026-12-11T20:00:00-08:00"))

    def visit(route):
        page.goto(BASE + route, wait_until="domcontentloaded")
        page.evaluate("document.getElementById('splash').click()")

    visit("")
    page.locator(".wswipe").click()
    page.wait_for_url("**/#quest/cards")
    assert page.evaluate("!SHARDS.needsBook() && SHARDS.balance()===0")
    page.evaluate("localStorage.setItem('nyte_autoplay','false')")
    visit("#shows")
    with page.expect_download() as download:
        page.locator("[data-calendar]").first.click()
    data = download.value.path().read_text()
    assert "DTSTART:20261213T023000Z" in data and "TRIGGER:-PT1H" in data
    page.clock.set_fixed_time(datetime.fromisoformat("2026-12-12T20:00:00-08:00"))
    visit("#home")
    page.locator("#nextActs [data-go=shows]").click()
    assert "Fulton 55" in page.locator("#flyers").inner_text()
    assert "Fulton 55" not in page.locator("#past").inner_text()
    page.clock.set_fixed_time(datetime.fromisoformat("2026-12-13T02:00:01-08:00"))
    page.locator("#past").get_by_text("Fulton 55", exact=True).first.wait_for()
    for route in ("#show-2026-11-14-strummer-s", "#media", "#store/merch"):
        visit(route)
        assert page.url == BASE + route
    page.locator('[data-merch="1"]').first.click()
    page.locator("#sheetBg.show").wait_for()
    page.evaluate("""() => {
      let hidden=true;
      Object.defineProperty(document,'hidden',{configurable:true,get:()=>hidden});
      const now=Date.now;
      Date.now=()=>now()-31000;
      document.dispatchEvent(new Event('visibilitychange'));
      Date.now=now;
      hidden=false;
      document.dispatchEvent(new Event('visibilitychange'));
      delete document.hidden;
    }""")
    assert page.locator("#sheetBg.show").is_visible()
    assert page.url.endswith("#store/merch")
    assert not errors, errors
    browser.close()
    print("Passed welcome, calendar, show timing, shared links and resume")
