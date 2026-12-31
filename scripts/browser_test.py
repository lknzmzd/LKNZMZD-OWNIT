"""Exercise the production build on loopback with temporary, synthetic browser data."""
import base64
import functools
import hashlib
import http.server
import json
from pathlib import Path
import threading
import zipfile

from playwright.sync_api import expect, sync_playwright

DIST = Path(__file__).resolve().parents[1] / "dist"
HEADERS = (DIST / "_headers").read_text().strip().splitlines()[1:]
RECEIPT = b"%PDF-1.6\nSynthetic fixture\n%%EOF"
LEGACY = dict(id="old", name="Test radio", category="Electronics", room="Hall", serial="S-123",
              notes="private note", purchaseDate="2024-01-31", warranty="", cents=120000)


class Static(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        for line in HEADERS:
            name, value = line.strip().split(": ", 1)
            self.send_header(name, value)
        super().end_headers()

    def log_message(self, *_):
        pass


def run(browser, url):
    errors = []
    context = browser.new_context(accept_downloads=True)
    context.on("weberror", lambda event: errors.append(str(event.error)))
    page = context.new_page()
    page.set_default_timeout(6000)
    page.on("console", lambda msg: errors.append(msg.text) if "Content Security Policy" in msg.text else None)
    # Inspect the cloned print view without launching the native print dialog.
    page.add_init_script("window.print = () => { window.printCalled = true }")
    page.goto(url)
    select = page.locator

    def click(action, value=None):
        selector = f'button[data-action="{action}"]'
        if value is not None:
            selector += f'[data-value="{value}"]'
        select(selector).click()

    def save(form):
        select(f"#{form} button[type=submit]").click()

    def download(action):
        with page.expect_download() as waiting:
            click(action)
        return waiting.value.path()

    def restore(data):
        select("#restore").set_input_files({
            "name": "fixture.json", "mimeType": "application/json", "buffer": json.dumps(data).encode()
        })

    def assert_print(selector):
        page.evaluate("window.printCalled = false")
        click("print")
        assert page.evaluate("window.printCalled")
        page.emulate_media(media="print")
        expect(select("#print " + selector).first).to_be_visible()
        expect(select("#bar")).to_be_hidden()
        page.emulate_media(media="screen")
        click("close")

    expect(select("h1")).to_have_text("Home inventory")
    click("demo")
    expect(select("#results .asset")).to_have_count(8)
    for width in [1280, 390, 320]:
        page.set_viewport_size({"width": width, "height": 844})
        for tab in ["inventory", "rooms", "calendar", "insights", "moving", "reports"]:
            select(f"nav [data-value={tab}]").click()
            expect(select("nav [aria-current=page]")).to_have_attribute("data-value", tab)
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), (tab, width)
    click("theme")
    click("exit")
    expect(select("#results .asset")).to_have_count(0)
    page.reload()
    expect(select("html")).to_have_attribute("data-theme", "dark")
    expect(select("#results .asset")).to_have_count(0)
    print("Desktop and mobile views, theme and demo isolation passed")

    # A bad import must leave the existing vault available.
    select(".heading [data-action=add]").click()
    select("#assetForm [name=name]").fill("Temporary desk")
    select("#assetForm [name=price]").fill("23,45")
    save("assetForm")
    expect(select("#modalTitle")).to_have_text("Temporary desk")
    click("close")
    page.get_by_role("button", name="Backups", exact=True).click()
    restore({"version": 3, "assets": [LEGACY]})
    expect(select("#error")).to_contain_text("service")
    click("close")
    page.reload()
    expect(select("#results")).to_contain_text("Temporary desk")
    page.get_by_role("button", name="Backups", exact=True).click()
    restore({"version": 2, "assets": [dict(LEGACY, documents=[], service=[])]})
    expect(select("#modalTitle")).to_have_text("Replace inventory?")
    click("restoreConfirm")
    expect(select("#results")).to_contain_text("Test radio")
    expect(select("#results")).not_to_contain_text("Temporary desk")

    # Two independent tabs open on the same revision.
    stale = context.new_page()
    stale.goto(url)
    expect(stale.locator("#results")).to_contain_text("Test radio")
    click("open", "old")
    click("tab", "documents")
    select("#docForm input").set_input_files({
        "name": "test.pdf", "mimeType": "application/pdf", "buffer": RECEIPT
    })
    save("docForm")
    expect(select("#dialog")).to_contain_text("test.pdf")
    click("tab", "service")
    select("#serviceForm [name=title]").fill("Repair")
    select("#serviceForm [name=price]").fill("8.50")
    save("serviceForm")
    expect(select("#dialog")).to_contain_text("€8.50")
    click("tab", "overview")
    click("valuation")
    select("[name=months]").fill("12")
    select("[name=residual]").fill("120")
    select("[name=asOf]").fill("2024-02-29")
    expect(select("#estimate")).to_contain_text("€1,110")
    save("valueForm")
    expect(select("dialog")).to_be_hidden()

    stale.locator("button[data-action=add]").click()
    stale.locator("#assetForm [name=name]").fill("Conflict")
    stale.locator("#assetForm button[type=submit]").click()
    expect(stale.locator("#error")).to_contain_text("another tab")
    stale.close()
    print("Restore validation, v2 import, service costs, files, estimates and stale-tab rejection passed")

    click("open", "old")
    click("sale")
    select("textarea[name=description]").fill("Antenna included")
    select("[name=asking]").fill("45,50")
    draft = select("#draft").input_value()
    assert "Antenna included" in draft and "€45.50" in draft
    assert "S-123" not in draft and "private note" not in draft
    save("saleForm")
    click("open", "old")
    click("move")
    select("[name=box]").fill("Carton 1")
    select("[name=destination]").fill("Loft")
    save("moveForm")
    click("go", "moving")
    select("select[data-stage=old]").select_option("Packed")
    expect(select("select[data-stage=old]")).to_have_value("Packed")
    expect(select("#moveRows")).to_contain_text("Hall → Loft")
    assert '"Carton 1","Loft","Packed"' in download("packing").read_text()
    page.get_by_role("button", name="Backups", exact=True).click()
    data = json.loads(download("backupExport").read_bytes())
    a, = data["assets"]
    assert data["version"] == 3 and a["valuation"]["months"] == 12 and a["room"] == "Hall"
    assert a["resale"]["asking"] == 4550 and a["move"]["stage"] == "Packed"
    assert a["service"][0]["cents"] == 850 and base64.b64decode(a["documents"][0]["data"]) == RECEIPT
    click("close")
    page.reload()
    expect(select("#results")).to_contain_text("Test radio")
    select("nav [data-value=reports]").click()
    csv = download("csv").read_text(encoding="utf-8-sig")
    assert "Test radio" in csv and "S-123" not in csv and "private note" not in csv
    with zipfile.ZipFile(download("zip")) as z:
        assert z.testzip() is None and len(z.namelist()) == 3
    select('[name=include][value=Receipt]').check()
    page.once("dialog", lambda dialog: dialog.accept())
    with zipfile.ZipFile(download("zip")) as z:
        assert z.testzip() is None and z.read("evidence/0001/0001.pdf") == RECEIPT
        assert "test.pdf" in z.read("documents.csv").decode()
    click("report")
    expect(select("#preview")).not_to_contain_text("S-123")
    assert_print(".paper .record")
    select("#serialReport").check()
    click("report")
    expect(select("#preview")).to_contain_text("S-123")
    assert_print(".paper .record")
    click("labels")
    expect(select("#preview .qr")).to_have_count(1)
    expect(select("#preview")).not_to_contain_text("Test radio")
    assert_print(".sticker .qr")
    key = hashlib.sha256(b'OWNIT/asset/"old"').hexdigest()[:24]
    page.goto(url + "#asset/" + key)
    expect(select("#modalTitle")).to_have_text("Test radio")
    click("close")
    page.goto(url + "#asset/" + "f" * 24)
    expect(select("#modalTitle")).to_have_text("Asset unavailable")
    click("close")
    click("go", "moving")
    select("#moveRows button[data-action=move].link").click()
    page.once("dialog", lambda dialog: dialog.accept())
    click("finishMove")
    expect(select("dialog")).to_be_hidden()
    click("home")
    expect(select("#results .location")).to_have_text("Loft")
    page.get_by_role("button", name="Backups", exact=True).click()
    restore(data)
    expect(select("#modalTitle")).to_have_text("Replace inventory?")
    click("restoreConfirm")
    expect(select("#results .location")).to_have_text("Hall")
    click("go", "moving")
    expect(select("select[data-stage=old]")).to_have_value("Packed")
    print("Backup persistence, resale, moving, reports, ZIP, print and QR routing passed")
    context.close()

    # Start on an origin without an IndexedDB snapshot.
    legacy = browser.new_page()
    legacy.goto(url + "healthz.txt")
    legacy.evaluate("raw => localStorage.setItem('lknzmzd-ownit-v1', raw)",
                    json.dumps({"version": 1, "assets": [LEGACY]}))
    legacy.goto(url)
    expect(legacy.locator("#results")).to_contain_text("Test radio")
    legacy.evaluate("localStorage.setItem('lknzmzd-ownit-v1', 'invalid')")
    legacy.reload()
    expect(legacy.locator("#results")).to_contain_text("Test radio")
    legacy.close()
    assert not errors, errors
    print("One-time v1 migration passed")


if __name__ == "__main__":
    handler = functools.partial(Static, directory=str(DIST))
    with http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as pw:
                chrome = pw.chromium.launch(channel="chrome")
                try:
                    run(chrome, f"http://127.0.0.1:{server.server_port}/")
                finally:
                    chrome.close()
        finally:
            server.shutdown()
