"""Check standalone books without an HTTP server or a network connection."""
import json
import os
from pathlib import Path
import re

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


def check_cpp(page):
    examples = json.loads((ROOT/'godot_project/data/codex.json').read_text('utf8'))['cpp_examples']
    actual = page.locator('.ex').evaluate_all("""els => els.map(el => [
        el.querySelector('.id').textContent,
        Array.from(el.querySelectorAll('pre.numbered .l'), line => line.textContent).join(String.fromCharCode(10)),
        el.querySelector('.out').textContent, el.querySelector('tbody').textContent])""")
    assert len(actual) == len(examples) == 51
    for (label, code, output, notes), x in zip(actual, examples):
        assert label == f"[{x['id']}]" and code == x['full_code'].rstrip('\n'), label
        assert output == x['expected_output'], label
        assert all(n['explanation'] in notes for n in x['line_explanations']), label
    assert page.locator('.quiz').count() == 40
    assert page.evaluate("""() => [...document.links].every(a => !a.hash || !!document.getElementById(a.hash.slice(1)))""")
    page.keyboard.press('/')
    page.fill('#q', '')
    for scope, count in [('req', 35), ('bonus', 16)]:
        page.select_option('#scope', scope)
        assert page.locator('.results button').count() == count
    page.click('#ansAll')
    assert page.locator('.ans:visible').count() == 0
    page.locator('.ans-toggle').first.click()
    assert page.locator('.ans:visible').count() == 40


def main():
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('YEZE_BROWSER'))
        page = browser.new_page(is_mobile=True, has_touch=True, offline=True)
        page.set_default_timeout(4000)
        errors = []
        page.on('pageerror', lambda exc: errors.append(str(exc)))
        books = sorted((ROOT/'docs/openbook').glob('*.html'))
        assert len(books) == 3
        for book in books:
            cpp = book.stem == 'cpp_openbook'
            page.goto(book.as_uri())
            page.set_viewport_size({'width': 794, 'height': 1123})  # A4 at 96 dpi
            page.emulate_media(media='print')
            page.evaluate('document.fonts.ready')
            overflow = page.evaluate("""() => [...document.querySelectorAll('pre,table,td,th')]
                .filter(el => el.clientWidth && el.scrollWidth > el.clientWidth + 2)
                .map(el => el.innerText.slice(0, 60))""")
            assert not overflow, (book, overflow[:3])
            page.emulate_media(media='null')
            for w, h in [(1280, 800), (667, 375), (375, 812), (320, 640)]:
                page.set_viewport_size({'width': w, 'height': h})
                assert page.evaluate('document.documentElement.scrollWidth') == w, (book, w)
                assert page.locator('#reader').bounding_box()['height'] <= 60
            page.click('[data-find]')
            assert page.locator('.results button').count() == 10
            # Verify landscape phones (<=420px tall) keep the close button clear of the first result.
            for lw, lh in [(568, 320), (740, 360)]:
                page.set_viewport_size({'width': lw, 'height': lh})
                close_box = page.locator('[data-dismiss]').bounding_box()
                first_box = page.locator('.results button').first.bounding_box()
                overlap_x = min(close_box['x'] + close_box['width'], first_box['x'] + first_box['width']) - max(close_box['x'], first_box['x'])
                overlap_y = min(close_box['y'] + close_box['height'], first_box['y'] + first_box['height']) - max(close_box['y'], first_box['y'])
                assert overlap_x <= 0 or overlap_y <= 0, (book, lw, lh, close_box, first_box)
            page.set_viewport_size({'width': 320, 'height': 640})
            # Clicking inside the finder dialog padding must not dismiss it as a backdrop click.
            fbox = page.locator('#finder').bounding_box()
            page.mouse.click(fbox['x'] + 4, fbox['y'] + 4)
            assert page.locator('#finder').is_visible()
            # Wide tables that become keyboard-focusable must expose an accessible region name.
            assert page.evaluate("""() => [...document.querySelectorAll('.book-table[tabindex="0"]')]
                .every(t => t.getAttribute('role') === 'region' && Boolean(t.getAttribute('aria-label')))""")
            page.fill('#q', 'no_such_entry_0123')
            assert not page.locator('.results button').count()
            page.click('#clr')
            page.fill('#q', 'Prac13-3' if cpp else '포인터')
            page.locator('.results button').first.click()
            assert not page.locator('#finder').is_visible()
            assert 56 <= page.locator('.found-block').bounding_box()['y'] < 130
            if cpp:
                check_cpp(page)
            else:
                pdf = page.pdf(format='A4', prefer_css_page_size=True)
                assert len(re.findall(rb'/Type\s*/Page\b', pdf)) == 10
            assert not errors, errors
            print(book.name, 'passed')
        browser.close()


if __name__ == '__main__':
    main()
