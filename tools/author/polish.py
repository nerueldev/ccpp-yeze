"""VN polish pass over every route (run last, after restructure.py).

- Titles keep only the week; the textbook goes to a separate `source` field.
- Card badges that were textbook chapter numbers ("5장") become the week.
- Legacy chapters get rewritten dialogue: one voice (반말 to {name}), short
  VN-sized lines, an explicit expression per line, no references to the old UI
  or lecture slide numbers, and factual fixes.
"""
import re
from vnlib import strip_refs, fmt, load, save

BOOK = {"C": "C익스프레스", "C++": "명품 C++"}

# chapter id -> (new dialogue lines in order [(expr, mood, text)], tip, subtitle)
REWRITE = {
    # ───────── C Part.2 (기말)
    "c_ch2": ([
        ("excited", "happy", "기말 범위 첫 단원, **배열**이야! 같은 타입 상자를 메모리에 일렬로 붙여서 여러 개 만드는 거야."),
        ("shocked", "error", "!!주의!! `int a[5];`의 칸 번호는 0부터 4까지야. `a[5] = 60;`은 컴파일은 되지만 남의 메모리를 덮어쓰는 위험한 코드야!"),
        ("focus", "explain", "초기화 꿀팁! `int a[5] = {31, 63};`처럼 앞만 채우면 나머지는 0이 돼. 아예 초기화 안 한 지역 배열은 쓰레기값이고."),
        ("frustrated", "error", "배열끼리 `a = b;` 대입은 컴파일 오류, `a == b`는 값이 아니라 주소 비교야. 꼭 for문으로 한 칸씩! 2차원 배열은 열 크기 생략 금지."),
        ("proud", "happy", "정렬·탐색 2대장! **선택정렬**은 최솟값을 골라 맨 앞과 교환, **이진탐색**은 정렬된 배열의 가운데와 비교해. '실습하러 가기'에서 한 스텝씩 눌러 봐 ♡"),
    ], "배열 인덱스는 0 ~ n-1! 2차원 배열의 열 크기는 생략 불가!",
       "배열 초기화, 함수 전달, 선택정렬과 이진탐색까지 기말 첫 단원을 정리해요."),
    "c_ch3": ([
        ("smug", "explain", "후훗, 드디어 **포인터**! 어렵게 느껴지지만 '상자(변수)와 화살표(포인터)'로만 생각하면 금방이야."),
        ("focus", "explain", "기호 두 개만 구분해. `&x`는 x 상자의 주소, `*p`는 p가 가리키는 상자 안의 값. `p = &y;`는 화살표 바꾸기, `*p = 30;`은 값 바꾸기!"),
        ("surprised", "error", "!!선언 함정!! `int *p1, p2;`라고 쓰면 p2는 그냥 int야. 포인터 여러 개는 `int *p1, *p2;`처럼 별을 각각 붙여야 해."),
        ("determined", "explain", "시험 단골 **`*p++` 4형제**! 후위 `++`가 `*`보다 먼저라 `*p++`는 화살표가 다음 칸으로 이동해. 값을 올리려면 `(*p)++`!"),
        ("wink", "happy", "글로만 보면 헷갈리지? '실습하러 가기'에서 버튼 4개를 눌러 화살표가 움직이는 걸 직접 봐 봐 ♡"),
    ], "*p++는 화살표 이동, (*p)++는 값 증가!",
       "상자와 화살표 그림으로 포인터 기초와 *p++ 4형제를 끝내요."),
    "c_ch4": ([
        ("thinking", "explain", "C 함수는 기본적으로 **값의 복사본**을 받아. 그래서 `swap(a, b)`처럼 부르면 main의 a, b는 그대로야."),
        ("laugh", "happy", "원본을 바꾸거나 결과를 2개 돌려주고 싶으면? 주소 `&a`를 넘기고 함수에서 `int *px`로 받아 `*px`를 바꾸면 돼!"),
        ("focus", "explain", "등가 공식! 배열 이름 a는 대부분의 식에서 첫 원소 주소로 바뀌어. 그래서 `a[i] == *(a + i)`이고, `p = a;`면 p도 배열처럼 쓸 수 있어."),
        ("shocked", "error", "함정 두 개! 매개변수 `int b[]` 안의 `sizeof(b)`는 포인터 크기야. 그리고 지역 변수 주소를 return하면 함수가 끝나는 순간 사라져서 위험해!"),
        ("soft_smile", "happy", "동적 2차원 배열에서 쓸 **이중 포인터** `int **pp`도 살짝! pp → p → x로 화살표를 두 번 따라가면 돼. 실습에서 직접 눌러 봐 ♡"),
    ], "원본을 바꾸려면 매개변수는 int *px, 호출은 &a!",
       "주소 전달로 원본 바꾸기, 배열과 포인터의 관계, 이중 포인터까지 정리해요."),
    "c_ch5": ([
        ("focus", "explain", "C엔 문자열 타입이 따로 없어. char 배열 끝에 널문자 `'\\0'`을 붙여서 '여기까지가 문자열'이라고 표시해."),
        ("angry", "error", "!!약점 경보!! 문자를 골라 복사하는 반복문 끝에 `dst[j] = '\\0';`을 빼먹으면 printf가 끝을 못 찾고 쓰레기 문자를 쏟아내!"),
        ("thinking", "explain", "`char s[] = \"Hello\";`는 내 배열에 복사라 `s[0] = 'h'` 가능, `s = \"Bye\"`는 불가. `char *p = \"Hello\";`는 반대로 내용 수정이 위험하고 `p = \"Bye\"`는 OK!"),
        ("frustrated", "error", "`strcmp(a, b)`는 같을 때 **0**을 돌려줘. 그래서 같은지 볼 땐 꼭 `strcmp(a, b) == 0`!"),
        ("wink", "happy", "`strtok`은 첫 호출에만 문자열을 넣고 다음부턴 `NULL`을 넣어. 원본의 구분자를 `'\\0'`으로 바꿔 버리는 것도 기억해 ♡"),
    ], "문자열 끝엔 '\\0'! 같으면 strcmp는 0!",
       "널문자, char[]와 char*의 차이, string.h 함수와 그 함정을 정리해요."),
    "c_ch6": ([
        ("soft_smile", "happy", "배열은 같은 타입만 묶었지? **구조체**는 학번(int), 이름(char[]), 성적(double)처럼 다른 타입을 한 세트로 묶어."),
        ("shocked", "error", "주의 3연타! ① 정의 끝 `};` ② 포인터로는 `p->id` 또는 `(*p).id` (`*p.id`는 오류) ③ 대입 `s2 = s1`은 되지만 비교 `s1 == s2`는 오류!"),
        ("focus", "explain", "구조체도 그냥 넘기면 값 복사라 원본이 안 바뀌어. 바꾸려면 `Student *p`로 받고 `&s`로 호출해."),
        ("thinking", "explain", "**union**은 멤버들이 같은 메모리를 공유해서 하나에 쓰면 나머지가 덮어써져. **enum**은 생략하면 0부터, 그다음은 앞 값 + 1. **typedef**는 별명!"),
        ("wink", "happy", "실습에 나온 복소수 계산과 블랙잭 카드도 구조체 대표 문제야. '실습하러 가기'에서 직접 돌려 봐 ♡"),
    ], "구조체는 s.id, 구조체 포인터는 p->id! 정의 끝 세미콜론!",
       "점(.)과 화살표(->)의 구분, 구조체 배열과 함수 전달, union·enum·typedef까지."),
    "c_ch7": ([
        ("determined", "explain", "파일 입출력은 4단계 공식! ① `fopen` ② `if (fp == NULL)` 검사 ③ 읽기/쓰기 ④ `fclose`. 이것만으로 반은 끝이야."),
        ("focus", "explain", "모드 3형제! `\"r\"`은 읽기(없으면 NULL), `\"w\"`는 새로 쓰기(기존 내용 삭제!), `\"a\"`는 뒤에 덧붙이기."),
        ("panic", "error", "초특급 함정 둘! ① `fgetc` 반환값은 꼭 **int**로 받기 ② `while (!feof(fp))`는 쓰지 말기!"),
        ("puzzled", "error", "왜냐면, 파일이 `10 30\\n`처럼 줄바꿈으로 끝나면 30을 읽은 직후엔 아직 EOF가 아니라서 한 번 더 돌고 30을 두 번 찍어. 읽기 함수의 반환값으로 검사하는 게 정석이야."),
        ("wink", "happy", "'실습하러 가기'에서 fgets가 3글자씩 끊어 읽는 모습이랑 feof 중복 출력 버그를 직접 실행해 봐 ♡"),
    ], "while(!feof(fp))는 마지막 값이 두 번! fgetc는 int로!",
       "열기 → NULL 검사 → 읽기/쓰기 → 닫기 공식과 악명 높은 !feof 함정을 끝내요."),
    "c_ch8": ([
        ("soft_smile", "explain", "**이진 파일**은 숫자를 글자로 바꾸지 않고 메모리 바이트 그대로 저장해. 모드에 `b`를 붙여서 `\"wb\"`, `\"rb\"`, `\"r+b\"`!"),
        ("focus", "explain", "인자 순서 공식! `fread(어디에, 한 개 크기, 몇 개, fp)` — fp가 맨 끝이야. 반환값은 바이트 수가 아니라 **완전히 읽은 항목 수**!"),
        ("shocked", "error", "6바이트 파일에 `fread(b, 4, 2, fp)`를 부르면? 4바이트짜리 항목은 1개만 완전하니까 반환값은 1이야. `fread(b, 1, 8, fp)`라면 6!"),
        ("thinking", "explain", "`fseek(fp, 오프셋, 기준)`은 커서를 점프시켜. 기준은 `SEEK_SET`(처음), `SEEK_CUR`(현재), `SEEK_END`(끝). `rewind`는 처음으로 돌아가!"),
        ("wink", "happy", "'실습하러 가기'에서 A~Z 파일 위로 커서를 직접 움직여 봐. fseek이랑 ftell이 한 번에 이해될 거야 ♡"),
    ], "fread(어디에, 크기, 개수, fp)! 반환값은 항목 수!",
       "fread/fwrite 인자 순서와 반환값, fseek/ftell/rewind로 커서 다루기."),
    "c_ch9": ([
        ("determined", "explain", "C 마지막 단원, **동적 메모리 할당**! 실행 중에 필요한 개수를 입력받아 힙에서 메모리를 빌리고 `free`로 돌려주는 기술이야."),
        ("frustrated", "error", "실수 두 개! ① `malloc`으로 받은 메모리는 쓰레기값이야(0이 필요하면 `calloc`). ② `p = realloc(p, sz)`는 실패하면 원래 주소를 잃어. 임시 포인터로 받자!"),
        ("focus", "explain", "2차원 동적 배열은 행 포인터 배열을 먼저, 그다음 각 행을 할당해. 해제는 **역순**: 각 행 먼저, `img`는 마지막!"),
        ("shocked", "error", "**연결 리스트** 삽입 공식! 노드 a 뒤에 n을 넣으려면 ① `n->link = a->link;` 먼저 ② `a->link = n;` 나중. 순서를 바꾸면 뒤쪽 노드를 잃어버려!"),
        ("wink", "happy", "전체 해제할 땐 `free` 전에 다음 노드 주소를 꼭 백업해. 실습에서 올바른 삽입과 틀린 삽입을 비교해 봐 ♡"),
    ], "malloc 뒤엔 NULL 검사와 free! 삽입은 n->link = a->link 먼저!",
       "malloc/calloc/realloc/free 흐름과 연결 리스트 링크 순서를 익혀요."),
    # ───────── C++ (legacy 지정 예제 단원)
    "chap9": ([
        ("excited", "happy", "커피 두 잔을 더해 볼까? 먼저 어느 잔이 바뀌는지부터 짚어 보자."),
        ("focus", "explain", "`a + b`, `a += b`, `a++` 옆에 '원본이 바뀌는지'와 '무엇을 리턴하는지'를 따로 적어 봐."),
        ("thinking", "explain", "두 잔을 새 잔에 섞으면 `+`, 첫 잔에 직접 부으면 `+=`야. **프렌드**는 주인이 허락해서 private 보관함까지 열 수 있는 손님이고."),
        ("focus", "explain", "지정 예제 7-2(사각형 비교)! Rect가 RectManager의 equals 함수 하나에만 private 멤버를 읽을 권한을 줘."),
        ("puzzled", "explain", "7-4(두 Power의 합)는 같은 항목끼리 더해 **새 객체**를 리턴해. `+`에서 왼쪽 객체를 바꿔 버리면 다음 계산이 틀어지니 조심!"),
        ("proud", "happy", "스토리 수업 끝! 실습에서 나머지 퀴즈 풀고, 코드 도감에서 지정 예제도 한 번씩 확인해 둬 ♡"),
    ], "다른 클래스의 함수 하나만 프렌드로: friend bool RectManager::equals(...);",
       "프렌드 함수와 클래스, 연산자 중복의 멤버/전역 방식과 리턴 타입을 정리해요."),
    "chap10": ([
        ("soft_smile", "happy", "이번엔 색깔 있는 점을 만들어 보자. 좌표를 다루는 코드는 Point에 이미 있어!"),
        ("focus", "explain", "호출하는 위치부터 표시해 봐. main에서 부를 때와 파생 클래스 안에서 부를 때 접근 권한이 달라."),
        ("thinking", "explain", "색연필로 찍은 점도 좌표를 가진 점이야. 좌표는 Point에 맡기고 ColorPoint는 색만 더하면 돼. 이게 **상속**!"),
        ("focus", "explain", "지정 예제 8-1! ColorPoint는 Point의 좌표 설정과 출력을 그대로 써. set을 다시 만들 필요가 없지."),
        ("puzzled", "explain", "8-4는 private 상속! main에서는 Base 함수를 못 부르지만, Derived 안에서는 Base의 public·protected 멤버를 쓸 수 있어."),
        ("proud", "happy", "생성은 기본 → 파생, 소멸은 파생 → 기본 순서인 것도 잊지 마. 실습에서 나머지 퀴즈까지 풀어 봐 ♡"),
    ], "생성은 기본 클래스부터, 소멸은 파생 클래스부터!",
       "public/protected/private 상속에 따른 접근 권한과 생성자·소멸자 순서를 정리해요."),
    "chap11": ([
        ("excited", "happy", "Base* 하나로 여러 종류의 객체를 다루는 방법, 같이 볼까?"),
        ("focus", "explain", "호출 코드를 보면 기본 클래스에서 `virtual`부터 찾아 봐. 순수 가상 함수와 소멸자까지 확인하면 대부분 풀려."),
        ("thinking", "explain", "리모컨의 '재생' 버튼 하나로 TV든 스피커든 연결된 기기가 알아서 재생하지? **가상 함수**도 호출은 같고 동작은 실제 객체가 정해."),
        ("focus", "explain", "지정 예제 9-1! WonToDollar는 Converter를 상속해서 원화를 환율로 **나눠** 달러로 바꿔. `= 0`인 순수 가상 함수만 채우면 돼."),
        ("surprised", "explain", "9-2(Inch2Centimeter)는 같은 틀에서 인치에 2.54를 **곱해**. 9-1의 나눗셈을 그대로 복사하면 틀리는 함정이야!"),
        ("proud", "happy", "순수 가상 함수가 하나라도 있으면 추상 클래스라 객체를 만들 수 없어. 실습에서 나머지 퀴즈도 풀어 봐 ♡"),
    ], "기본 클래스 포인터로 부를 땐 그 함수가 virtual인지부터 확인!",
       "가상 함수와 동적 바인딩, 순수 가상 함수와 추상 클래스를 정리해요."),
    "chap12": ([
        ("excited", "happy", "타입만 바꿔 같은 코드를 쓰는 **템플릿** 차례야!"),
        ("focus", "explain", "함수 템플릿은 인자 타입을, STL 문제는 `begin()`과 `end()`가 정하는 범위를 먼저 확인해."),
        ("thinking", "explain", "템플릿은 이름 칸만 비워 둔 도장이야. 그 자리에 int나 string을 넣으면 컴파일러가 필요한 함수를 찍어 내."),
        ("focus", "explain", "지정 예제 10-1! `myswap(T&, T&)` 하나로 int, double, Circle을 다 교환해. 두 인자의 타입이 같아야 T가 정해져."),
        ("puzzled", "explain", "10-5는 일반 함수와 템플릿이 **똑같이 잘 맞으면** 일반 함수가 먼저 선택되는 예제야. 일반 함수가 형변환이 필요하면 템플릿이 이길 수도 있어!"),
        ("proud", "happy", "vector, sort, 람다까지 실습에서 직접 돌려 보면 손코딩이 훨씬 쉬워져 ♡"),
    ], "myswap(T&, T&)는 두 인자 타입이 같아야 T가 정해져!",
       "함수·클래스 템플릿과 STL vector, 알고리즘, auto와 람다를 정리해요."),
    "chap13": ([
        ("excited", "happy", "cin, cout 뒤에 숨어 있던 **스트림**의 정체랑 파일 읽고 쓰기를 같이 정복하자!"),
        ("focus", "explain", "핵심은 셋! ① `<<`, `>>` 연산자를 friend로 직접 만들기 ② 조작자 원형 `ostream& 이름(ostream&)` ③ `getline(fin, line)`으로 파일 읽기."),
        ("thinking", "explain", "스트림은 프로그램과 장치를 잇는 수도관이야. `<<`는 관에 밀어 넣기, `>>`는 뽑아내기. 내 클래스도 연산자만 만들면 같은 관을 쓸 수 있어."),
        ("focus", "explain", "지정 예제 11-9! friend 전역 함수 `operator<<`가 `ostream&`를 리턴해서 `cout << p << endl`처럼 이어서 출력할 수 있어."),
        ("surprised", "error", "11-11의 `operator>>`는 객체를 꼭 **참조** `Point&`로 받아야 해. 값으로 받으면 입력이 복사본에만 들어가!"),
        ("proud", "happy", "파일은 열고 나서 `is_open()`으로 확인하는 습관까지! 실습에서 나머지 퀴즈도 풀어 봐 ♡"),
    ], "<< 연산자 함수는 ostream&를 리턴해야 연속 출력이 된다!",
       "스트림 개념, 사용자 정의 <<, >> 연산자와 조작자, 파일 입출력을 정리해요."),
    "chap14": ([
        ("determined", "explain", "드디어 마지막 단원! 예상 못 한 상황에서도 프로그램이 쓰러지지 않게 하는 **예외 처리**야."),
        ("focus", "explain", "공식은 `try { ... throw 값; } catch (타입 변수) { ... }`. 던진 값의 타입과 catch 타입이 맞아야 잡혀. 문자열 리터럴은 `const char*`로 받기!"),
        ("thinking", "explain", "피자 기계에 이물질이 섞이면 멈추는 대신 처리기로 보내지? try는 위험 구간, throw는 '발견!' 하고 던지기, catch는 받아서 처리하는 곳이야."),
        ("puzzled", "explain", "지정 예제 13-1은 예외 처리 **전** 코드야. 음수 지수가 들어오면 for문이 0번 돌아서 2의 -3승을 1이라고 잘못 계산해."),
        ("surprised", "error", "13-4는 인원수가 0 이하면 `throw n;`으로 던지고 `catch (int x)`에서 처리해. 받을 catch가 하나도 없으면 프로그램이 강제 종료돼!"),
        ("proud", "happy", "C 함수와 링크할 때 쓰는 `extern \"C\"`까지 보면 C++ 끝! 실습에서 마지막 퀴즈들도 풀어 봐 ♡"),
    ], "던진 값의 타입과 catch 타입이 맞아야 잡힌다!",
       "try-throw-catch, 예외 클래스, 처리되지 않은 예외, extern \"C\"를 정리해요."),
}

