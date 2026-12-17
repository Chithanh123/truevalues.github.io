"""Follow the actual home links and complete all three forms in one isolated tab."""
import json
import os
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect

base = os.environ.get('POLITICAL_CONTEXT_TEST_URL', 'http://127.0.0.1:8000').rstrip('/') + '/'


def fit(page):
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium', headless=True)
    page = browser.new_page(viewport={'width': 375, 'height': 812})
    page.set_default_timeout(6000)
    errors = []
    page.on('pageerror', lambda exc: errors.append(str(exc)))
    page.on('request', lambda r: errors.append(r.url) if r.method != 'GET' or
            (r.url.startswith('http') and urlsplit(r.url).netloc != urlsplit(base).netloc) else None)
    page.goto(base)
    page.evaluate("""() => {
      for (const store of [sessionStorage,localStorage])
        for (const key of ['political-context-session','truevalues-core-v2','political-context-combined-v1'])
          store.setItem(key,'unchanged');
    }""")
    expect(page.locator('[data-form]')).to_have_count(3)
    page.locator('#method').click()
    expect(page.locator('dialog')).to_contain_text('hai phần ba')
    page.locator('#close').click()
    for n, groups in [(75,7),(50,5),(200,11)]:
        page.locator(f'[data-form="{n}"]').click()
        expect(page.locator('#next')).to_be_disabled()
        fit(page)
        for i in range(n):
            case = n == 75 and i >= 70
            code = ['A','B','C','?','K'][i-70] if case else ('X' if n == 50 else ['5','3','2','1','4','?','X'][i%7])
            if n == 200 and i == 149:
                expect(page.locator('.policy')).to_contain_text('mô, bộ phận cơ thể')
                expect(page.locator('h1')).to_contain_text('bộ phận cơ thể không tái sinh')
            if n == 50 and i == 42:
                expect(page.locator('h1')).to_contain_text('pháp nhân')
            page.locator(f'input[value="{code}"]').check()
            if case:
                if i < 73:
                    page.locator('select[name="reason"]').select_option('2')
                page.locator('select[name="preference"]').select_option('A')
                fit(page)
            if i in [0,70]:
                page.reload()
                expect(page.locator('input:checked')).to_have_value(code)
                page.locator('[data-lang="en"]').click()
                expect(page.locator('#next')).to_be_enabled()
                page.locator('[data-lang="vi"]').click()
            page.locator('#next').click()
        expect(page.locator('[data-axis]')).to_have_count(groups)
        fit(page)
        if n == 50:
            expect(page.locator('output')).to_have_text(['Chưa đủ dữ liệu']*5)
        if n == 75:
            expect(page.locator('.report')).to_contain_text('Hai lựa chọn khác nhau')
        page.locator('[data-axis="provision"] summary').click()
        page.locator('[data-action="edit-0"]').click()
        page.locator('input[value="1"]').check()
        page.locator('[data-action="report"]').click()
        page.reload()
        with page.expect_download() as download:
            page.locator('[data-action="download"]').click()
        result = json.loads(download.value.path().read_text())
        assert len(result['rows']) == n and result['rows'][0]['choice']=='1'
        assert len(result['scores']) == groups and len(result['situations']) == (5 if n==75 else 0)
        if n == 75:
            assert [x['match'] for x in result['situations']] == [True,False,False,None,None]
        page.locator('#brand').click()
        expect(page.locator(f'[data-form="{n}"]')).to_contain_text('Xem kết quả')
        print('PASS', n, 'responses and', groups, 'groups', flush=True)
        page.set_viewport_size({'width': 1200, 'height': 880})
    page.locator('[data-form="75"]').click()
    page.once("dialog",lambda dialog:dialog.accept())
    page.locator('[data-action="reset"]').click()
    expect(page.locator('#next')).to_be_disabled()
    page.locator('#brand').click()
    expect(page.locator('[data-form="50"]')).to_contain_text('Xem kết quả')
    assert page.evaluate("""() => [localStorage,sessionStorage].every(store =>
      ['political-context-session','truevalues-core-v2','political-context-combined-v1'].every(
        key => store.getItem(key)==='unchanged'))""")
    page.evaluate("sessionStorage.setItem('truevalues-3.0-75','invalid')")
    page.locator('[data-form="75"]').click()
    expect(page.locator('[data-action="recover"]')).to_be_visible()
    assert page.evaluate("sessionStorage.getItem('truevalues-3.0-75')") == 'invalid'
    assert not errors, errors
    browser.close()
