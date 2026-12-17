"""Check the default catalog and short form from the public entry point."""
import json
import os
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

base = os.environ.get("POLITICAL_CONTEXT_TEST_URL", "http://127.0.0.1:8000").rstrip("/")
key = "truevalues-core-v2"


def fits(page):
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1")


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path="/usr/bin/chromium", headless=True)
    page = browser.new_page(viewport={"width": 375, "height": 812})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("request", lambda r: errors.append(r.url) if r.method != 'GET' or
            (r.url.startswith('http') and urlsplit(r.url).netloc != urlsplit(base).netloc) else None)
    page.goto(base + "/")
    page.locator('header [href="question-bank.html"]').click()
    expect(page.locator("#catalog-summary")).to_contain_text("236 questions")
    page.evaluate("""() => {
      sessionStorage.setItem('political-context-session','untouched');
      localStorage.setItem('political-context-review-notes','untouched');
    }""")
    fits(page)
    ids = []
    while True:
        ids.extend(page.locator("article.catalog-card").evaluate_all("rows => rows.map(el => el.dataset.itemId)"))
        if page.locator("#catalog-next").is_disabled():
            break
        page.locator("#catalog-next").click()
        assert len(ids) <= 236
    assert len(ids) == len(set(ids)) == 236
    for n in [50, 75, 200]:
        page.locator("#catalog-package").select_option(str(n))
        expect(page.locator("#catalog-summary")).to_contain_text(f"{n} questions")
        expect(page.locator("#catalog-package-note a")).to_have_attribute("href", f"./?form={n}&lang=vi")
    page.locator("#catalog-reset").click()
    page.locator("#catalog-search").fill("ORG-06")
    page.locator(".catalog-detail > summary").click()
    expect(page.locator(".catalog-card")).to_contain_text("Chính sách giả định")
    expect(page.locator(".catalog-detail")).to_contain_text("bộ phận cơ thể không tái sinh")
    page.locator("#catalog-reset").click()
    page.locator("#catalog-kind").select_option("statements")
    expect(page.locator("#catalog-summary")).to_contain_text("200 questions")
    page.locator("#catalog-kind").select_option("scenario")
    expect(page.locator("#catalog-summary")).to_contain_text("36 questions")
    page.locator("#catalog-package").select_option("CORE")
    expect(page.locator("#catalog-summary")).to_contain_text("5 questions")
    page.locator("#catalog-kind").select_option("all")
    expect(page.locator("#catalog-summary")).to_contain_text("55 questions")
    page.locator("#catalog-search").fill("CR-15")
    expect(page.locator("article.catalog-card")).to_have_count(1)
    page.locator(".catalog-detail > summary").click()
    expect(page.locator(".catalog-detail")).to_contain_text("criminal liability")
    expect(page.locator(".catalog-detail")).to_contain_text("trách nhiệm hình sự")
    page.locator("#catalog-search").fill("phap nhan")
    expect(page.locator('[data-item-id="TV-REC05"]')).to_be_visible()
    page.locator("#catalog-reset").click()
    page.locator("#catalog-search").fill("CR-S05")
    page.locator(".catalog-detail > summary").click()
    expect(page.locator(".catalog-detail")).to_contain_text("Wetland restoration")
    fits(page)

    page.locator("details.catalog-note summary").click()
    page.locator('[href="core.html?lang=vi"]').click()
    page.locator("#start").click()
    expect(page.locator("#next")).to_be_disabled()
    for i in range(55):
        if i == 42:
            expect(page.locator("h1")).to_contain_text("Pháp nhân")
            page.locator('[data-lang="en"]').click()
            expect(page.locator("h1")).to_contain_text("Legal entities")
        if i == 50:
            page.locator('[data-lang="vi"]').click()
        choice = ['3', '?', 'X', '2'][i % 4] if i < 50 else ['A', 'B', 'C', 'K', '?'][i - 50]
        page.locator(f'input[value="{choice}"]').check()
        if i >= 50:
            page.locator("#reason").select_option("2")
            page.locator("#preference").select_option("C")
            fits(page)
        if i in (0, 50):
            page.reload()
            expect(page.locator(f'input[value="{choice}"]')).to_be_checked()
        page.locator("#next").click()
    expect(page.locator("article")).to_have_count(55)
    fits(page)
    page.locator('[data-edit="50"]').click()
    expect(page.locator("#reason")).to_have_value("2")
    page.locator('input[value="B"]').check()
    page.locator("#review").click()
    with page.expect_download() as download:
        page.locator("#download").click()
    rows = json.loads(download.value.path().read_text())["rows"]
    assert len(rows) == 55 and rows[42]["id"] == "TV-REC05"
    assert [x["choice"] for x in rows[:3]] == ['3', '?', 'X']
    assert rows[50]["choice"] == "B" and rows[50]["preference"] == "C"
    assert all(row["reasonText"] for row in rows[-5:])
    page.once("dialog", lambda d: d.accept())
    page.locator("#reset").click()
    expect(page.locator("#start")).to_be_visible()
    assert page.evaluate("key => sessionStorage.getItem(key)", key) is None
    assert page.evaluate("sessionStorage.getItem('political-context-session')") == "untouched"
    assert page.evaluate("localStorage.getItem('political-context-review-notes')") == "untouched"
    assert not errors, errors
    browser.close()
    print('PASS: 236 items, core 50+5, EN/VI, mobile, reload, export, reset and isolation.')