INLINE_PROMPTS = ["바로 확인해 보자!", "이건 어때?"]


def clean(t):
    """Drop lecture-slide numbering and private practice dates from note text."""
    t = re.sub(r"\s*\((?:교안 )?\d+(?:~\d+)?강[^)]*\)", "", t)
    t = re.sub(r"^(\d+\. )\d+강 ", r"\1", t)
    t = t.replace("11/10 실습 & 12주차 손코딩", "실습 손코딩").replace("교안 함정", "단골 함정")
    t = t.replace("교안 특수 예제", "응용 예제").replace("교안 핵심", "핵심").replace("교안 필수", "필수")
    t = re.sub(r"\s*\(교안의 .*?오타!\)", "", t)
    t = re.sub(r"\s*\((?:11/10 )?#\d+(?:·#\d+)?\)", "", t)
    t = t.replace("12주차 Prob3 ", "").replace("11/10 실습 #1 — ", "")
    return t


def _plain(t):
    return re.sub(r"\[/?(?:b|color)[^\]]*\]", "", t or "").strip()


CODE_CAPTION = "손코딩 템플릿이야. 주석에 적어 둔 함정까지 같이 외워 두자!"


def dedupe_code(body, code):
    """Legacy code notes repeated the code as body text; keep the code box only."""
    b, c = _plain(body), (code or "").strip()
    if c and b and abs(len(b) - len(c)) <= 5 and (b == c or c[:30] in b):
        return CODE_CAPTION
    return body


