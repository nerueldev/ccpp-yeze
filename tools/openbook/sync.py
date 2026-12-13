"""Refresh standalone, offline HTML readers. Run with --check in verification."""
import argparse
from html import escape, unescape
import json
from pathlib import Path
import re

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
DATA = ROOT / 'godot_project/data'
BOOKS = {'c_beginner_guide': 'C 입문 가이드', 'c_summary_10p': 'C 핵심 요약', 'cpp_openbook': 'C++ 실전 교재'}


def controls(title, cpp):
    options = '''<select id="scope" aria-label="검색 범위"><option value="all">전체</option>
<option value="req">시험 지정</option><option value="bonus">보강</option></select>
<button id="ansAll">정답 숨기기</button>''' if cpp else ''
    hint = '예제 번호, virtual, getline' if cpp else '포인터, scanf, 구조체'
    return f'''<div id="reader"><b>{title}</b><button data-find>목차 · 검색</button><button id="prt">인쇄</button></div>
<dialog id="finder" aria-label="목차와 검색">
<header><b>목차와 검색</b><button data-dismiss>닫기 ✕</button></header>
<input id="q" type="search" aria-label="자료 검색" placeholder="{hint}" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false">
<div class="options">{options}<button id="clr">초기화</button></div>
<div id="cnt" role="status"></div><div class="results"></div>
</dialog><button class="jump-top" aria-label="맨 위로" hidden>↑</button>'''


def replace_group(src, pattern, value):
    match = re.search(pattern, src, re.S)
    if not match:
        raise ValueError(pattern + ' missing in ' + src[:80])
    return src[:match.start(1)] + value + src[match.end(1):]


def code(src, value):
    # Retain hand-highlighted tokens only when the source line still matches.
    pattern = r'<pre class="code[^"]*"[^>]*><code>(.*?)</code></pre>'
    old = re.search(pattern, src, re.S)[1].split('<span class="l">')[1:]
    lines = []
    for i, line in enumerate(value.splitlines()):
        previous = old[i] if i < len(old) else ''
        if not previous or unescape(re.sub('<[^>]+>', '', previous)) != line:
            previous = escape(line) + '</span>'
        lines.append('<span class="l">' + previous)
    return replace_group(src, pattern, ''.join(lines))


def note(n):
    star = 'star' if n['is_exam_point'] else ''
    label = '<span class="starmark">★ 시험 포인트</span><br>' if star else ''
    return (f'<tr class="{star}"><td class="ln">{escape(n["lines"])}</td>'
            f'<td><code>{escape(n["code_hint"])}</code></td><td>{label}{escape(n["explanation"])}'
            f'<span class="npc">↳ {escape(n["npc_comment"])}</span></td></tr>')


def sync_cpp(src):
    examples = {x['id']: x for x in json.loads((DATA/'codex.json').read_text('utf8'))['cpp_examples']}
    questions = {}

    def collect(obj):
        if 'question' in obj and re.fullmatch(r'chap\d+_q\d+', obj.get('id', '')):
            questions[obj['id'].replace('_q', '-')] = obj
        return obj

    for path in DATA.glob('route_cpp_part*.json'):
        json.loads(path.read_text('utf8'), object_hook=collect)

    def article(match):
        block = match[0]
        key = re.search(r'class="id">\[(.*?)\]', block)[1]
        x = examples.pop(key)
        block = code(block, x['full_code'])
        block = replace_group(block, r'class="ttl">(.*?)</span>', escape(x['title']))
        block = replace_group(block, r'<pre class="out">(.*?)</pre>', escape(x['expected_output']))
        return replace_group(block, r'(<tr[^>]*><td class="ln">.*?</tr>)\s*</tbody>',
                             '\n'.join(map(note, x['line_explanations'])))

    def quiz(match):
        block = match[0]
        q = questions.pop(match[1])
        block = replace_group(block, r'</span>Q\d+-\d+\. (.*?)</div>', escape(q['question']))
        choices = re.findall(r'<li>. <span class="mono">(.*?)</span>', block)
        if [unescape(choice) for choice in choices] != q.get('choices', []):
            raise ValueError(f'Update HTML choices for {match[1]}')
        if not q.get('code') and '<pre' in block:
            raise ValueError(f'Remove obsolete HTML code for {match[1]}')
        if q.get('code') and '<pre' not in block:
            block = block.replace('</div>', '</div>\n<pre class="code" data-nl="0"><code></code></pre>', 1)
        if q.get('code'):
            block = code(block, q['code'])
        block = replace_group(block, r'정답: <code>(.*?)</code>', escape(q['answer_text']))
        return replace_group(block, r'해설: (.*?)</div>', escape(q['explanation']))

    src = re.sub(r'<article class="ex [^"]+".*?</article>', article, src, flags=re.S)
    src = re.sub(r'<div class="quiz" id="q-([^"]+)">.*?<div class="ans">.*?</div>', quiz, src, flags=re.S)
    if examples or questions:
        raise ValueError(f'Missing entries: {list(examples)} {list(questions)}')
    return src


def render(src, title, cpp):
    if cpp:
        src = sync_cpp(src)
    for name, value in [('style', '<style>\n'+(HERE/'reader.css').read_text('utf8')+'</style>'),
                        ('controls', controls(title, cpp)),
                        ('script', '<script>\n'+(HERE/'reader.js').read_text('utf8')+'</script>')]:
        src = replace_group(src, f'<!-- reader:{name} -->(.*?)<!-- /reader:{name} -->', '\n'+value+'\n')
    return src


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    for name, title in BOOKS.items():
        file = ROOT / 'docs/openbook' / (name+'.html')
        src = file.read_text('utf8')
        result = render(src, title, name == 'cpp_openbook')
        if src != result:
            if args.check:
                raise SystemExit(f'Outdated {file.name}. Run python tools/openbook/sync.py')
            file.write_bytes(result.encode('utf8'))
        print(file.name, 'OK')


if __name__ == '__main__':
    main()