def week_of(title):
    m = re.search(r"(\d+(?:~\d+)?주차)", title)
    return m.group(1) if m else ""


def polish_chapter(ch, lang):
    week = week_of(ch["title"])
    # title: drop textbook name/chapter, keep the week
    ch["title"] = re.sub(r"\s*\((?:C익스프레스|명품 C\+\+)[^)]*?·\s*([^)]*)\)", r" (\1)", ch["title"])
    ch["source"] = f"참고: {BOOK[lang]} · 강의자료 {week}".strip()
    for c in ch["cards"]:
        b = re.sub(r"\d+(~\d+)?(강|장)\s*|교안\s*", "", c.get("badge", "")).strip()
        c["badge"] = b or week
        c["title"] = clean(c["title"])
        c["body_bbcode"] = clean(c["body_bbcode"])
        if c.get("code"):
            c["code"] = clean(c["code"])
    for c in ch["cards"]:
        c["body_bbcode"] = dedupe_code(c["body_bbcode"], c.get("code"))
    for n in ch["vn_nodes"]:
        if n.get("card_body"):
            n["card_body"] = dedupe_code(n["card_body"], n.get("code"))
        if n.get("card_title"):
            n["card_title"] = re.sub(r"\[\d+(~\d+)?(강|장)[^\]]*\]", f"[{week}]", clean(n["card_title"]))
        if n.get("card_body"):
            n["card_body"] = clean(n["card_body"])
    if ch["id"] in REWRITE:
        lines, tip, sub = REWRITE[ch["id"]]
        ch["tip"], ch["subtitle"] = tip, sub
        dlg = [n for n in ch["vn_nodes"] if n["type"] == "dialogue"]
        assert len(dlg) == len(lines), (ch["id"], len(dlg), len(lines))
        for n, (expr, mood, text) in zip(dlg, lines):
            n["text"], n["expr"], n["mood"] = fmt(text), expr, mood
        qi = 0
        for n in ch["vn_nodes"]:
            if n["type"] == "choice_quiz":
                q = next(x for x in ch["quizzes"] if x["id"] == n["quiz_id"])
                n["prompt"] = fmt(INLINE_PROMPTS[qi % 2] + " " + q["question"])
                n["expr"] = ["thinking", "mischief"][qi % 2]
                n["expr_correct"], n["expr_wrong"] = "excited", "teary"
                qi += 1
        for n in ch["vn_nodes"]:  # keep note titles in step with renamed cards
            for c in ch["cards"]:
                core = re.sub(r"^\d+\.\s*", "", c["title"])[:8]
                if n.get("card_title") and core and core in n["card_title"]:
                    n["card_title"] = c["title"]
    for q in ch["quizzes"]:
        q["npc_correct"] = q.get("npc_correct", "").replace(" 선배", "")
    for n in ch["vn_nodes"]:
        if n["type"] == "choice_quiz":
            q = next((x for x in ch["quizzes"] if x["id"] == n["quiz_id"]), None)
            if q:
                n["react_correct"], n["react_wrong"] = q["npc_correct"], q["npc_wrong"]
    return ch


def main():
    for rid in ("c_part1", "c_part2", "cpp_part1", "cpp_part2"):
        r = load(f"route_{rid}.json")
        lang = r.get("lang", "C")
        r["chapters"] = strip_refs([polish_chapter(ch, lang) for ch in r["chapters"]])
        save(f"route_{rid}.json", r)
        print(rid, [c["title"] for c in r["chapters"]][:2], "...")


if __name__ == "__main__":
    main()
