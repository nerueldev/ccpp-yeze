"""C Part.1 — 중간고사 범위 (1~7주차, C익스프레스 1~9장 앞부분).
Run: python3 tools/author/c_part1.py  (rewrites the chapters of route_c_part1.json)
"""
from vnlib import *

H = "#include <stdio.h>\n"


def main_prog(body, pre=""):
    return H + "#include <math.h>\n" + pre + "\nint main(void) {\n" + body + "\nreturn 0;\n}\n"


# ───────────────────────────── Ch.1 C 시작 · 변수와 자료형
c1 = [
    card("1. C 프로그램의 뼈대", """
• `#include <stdio.h>` : printf/scanf가 들어 있는 헤더를 불러와요.
• `int main(void) { ... return 0; }` : 실행은 언제나 **main**에서 시작해요.
• 문장 끝에는 `;` — 빠지면 바로 컴파일 에러!
• 소스(.c) → **컴파일**(목적 파일) → **링크**(라이브러리 결합) → 실행 파일(.exe)
• 주석: `// 한 줄`, `/* 여러 줄 */`
""", "1주차", code="""#include <stdio.h>

int main(void) {
    printf("Hello, C!\\n");   // \\n = 줄바꿈
    return 0;
}"""),
    card("2. 자료형과 크기 (sizeof)", """
| 자료형 | 크기 | 용도
| `char` | 1바이트 | 문자 ('A' = 65)
| `short` | 2바이트 | 작은 정수 (약 ±3만 2천)
| `int` | 4바이트 | 기본 정수 (약 ±21억)
| `long` | 4바이트 | MSVC 기준 int와 같음
| `long long` | 8바이트 | 아주 큰 정수
| `float` | 4바이트 | 실수 (유효숫자 약 7자리)
| `double` | 8바이트 | 실수 (유효숫자 약 15자리)
• 크기는 `sizeof(int)`처럼 직접 확인할 수 있어요.
""", "2주차"),
    card("3. 서식 지정자 총정리", """
| 지정자 | 의미 | 예
| `%d` | 10진 정수 | 255
| `%u` | 부호 없는 정수 | 4000000000
| `%f` | 실수 (printf) | 3.140000
| `%lf` | **double 입력 (scanf)** | scanf("%lf", &d)
| `%e` | 지수 표기 | 1.235670e+02
| `%c` / `%s` | 문자 / 문자열 | A / Hello
| `%o` / `%x` | 8진수 / 16진수 | 377 / ff
• scanf에는 변수 앞에 `&`! (배열·문자열은 예외)
• `%.2f` = 소수점 둘째 자리까지, `%5d` = 5칸 폭
""", "감점 1순위", warn=True),
    card("4. 상수 · 진법 · 오버플로우", """
• 8진수는 앞에 `0`: `012` = 10 / 16진수는 `0x`: `0x1A` = 26
• 기호 상수: `#define PI 3.141592` 또는 `const double PI = 3.141592;`
  → 읽기 쉽고, 값을 한 곳에서만 바꾸면 돼요.
• **오버플로우**: `short`의 최댓값 32767에 1을 더하면 **-32768**로 넘어가요.
• `unsigned short` 0에서 1을 빼면 65535가 돼요.
• 문자도 정수! `'A' + 2` = `'C'`, `'a' - 'A'` = 32
""", "2주차"),
]
q11 = quiz("cm1_1", "다음 코드의 출력은?", ["12 1A 10", "10 26 10", "10 26 A", "12 26 10"], 1,
           "앞에 `0`이 붙으면 8진수(012 = 8+2 = 10), `0x`면 16진수(0x1A = 16+10 = 26)예요. `%d`는 전부 10진수로 출력해요.",
           code='printf("%d %d %d", 012, 0x1A, 10);',
           prog=main_prog('printf("%d %d %d", 012, 0x1A, 10);'))
q12 = quiz("cm1_2", "다음 코드의 출력은?", ["32768", "-32768", "32767", "0"], 1,
           "`short`는 2바이트라 32767이 최댓값이에요. 1을 더하면 **오버플로우**로 최솟값 -32768로 넘어가요.",
           code="short s = 32767;\ns = s + 1;\nprintf(\"%d\", s);",
           prog=main_prog('short s = 32767;\ns = s + 1;\nprintf("%d", s);'))
q13 = quiz("cm1_3", "`double d;`에 키보드로 실수를 입력받는 올바른 문장은?",
           ['scanf("%f", &d);', 'scanf("%lf", d);', 'scanf("%lf", &d);', 'scanf("%d", &d);'], 2,
           "double 입력은 반드시 `%lf`, 그리고 일반 변수에는 주소 연산자 `&`가 필요해요. printf로 출력할 때는 `%f`도 괜찮아요.")
q14 = quiz("cm1_4", "다음 코드의 출력은?", ["C 32", "B 32", "C -32", "67 32"], 0,
           "문자는 아스키 코드 정수예요. 'A'(65)+2 = 67 = 'C'이고, 'a'(97) - 'A'(65) = 32예요.",
           code="printf(\"%c %d\", 'A' + 2, 'a' - 'A');",
           prog=main_prog("printf(\"%c %d\", 'A' + 2, 'a' - 'A');"))
q15 = quiz("cm1_5", "다음 코드의 출력은? (MSVC/gcc 공통 크기 기준)", ["10", "12", "13", "16"], 2,
           "char 1 + int 4 + double 8 = 13바이트예요.",
           code="printf(\"%d\", (int)(sizeof(char) + sizeof(int) + sizeof(double)));",
           prog=main_prog("printf(\"%d\", (int)(sizeof(char) + sizeof(int) + sizeof(double)));"))
ch1 = chapter(
    "c_m1", "C", "Ch.1 C 시작·자료형", "Ch.1 C 프로그램 구조 · 변수와 자료형 (C익스프레스 1~4장 · 1~2주차)",
    "main의 구조, 자료형 크기, 서식 지정자, 진법과 오버플로우까지 기초 체력을 다져요.",
    "double 입력은 %lf, 일반 변수엔 &! short 32767+1은 -32768!",
    c1,
    [
        say("{name}, 드디어 시작이야! 중간고사 범위 첫 단원은 C 프로그램의 **뼈대**부터. 모든 실행은 `main`에서 출발해.", "excited", "happy", c1[0]),
        say("문장 끝의 `;` 하나 빠지면 컴파일러가 바로 화내. 소스 → 컴파일 → 링크 → 실행 파일, 이 순서도 객관식 단골이야.", "tease", card=c1[0]),
        say("변수는 메모리에 만든 **이름 붙은 상자**야. 상자 크기가 자료형마다 달라서 `sizeof`로 직접 재볼 수 있어.", "focus", card=c1[1]),
        say("!!감점 1순위 경보!! double을 입력받을 땐 `%lf`, 일반 변수엔 `&`! 이거 틀리면 손코딩 점수 그대로 날아가.", "shocked", "error", c1[2]),
        ask(q13, "바로 확인!", "determined"),
        say("숫자 앞에 `0`이 붙으면 8진수, `0x`면 16진수야. 보기엔 12인데 사실 10인 함정, 시험에 잘 나와.", "smug", card=c1[3]),
        ask(q11, "후훗, 이건 어때?", "mischief"),
        say("마지막으로 **오버플로우**! 상자보다 큰 값을 넣으면 반대쪽 끝으로 넘어가. 시계 바늘이 12 다음에 1로 돌아가는 거랑 비슷해.", "surprised", card=c1[3]),
        ask(q12, "그럼 이 코드는?", "puzzled"),
        say("실습 탭에서 코드 추적기로 한 줄씩 따라가 봐. 변수 상자 안의 값이 바뀌는 게 눈에 보일 거야 ♡", "soft_smile", "happy"),
    ],
    [q11, q12, q13, q14, q15],
    [trace("c_trace_types", "오버플로우 & 문자 연산 추적", "변수 상자가 어떻게 바뀌는지 한 줄씩 따라가 봐요.", """
#include <stdio.h>
int main(void) {
    short s = 32767;
    char c = 'A';
    s = s + 1;
    c = c + 2;
    printf("%d %c %d\\n", s, c, c);
    return 0;
}""", steps=[
        st(3, {"s": "32767"}, note="short의 최댓값 32767로 시작해요."),
        st(4, {"s": "32767", "c": "'A'(65)"}, note="문자 'A'는 내부적으로 정수 65예요."),
        st(5, {"s": "-32768", "c": "'A'(65)"}, note="32767 + 1 → 오버플로우! 최솟값 -32768로 넘어가요."),
        st(6, {"s": "-32768", "c": "'C'(67)"}, note="65 + 2 = 67 = 'C'. 문자도 덧셈이 돼요."),
        st(7, {"s": "-32768", "c": "'C'(67)"}, "-32768 C 67\n", "%c는 문자로, %d는 정수로 같은 값을 다르게 보여줘요."),
        st(8, {"s": "-32768", "c": "'C'(67)"}, note="return 0; 프로그램 정상 종료!"),
    ])],
)

# ───────────────────────────── Ch.2 수식과 연산자
c2 = [
    card("1. 산술 연산자와 정수 나눗셈", """
• 정수 ÷ 정수 = **정수**: `7 / 2` = 3, `7 % 2` = 1
• 한쪽만 실수여도 실수 계산: `7.0 / 2` = 3.5
• `%`는 정수 전용. 짝수 판별 `x % 2 == 0`, 배수 판별 `x % 3 == 0`
• 초 → 분/초: `min = sec / 60; s = sec % 60;` (1000초 = 16분 40초)
• C에는 거듭제곱 연산자가 없어요 → `x * x` 또는 `pow(x, 2)`
""", "3주차"),
    card("2. 증감 연산자 · 복합 대입", """
| 식 | 의미 | x=10일 때 식의 값 → x
| `++x` | 먼저 증가 후 사용 | 11 → 11
| `x++` | 먼저 사용 후 증가 | 10 → 11
| `--x` | 먼저 감소 후 사용 | 9 → 9
• 상수·수식엔 못 써요: `10++`, `(x+1)++` → 오류
• `x *= y + 1;`은 `x = x * (y + 1);` (오른쪽 전체가 먼저!)
• `y = x = 3;` → 오른쪽부터 대입되어 둘 다 3
""", "단골 함정", warn=True),
    card("3. 관계 · 논리 · 조건 연산자", """
• 참/거짓: **0만 거짓**, 0이 아니면 전부 참 (음수도 참!)
• `&&`: 왼쪽이 거짓이면 오른쪽은 **아예 실행 안 함** (단축 계산)
• `||`: 왼쪽이 참이면 오른쪽은 실행 안 함
• 조건 연산자: `max = (x > y) ? x : y;` / `abs = (x > 0) ? x : -x;`
• 비교는 `==`, 대입은 `=` — `if (x = 0)`은 대입이라 항상 거짓!
""", "3주차"),
    card("4. 형변환 · 비트 연산 · 우선순위", """
• 올림 변환: `double f = 10;` → 10.0 / 내림 변환: `int i = 3.14;` → 3
• `f = 5 / 4;` → 1.0 (정수 나눗셈 먼저!) / `f = (double)5 / 4;` → 1.25
• 비트: `0x9 & 0xA` = 8, `|` = 11(0xB), `^` = 3, `<< 1`은 ×2, `>> 1`은 ÷2
• 우선순위(높음 → 낮음): **단항 > 산술 > 관계 > 논리 > 대입 > 콤마**
• 헷갈리면 괄호! 괄호가 가장 높아요.
""", "3주차"),
]
q21 = quiz("cm2_1", "다음 코드의 출력은?", ["3 2 3.40", "3.40 2 3.40", "3 2 3.00", "4 2 3.40"], 0,
           "17/5는 정수 나눗셈이라 3, 17%5는 나머지 2, 17/5.0은 한쪽이 실수라 3.4예요.",
           code='printf("%d %d %.2f", 17 / 5, 17 % 5, 17 / 5.0);',
           prog=main_prog('printf("%d %d %.2f", 17 / 5, 17 % 5, 17 / 5.0);'))
q22 = quiz("cm2_2", "다음 코드의 출력은?", ["5 10", "6 10", "6 12", "5 12"], 1,
           "`x++`는 현재 값 5를 먼저 식에 쓰고 나서 증가해요. 그래서 y = 5*2 = 10, x는 6이에요.",
           code="int x = 5;\nint y = x++ * 2;\nprintf(\"%d %d\", x, y);",
           prog=main_prog('int x = 5;\nint y = x++ * 2;\nprintf("%d %d", x, y);'))
q23 = dict(legacy("route_c_part1.v1.json")["chapters"][0]["quizzes"][1])  # q1_2 short-circuit (kept id)
q23["question"] = fmt("다음 코드 실행 후 변수 `x`와 `r1`의 값은?")
q24 = quiz("cm2_4", "다음 코드의 출력은?", ["7", "9", "6", "12"], 1,
           "복합 대입은 오른쪽 전체가 먼저예요. `x *= 2 + 1`은 `x = x * (2 + 1)` → 3 × 3 = 9.",
           code="int x = 3;\nx *= 2 + 1;\nprintf(\"%d\", x);",
           prog=main_prog('int x = 3;\nx *= 2 + 1;\nprintf("%d", x);'))
q25 = quiz("cm2_5", "다음 코드의 출력은?", ["1.250000", "1.000000", "1.200000", "0.000000"], 1,
           "`5 / 4`가 정수 나눗셈으로 먼저 1이 된 뒤 double에 저장돼서 1.0이에요. 1.25를 원하면 `(double)5 / 4`!",
           code="double f = 5 / 4;\nprintf(\"%f\", f);",
           prog=main_prog('double f = 5 / 4;\nprintf("%f", f);'))
ch2 = chapter(
    "c_m2", "C", "Ch.2 수식과 연산자", "Ch.2 수식과 연산자 · 형변환 · 비트 연산 (C익스프레스 5장 · 3주차)",
    "정수 나눗셈, 증감 연산자, 단축 계산, 형변환처럼 출력 예측 문제의 단골을 정리해요.",
    "5/4는 1! x++는 쓰고 나서 증가! &&는 왼쪽이 거짓이면 오른쪽을 안 봐!",
    c2,
    [
        say("이번엔 **연산자**! 출력 예측 문제의 절반이 여기서 나와. 첫 번째 함정은 정수 나눗셈이야.", "determined", card=c2[0]),
        say("`7 / 2`는 3.5가 아니라 **3**. 나머지는 `%`로 따로 구해. 초를 분·초로 바꾸는 실습 문제가 딱 이 원리야.", "focus", card=c2[0]),
        ask(q21, "몸풀기 문제!", "smug"),
        say("다음은 `++`! 앞에 붙으면 **먼저 증가**, 뒤에 붙으면 **쓰고 나서 증가**. 이것만 기억하면 돼.", "thinking", card=c2[1]),
        ask(q22, "그럼 이건?", "tease"),
        say("논리 연산자의 **단축 계산**도 꼭 기억해. `&&` 왼쪽이 거짓이면 오른쪽 식은 실행조차 안 돼서, 안에 있던 `++x`도 무시돼!", "surprised", card=c2[2]),
        ask(q23, "교수님 최애 유형!", "mischief"),
        say("형변환은 '계산이 먼저, 저장은 나중'이야. `double f = 5 / 4;`는 이미 1로 잘린 뒤에 저장돼서 1.0이 돼.", "puzzled", card=c2[3]),
        say("비트 연산은 2진수로 바꿔서 한 자리씩 비교하면 끝! 실습 탭 추적기에서 증감 연산자 흐름도 확인해 봐 ♡", "wink", "happy", c2[3]),
    ],
    [q21, q22, q23, q24, q25],
    [trace("c_trace_ops", "나눗셈 · 증감 연산자 추적", "x++와 ++x가 언제 값을 바꾸는지 한 줄씩 확인해요.", """
int main(void) {
    int input = 1000;
    int minute = input / 60;
    int second = input % 60;
    int x = 10;
    int y = x++;
    int z = ++x;
    printf("%d:%d %d %d %d\\n", minute, second, x, y, z);
    return 0;
}""", steps=[
        st(2, {"input": "1000"}, note="1000초를 분과 초로 나눠 볼게요."),
        st(3, {"input": "1000", "minute": "16"}, note="1000 / 60 = 16 (정수 나눗셈이라 소수점 버림)"),
        st(4, {"input": "1000", "minute": "16", "second": "40"}, note="1000 % 60 = 40 (나머지)"),
        st(5, {"minute": "16", "second": "40", "x": "10"}, note="이제 증감 연산자! x는 10에서 시작."),
        st(6, {"minute": "16", "second": "40", "x": "11", "y": "10"}, note="x++: 현재 값 10을 y에 먼저 주고, 그다음 x가 11로 증가."),
        st(7, {"minute": "16", "second": "40", "x": "12", "y": "10", "z": "12"}, note="++x: x를 먼저 12로 올리고, 그 값을 z에 대입."),
        st(8, {"minute": "16", "second": "40", "x": "12", "y": "10", "z": "12"}, "16:40 12 10 12\n", "최종 출력! y와 z가 다른 이유를 설명할 수 있으면 완벽해요."),
    ])],
)

# ───────────────────────────── Ch.3 조건문
c3 = [
    card("1. if · if-else · 복합문", """
• `if (조건) 문장;` — 조건이 참(0이 아님)일 때만 실행
• 실행할 문장이 2개 이상이면 반드시 `{ }`로 묶기 (복합문 = 블록)
• !!함정!! `if (x > 0);` — 세미콜론 때문에 if가 빈 문장으로 끝나요.
• !!함정!! `if (x = 5)` — 대입이라 x가 5가 되고 항상 참!
• 간단한 if-else는 조건 연산자로: `printf(x % 2 == 0 ? "짝수" : "홀수");`
""", "4주차", warn=True),
    card("2. 다중 if-else와 중첩 if", """
• 학점 판정: 큰 값부터 차례로 검사
• `if (s >= 90) 'A'; else if (s >= 80) 'B'; else if ... else 'F';`
• 중첩 if에서 **else는 가장 가까운 if**와 짝지어져요 (들여쓰기와 무관!)
• 의도와 다르면 `{ }`로 범위를 확실히 정하기
""", "4주차", code="""if (score >= 90)      grade = 'A';
else if (score >= 80) grade = 'B';
else if (score >= 70) grade = 'C';
else if (score >= 60) grade = 'D';
else                  grade = 'F';"""),
    card("3. switch 문", """
• 제어식은 **정수(문자 포함)** 만 가능, case 뒤에는 **상수**만
• 일치하는 case부터 실행해서 `break`를 만날 때까지 **계속 내려가요** (fall-through)
• 일부러 break를 빼서 여러 case를 묶을 수도 있어요 (4·6·9·11월 → 30일)
• 아무 case와도 안 맞으면 `default`
""", "단골 함정", warn=True),
    card("4. 실습 단골 조건식", """
| 문제 | 조건식
| 짝수/홀수 | `x % 2 == 0`
| 윤년 | `(y % 4 == 0 && y % 100 != 0) || y % 400 == 0`
| 1사분면 | `x > 0 && y > 0`
| 대문자 | `c >= 'A' && c <= 'Z'`
| 숫자 문자 | `c >= '0' && c <= '9'`
| 세 수의 최댓값 | `m = (a > b) ? a : b; m = (m > c) ? m : c;`
""", "실습"),
]
q31 = quiz("cm3_1", "다음 코드의 출력은?", ["B", "BC", "BCD", "ABC"], 1,
           "n이 2라서 `case 2`부터 실행돼요. break가 없으니 `case 3`까지 내려가 C를 찍고, 그 뒤 break에서 멈춰요.",
           code='int n = 2;\nswitch (n) {\ncase 1: printf("A");\ncase 2: printf("B");\ncase 3: printf("C"); break;\ndefault: printf("D");\n}',
           prog=main_prog('int n = 2;\nswitch (n) {\ncase 1: printf("A");\ncase 2: printf("B");\ncase 3: printf("C"); break;\ndefault: printf("D");\n}'))
q32 = quiz("cm3_2", "다음 코드의 출력은? (들여쓰기에 속지 말 것!)", ["A", "B", "아무것도 출력 안 됨", "AB"], 1,
           "else는 들여쓰기와 상관없이 **가장 가까운 if**, 즉 `if (y > 0)`의 짝이에요. x>0은 참, y>0은 거짓이라 B가 출력돼요.",
           code='int x = 5, y = -1;\nif (x > 0)\n    if (y > 0) printf("A");\nelse\n    printf("B");',
           prog=main_prog('int x = 5, y = -1;\nif (x > 0)\n    if (y > 0) printf("A");\nelse\n    printf("B");'))
q33 = quiz("cm3_3", "다음 코드의 출력은?", ["F0", "T5", "F5", "T0"], 1,
           "`x = 5`는 비교가 아니라 **대입**이에요. 식의 값이 5(참)라서 if가 실행되고, x는 이미 5가 됐어요.",
           code='int x = 0;\nif (x = 5) printf("T%d", x);\nelse printf("F%d", x);',
           prog=main_prog('int x = 0;\nif (x = 5) printf("T%d", x);\nelse printf("F%d", x);'))
q34 = quiz("cm3_4", "연도 y가 윤년인지 판별하는 올바른 조건식은?",
           ["y % 4 == 0 || y % 100 != 0", "(y % 4 == 0 && y % 100 != 0) || y % 400 == 0",
            "y % 4 == 0 && y % 400 == 0", "(y % 100 == 0 && y % 4 != 0) || y % 400 == 0"], 1,
           "4로 나누어떨어지되 100으로는 안 나누어떨어지는 해, 또는 400으로 나누어떨어지는 해가 윤년이에요.")
ch3 = chapter(
    "c_m3", "C", "Ch.3 조건문", "Ch.3 조건문 if · else · switch (C익스프레스 6장 · 4주차)",
    "if-else 체인, dangling else, switch fall-through까지 조건문 함정을 모두 피해요.",
    "else는 가장 가까운 if 짝! switch는 break 만날 때까지 쭉 내려간다!",
    c3,
    [
        say("{name}, 오늘은 **조건문**! 프로그램이 처음으로 '선택'을 하는 순간이야. 기본은 `if (조건) 문장;`", "soft_smile", "happy", c3[0]),
        say("근데 여기 함정이 두 개 있어. `if (x > 0);`처럼 세미콜론을 붙이거나, `==` 대신 `=`를 쓰는 거!", "frustrated", "error", c3[0]),
        ask(q33, "이 코드, 뭐가 출력될까?", "mischief", "laugh"),
        say("학점처럼 여러 구간을 나눌 땐 큰 값부터 `else if`로 내려가. 그리고 중첩 if의 else는 **가장 가까운 if**랑 짝이야.", "focus", card=c3[1]),
        ask(q32, "들여쓰기 함정!", "smug"),
        say("`switch`는 맞는 case부터 시작해서 `break`를 만날 때까지 쭉 내려가. 이걸 **fall-through**라고 해.", "thinking", card=c3[2]),
        ask(q31, "그럼 이건?", "tease"),
        say("윤년, 사분면, 문자 분류처럼 실습에 나온 조건식은 카드에 모아 뒀어. 손코딩 전에 한 번씩 써 보기!", "determined", card=c3[3]),
        say("실습 탭에서 switch 추적기를 돌려 봐. 2월, 4월, 7월이 각각 어느 case로 들어가는지 보이지? ♡", "wink", "happy"),
    ],
    [q31, q32, q33, q34],
    [trace("c_trace_switch", "switch 월별 일수 추적", "month 값을 바꿔 가며 어느 case로 들어가는지 확인해요.", """
int days;
switch (month) {
case 2:
    days = 28;
    break;
case 4: case 6: case 9: case 11:
    days = 30;
    break;
default:
    days = 31;
}
printf("%d월은 %d일\\n", month, days);""", scenarios=[
        {"label": "month = 2", "steps": [
            st(1, {"month": "2", "days": "?"}, note="days는 아직 쓰레기값이에요."),
            st(2, {"month": "2", "days": "?"}, note="제어식 month = 2를 들고 case를 찾아요."),
            st(3, {"month": "2", "days": "?"}, note="case 2와 일치!"),
            st(4, {"month": "2", "days": "28"}, note="days = 28"),
            st(5, {"month": "2", "days": "28"}, note="break → switch를 빠져나가요."),
            st(13, {"month": "2", "days": "28"}, "2월은 28일\n", "출력!"),
        ]},
        {"label": "month = 4", "steps": [
            st(1, {"month": "4", "days": "?"}),
            st(2, {"month": "4", "days": "?"}, note="case 2와는 안 맞아요."),
            st(6, {"month": "4", "days": "?"}, note="case 4에 걸렸어요. 4·6·9·11이 같은 코드를 함께 써요 (fall-through 활용)."),
            st(7, {"month": "4", "days": "30"}, note="days = 30"),
            st(8, {"month": "4", "days": "30"}, note="break!"),
            st(13, {"month": "4", "days": "30"}, "4월은 30일\n"),
        ]},
        {"label": "month = 7", "steps": [
            st(1, {"month": "7", "days": "?"}),
            st(2, {"month": "7", "days": "?"}, note="어떤 case와도 일치하지 않아요."),
            st(9, {"month": "7", "days": "?"}, note="그래서 default로!"),
            st(10, {"month": "7", "days": "31"}, note="days = 31"),
            st(13, {"month": "7", "days": "31"}, "7월은 31일\n"),
        ]},
    ])],
)

# ───────────────────────────── Ch.4 반복문
c4 = [
    card("1. while · do-while", """
• `while (조건) { ... }` — 조건이 참인 **동안** 반복 (처음부터 거짓이면 0번)
• `do { ... } while (조건);` — 몸체를 **최소 1번** 실행 (끝의 `;` 필수!)
• 센티넬: 끝을 알리는 특수값(예: -1)이 들어올 때까지 입력받기
• 무한 루프 `while (1)` + 조건 만족 시 `break` (메뉴 프로그램 단골)
""", "5주차"),
    card("2. for 문의 실행 순서", """
• `for (초기식; 조건식; 증감식) 몸체`
• 순서: **초기식(1번만)** → 조건 → 몸체 → 증감 → 조건 → 몸체 → … → 조건 거짓이면 종료
• 루프가 끝난 뒤 변수에는 **조건을 처음 깬 값**이 남아요 (`i <= 10`이면 i = 11)
• 정해진 횟수 반복에는 for, 조건 반복에는 while이 편해요.
""", "5주차", code="""int sum = 0;
for (int i = 1; i <= 10; i++)
    sum += i;          // sum = 55"""),
    card("3. 중첩 루프 · break · continue", """
• 바깥 루프 1번에 안쪽 루프가 **처음부터 끝까지** 돌아요.
• 별 삼각형: y번째 줄에 y개 → `for (x = 1; x <= y; x++)`
• `break`: **가장 안쪽 루프 하나만** 탈출
• `continue`: 아래 문장을 건너뛰고 **다음 반복**으로 (for는 증감식으로 이동)
""", "단골 함정", warn=True),
    card("4. 손코딩 단골 반복 패턴", """
| 문제 | 핵심
| 1~n 합 / 팩토리얼 | `sum += i;` / `fact *= i;` (fact는 1로 시작!)
| a~b 사이 k의 배수 합 | `if (i % k == 0) sum += i;` (1~100의 3의 배수 합 = 1683)
| 최대공약수 (유클리드) | `while (y != 0) { r = x % y; x = y; y = r; }`
| 카운트다운 타이머 | `for (i = n; i >= 1; i--)`
| 숫자 맞히기 게임 | `do { 입력, 비교 } while (guess != answer);`
""", "실습"),
]
q41 = quiz("cm4_1", "다음 코드의 출력은?", ["0 3 6 9 | 9", "0 3 6 9 | 12", "0 3 6 9 12 | 12", "3 6 9 | 12"], 1,
           "i가 0, 3, 6, 9일 때 출력하고, 12가 되는 순간 조건(12 < 10)이 거짓이라 종료돼요. 루프 밖의 i에는 12가 남아요.",
           code='int i;\nfor (i = 0; i < 10; i += 3)\n    printf("%d ", i);\nprintf("| %d", i);',
           prog=main_prog('int i;\nfor (i = 0; i < 10; i += 3)\n    printf("%d ", i);\nprintf("| %d", i);'))
q42 = quiz("cm4_2", "다음 코드의 출력은?", ["11", "11 21 31", "11 12 13", "11 12 21 22 31 32"], 1,
           "`break`는 **안쪽 for만** 빠져나가요. 그래서 j가 2가 될 때마다 안쪽만 끝나고, 바깥 i는 3까지 계속 돌아요.",
           code='int i, j;\nfor (i = 1; i <= 3; i++) {\n    for (j = 1; j <= 3; j++) {\n        if (j == 2) break;\n        printf("%d%d ", i, j);\n    }\n}',
           prog=main_prog('int i, j;\nfor (i = 1; i <= 3; i++) {\n    for (j = 1; j <= 3; j++) {\n        if (j == 2) break;\n        printf("%d%d ", i, j);\n    }\n}'))
q43 = quiz("cm4_3", "다음 코드의 출력은?", ["0369", "12457810", "1245781011", "124578"], 1,
           "3의 배수(0, 3, 6, 9)일 때는 `continue`로 printf를 건너뛰어요. 나머지 1,2,4,5,7,8,10만 출력돼요.",
           code='for (int i = 0; i <= 10; i++) {\n    if (i % 3 == 0) continue;\n    printf("%d", i);\n}',
           prog=main_prog('for (int i = 0; i <= 10; i++) {\n    if (i % 3 == 0) continue;\n    printf("%d", i);\n}'))
q44 = quiz("cm4_4", "다음 코드의 출력은?", ["0", "1", "무한 루프", "컴파일 오류"], 1,
           "do-while은 조건을 **나중에** 검사해서 몸체가 최소 1번 실행돼요. n이 1이 된 뒤 `1 < 0`이 거짓이라 종료.",
           code='int n = 0;\ndo {\n    n++;\n} while (n < 0);\nprintf("%d", n);',
           prog=main_prog('int n = 0;\ndo {\n    n++;\n} while (n < 0);\nprintf("%d", n);'))
q45 = quiz("cm4_5", "1부터 100 사이 3의 배수의 합을 구하는 코드의 출력은?", ["1683", "1650", "1717", "5050"], 0,
           "3 + 6 + … + 99 = 3 × (1 + 2 + … + 33) = 3 × 561 = 1683. 실습 문제 그대로예요!",
           code='int sum = 0;\nfor (int i = 1; i <= 100; i++)\n    if (i % 3 == 0) sum += i;\nprintf("%d", sum);',
           prog=main_prog('int sum = 0;\nfor (int i = 1; i <= 100; i++)\n    if (i % 3 == 0) sum += i;\nprintf("%d", sum);'))
fact_steps = [st(1, {"fact": "1"}, note="곱셈 누적 변수는 0이 아니라 1로 시작!"), st(2, {"fact": "1", "i": "?"})]
f = 1
for i in range(1, 5):
    fact_steps.append(st(3, {"fact": str(f), "i": str(i)}, note=("초기식 i = 1 (딱 한 번)" if i == 1 else "증감식 i++") + f" → 조건 {i} <= 4 참"))
    f *= i
    fact_steps.append(st(4, {"fact": str(f), "i": str(i)}, note=f"fact = {f // i} × {i} = {f}"))
fact_steps.append(st(3, {"fact": "24", "i": "5"}, note="i++ → 5, 조건 5 <= 4 거짓 → 루프 종료!"))
fact_steps.append(st(6, {"fact": "24", "i": "5"}, "4! = 24\n", "루프가 끝난 뒤 i에는 5가 남아 있어요."))
ch4 = chapter(
    "c_m4", "C", "Ch.4 반복문", "Ch.4 반복문 while · do-while · for · break/continue (C익스프레스 7장 · 5주차)",
    "for의 실행 순서, 중첩 루프, break/continue를 추적하고 실습 단골 반복 패턴을 손에 익혀요.",
    "for 순서는 초기→조건→몸체→증감! break는 가장 안쪽 루프 하나만!",
    c4,
    [
        say("반복문 들어간다! 사람은 반복을 싫어하지만 컴퓨터는 반복을 제일 잘하거든.", "laugh", "happy", c4[0]),
        say("`while`은 조건부터 보고, `do-while`은 일단 한 번 실행하고 조건을 봐. 끝에 붙는 `;`도 잊지 마!", "focus", card=c4[0]),
        ask(q44, "확인 문제!", "thinking"),
        say("`for`는 **초기식 → 조건 → 몸체 → 증감** 순서로 돌아. 루프가 끝나면 변수엔 조건을 처음 깬 값이 남아.", "thinking", card=c4[1]),
        ask(q41, "그럼 마지막에 i는 몇일까?", "puzzled"),
        say("중첩 루프에서 제일 많이 틀리는 게 `break`야. **안쪽 루프 하나만** 빠져나가고 바깥은 계속 돌아!", "shocked", "error", c4[2]),
        ask(q42, "이건 진짜 자주 나와!", "determined"),
        say("배수의 합, 최대공약수, 카운트다운, 숫자 맞히기는 실습에 나온 그대로 시험에도 나와. 카드 패턴을 통째로 외워 둬.", "proud", card=c4[3]),
        say("실습 탭에서 팩토리얼 루프를 한 줄씩 돌려 봐. i랑 fact가 같이 바뀌는 리듬이 느껴질 거야 ♡", "soft_smile", "happy"),
    ],
    [q41, q42, q43, q44, q45],
    [trace("c_trace_for", "for 루프 팩토리얼 추적", "초기식 → 조건 → 몸체 → 증감 순서를 눈으로 따라가요.", """
int fact = 1;
int i;
for (i = 1; i <= 4; i++) {
    fact = fact * i;
}
printf("4! = %d\\n", fact);""", steps=fact_steps)],
)

# ───────────────────────────── Ch.5 함수(1)
c5 = [
    card("1. 함수의 구조", """
• `반환형 함수이름(매개변수 목록) { 몸체; return 값; }`
• **인수**(argument): 호출할 때 넘기는 실제 값 / **매개변수**(parameter): 그 값을 받는 변수
• 인수와 매개변수의 **개수·순서**가 맞아야 해요.
• 반환값은 **하나만**. 돌려줄 값이 없으면 반환형 `void`, 매개변수가 없으면 `(void)`
""", "6주차", code="""int get_max(int x, int y) {
    if (x > y) return x;
    return y;
}"""),
    card("2. 함수 원형 (prototype)", """
• main **아래**에 함수를 정의하면, main 위에 원형을 먼저 알려줘야 해요.
• 원형 = 함수 헤더 + `;` → `int get_max(int x, int y);`
• 매개변수 이름은 생략 가능 → `int get_max(int, int);`
• 원형이 없으면 컴파일러가 함수를 모른다고 경고/오류를 내요.
""", "6주차"),
    card("3. 값에 의한 호출 (call by value)", """
• 인수의 **값이 복사**되어 매개변수에 들어가요.
• 함수 안에서 매개변수를 바꿔도 **원래 변수는 그대로!**
• 그래서 `swap(a, b)`를 값으로 넘기면 교환이 안 돼요 → 포인터(기말 범위)에서 해결
""", "단골 함정", warn=True, code="""void inc(int x) {
    x = x + 1;        // 복사본만 증가
}
int a = 5;
inc(a);               // a는 여전히 5"""),
    card("4. 라이브러리 함수", """
| 함수 | 헤더 | 설명
| `sqrt(x)` / `pow(x, y)` | math.h | 제곱근 / x의 y제곱
| `fabs(x)` | math.h | 실수 절댓값
| `ceil(x)` / `floor(x)` | math.h | 올림 / 내림
| `rand()` | stdlib.h | 0 ~ RAND_MAX 난수
| `srand(time(NULL))` | stdlib.h, time.h | 실행마다 다른 난수
• `rand() % 45 + 1` → 1~45 (로또), `rand() % 6 + 1` → 주사위
""", "6주차"),
]
q51 = quiz("cm5_1", "다음 코드의 출력은?", ["6", "5", "0", "쓰레기값"], 1,
           "값에 의한 호출이라 `x`는 `a`의 **복사본**이에요. 복사본을 바꿔도 main의 a는 5 그대로예요.",
           code='void inc(int x) { x = x + 1; }\n\nint main(void) {\n    int a = 5;\n    inc(a);\n    printf("%d", a);\n}',
           prog=H + 'void inc(int x) { x = x + 1; }\nint main(void) { int a = 5; inc(a); printf("%d", a); return 0; }\n')
q52 = quiz("cm5_2", "`rand() % 6 + 1`이 만들 수 있는 값의 범위는?", ["0 ~ 5", "1 ~ 6", "0 ~ 6", "1 ~ 7"], 1,
           "`rand() % 6`은 0~5이고, 여기에 1을 더하면 1~6이에요. 주사위 시뮬레이션의 정석!")
q53 = quiz("cm5_3", "main 아래에 정의된 함수 `get_max`의 올바른 함수 원형은?",
           ["int get_max(int x, int y)", "int get_max(int x, int y);", "get_max(int, int);", "int get_max(x, y);"], 1,
           "원형은 함수 헤더에 **세미콜론**을 붙인 것이에요. 매개변수 이름은 생략해도 되지만 자료형은 꼭 필요해요.")
q54 = quiz("cm5_4", "다음 코드의 출력은?", ["8", "16", "4", "256"], 1,
           "안쪽부터 계산해요. `f(2)` = 4, 그다음 `f(4)` = 16.",
           code='int f(int n) { return n * n; }\n...\nprintf("%d", f(f(2)));',
           prog=H + 'int f(int n) { return n * n; }\nint main(void) { printf("%d", f(f(2))); return 0; }\n')
q55 = quiz("cm5_5", "다음 코드의 출력은? (math.h 포함)", ["2.0 -2.0", "3.0 -3.0", "3.0 -2.0", "2.0 -3.0"], 1,
           "`ceil`은 올림이라 2.1 → 3.0, `floor`는 내림이라 -2.1 → -3.0이에요. 음수의 내림은 더 작은 쪽!",
           code='printf("%.1f %.1f", ceil(2.1), floor(-2.1));',
           prog=main_prog('printf("%.1f %.1f", ceil(2.1), floor(-2.1));'))
ch5 = chapter(
    "c_m5", "C", "Ch.5 함수(1)", "Ch.5 함수 정의 · 호출 · 원형 · 라이브러리 (C익스프레스 8장 · 6주차)",
    "함수를 만들고 부르는 법, 함수 원형, 값에 의한 호출, 수학·난수 함수를 정리해요.",
    "원형은 헤더 + 세미콜론! 값으로 넘기면 원본은 안 바뀐다!",
    c5,
    [
        say("함수는 '이름 붙은 작업 묶음'이야. 같은 코드를 여러 번 쓰지 않고 이름 한 번 부르면 끝!", "excited", "happy", c5[0]),
        say("호출할 때 넘기는 값이 **인수**, 받는 쪽 변수가 **매개변수**야. 시험에서 용어 구분 문제로도 나와.", "focus", card=c5[0]),
        say("main 아래에 함수를 만들었으면 위에 **원형**을 써 줘. 헤더 끝에 세미콜론만 붙이면 돼.", "thinking", card=c5[1]),
        ask(q53, "원형 확인!", "determined"),
        say("그리고 이번 단원의 핵심 함정! C는 **값에 의한 호출**이라 함수에 넘긴 건 복사본이야. 원본은 안 바뀌어.", "shocked", "error", c5[2]),
        ask(q51, "그럼 a는?", "mischief"),
        say("라이브러리 함수도 정리해 뒀어. `rand() % n + 1` 범위 계산은 객관식 단골이야.", "soft_smile", card=c5[3]),
        ask(q52, "주사위 문제!", "tease"),
        say("실습 탭에서 함수 호출 추적기를 돌려 봐. 인수가 매개변수로 복사되고 return으로 돌아오는 길이 보일 거야 ♡", "wink", "happy"),
    ],
    [q51, q52, q53, q54, q55],
    [trace("c_trace_func", "함수 호출 · 반환 추적", "main → get_max → main으로 실행 흐름이 옮겨 가는 걸 따라가요.", """
int get_max(int x, int y) {
    if (x > y) return x;
    return y;
}
int main(void) {
    int a = 3, b = 7;
    int m = get_max(a, b);
    printf("max = %d\\n", m);
    return 0;
}""", steps=[
        st(6, note="프로그램은 항상 main부터 시작해요."),
        st(7, {"a": "3", "b": "7"}, note="main의 지역 변수 a, b"),
        st(8, {"a": "3", "b": "7"}, note="get_max(a, b) 호출! a, b의 '값'이 복사돼 넘어가요."),
        st(1, {"a": "3", "b": "7", "x": "3", "y": "7"}, note="get_max의 매개변수 x = 3, y = 7 (복사본)"),
        st(2, {"a": "3", "b": "7", "x": "3", "y": "7"}, note="3 > 7은 거짓 → 다음 줄로"),
        st(3, {"a": "3", "b": "7", "x": "3", "y": "7"}, note="return y; → 7을 들고 호출한 곳으로 돌아가요. x, y는 사라져요."),
        st(8, {"a": "3", "b": "7", "m": "7"}, note="반환값 7이 m에 저장"),
        st(9, {"a": "3", "b": "7", "m": "7"}, "max = 7\n", "출력!"),
        st(10, {"a": "3", "b": "7", "m": "7"}, note="return 0; 정상 종료"),
    ])],
)

# ───────────────────────────── Ch.6 함수(2) 변수 범위 · static · 재귀
old = legacy("route_c_part1.v1.json")["chapters"][0]
storage_card = card("2. 저장 유형: auto · static · register · extern", """
| 종류 | 생존 기간 | 초기값 | 특징
| `auto` (일반 지역) | 블록 진입 ~ 종료 | **쓰레기값** | 호출마다 새로 생성
| `static` 지역 | **프로그램 끝까지** | **0 (최초 1회만 초기화)** | 이전 값 유지
| 전역 변수 | 프로그램 끝까지 | 0 | 모든 함수가 공유
| `register` | 블록 | 쓰레기값 | CPU 레지스터 요청 (주소 `&` 불가)
| `extern` | — | — | 다른 파일의 전역 변수를 가져다 씀
""", "최빈출")
c6 = [
    card("1. 변수의 범위 (scope)", """
• **지역 변수**: 블록 `{ }` 안에서 선언 → 그 블록 안에서만 사용
• **전역 변수**: 함수 밖에서 선언 → 파일 전체에서 사용, 자동으로 0 초기화
• 이름이 같으면 **안쪽(지역)이 바깥(전역)을 가려요**.
• 매개변수도 지역 변수의 일종 (호출 시 인수 값으로 초기화)
• 여러 함수가 공통으로 쓰는 값만 전역으로, 나머지는 인수로 전달!
""", "7주차"),
    storage_card,
    card("3. 재귀 함수의 원리", """
• 함수가 **자기 자신을 호출**하는 것
• 반드시 **종료 조건**(base case)이 있어야 해요 → 없으면 스택이 넘쳐요.
• 호출할 때마다 매개변수·지역 변수가 새로 만들어져 쌓여요 (스택).
• 재귀 호출 **앞**의 printf는 내려가면서 실행, **뒤**의 printf는 돌아오면서 역순으로 실행!
""", "7주차"),
    card("4. 핵심 재귀 3종", old["cards"][3]["body_bbcode"].replace("[color=#34d399]", "").replace("[/color]", ""), "7주차",
         code=old["cards"][3]["code"]),
]
c6[3]["body_bbcode"] = "• 팩토리얼: `n * fact(n - 1)`, 종료 조건 `n <= 1`\n• 최대공약수: `gcd(y, x % y)`, 종료 조건 `y == 0`\n• 2진수 출력: 재귀 호출 **뒤**에 printf → 역순 출력 (9 → 1001)"
q61 = dict(old["quizzes"][0])   # q1_1 static (kept id)
q61["question"] = fmt("다음 코드에서 `sub()`를 3번 호출했을 때 출력은?")
q62 = quiz("cm6_2", "`f(3)`을 호출했을 때 출력은?", ["321", "321123", "123321", "3210123"], 1,
           "재귀 호출 **앞**의 printf는 내려가면서 3, 2, 1을 찍고, **뒤**의 printf는 돌아오면서 1, 2, 3을 찍어요.",
           code='void f(int n) {\n    if (n == 0) return;\n    printf("%d", n);\n    f(n - 1);\n    printf("%d", n);\n}',
           prog=H + 'void f(int n) { if (n == 0) return; printf("%d", n); f(n - 1); printf("%d", n); }\nint main(void) { f(3); return 0; }\n')
q63 = quiz("cm6_3", "다음 코드의 출력은?", ["10 10", "20 20", "20 10", "10 20"], 2,
           "f 안의 `int x = 20;`은 전역 x를 **가리는** 지역 변수예요. f가 끝나면 사라지고, main에서는 전역 x(10)가 보여요.",
           code='int x = 10;\nvoid f(void) {\n    int x = 20;\n    printf("%d ", x);\n}\nint main(void) {\n    f();\n    printf("%d", x);\n}',
           prog=H + 'int x = 10;\nvoid f(void) { int x = 20; printf("%d ", x); }\nint main(void) { f(); printf("%d", x); return 0; }\n')
q64 = dict(old["quizzes"][2])   # q1_3 print_bin (kept id)
q64["question"] = fmt("`print_bin(9)`를 호출했을 때 출력은?")
q65 = quiz("cm6_5", "다음 코드의 출력은?", ["45", "55", "10", "무한 재귀"], 1,
           "sum(10) = 10 + sum(9) = … = 10 + 9 + … + 1 + sum(0) = 55. 종료 조건 `n <= 0`에서 0을 반환해요.",
           code='int sum(int n) {\n    if (n <= 0) return 0;\n    return n + sum(n - 1);\n}\n...\nprintf("%d", sum(10));',
           prog=H + 'int sum(int n) { if (n <= 0) return 0; return n + sum(n - 1); }\nint main(void) { printf("%d", sum(10)); return 0; }\n')
for q in (q61, q64):
    q["npc_correct"] = "정답! 이 감각 그대로 시험장까지 가져가자 ♡"
    q["npc_wrong"] = "괜찮아, 지금 틀려본 게 시험장에선 안 틀리는 비결이야. 오답노트에 챙겨둘게!"
ch6 = chapter(
    "c_m6", "C", "Ch.6 함수(2) 범위·static·재귀", "Ch.6 변수의 범위 · 저장 유형(static) · 재귀 (C익스프레스 9장 · 7주차)",
    "지역/전역 범위, static 지역 변수, 재귀 호출의 실행 순서까지 중간고사 마지막 단원을 끝내요.",
    "static은 딱 한 번만 초기화! 재귀는 종료 조건부터 쓰기!",
    c6,
    [
        say("중간고사 마지막 단원이야, {name}! 변수에도 '사는 곳'과 '사는 기간'이 있다는 얘기부터 할게.", "determined", card=c6[0]),
        say("블록 안에서 만든 지역 변수는 블록 밖에선 안 보여. 이름이 같으면 안쪽이 바깥을 **가려**.", "focus", card=c6[0]),
        ask(q63, "그럼 이건?", "puzzled"),
        say("이제 교수님 최애! 함수 안의 `static int s = 0;`은 **딱 한 번만** 초기화되고 값이 계속 살아남아.", "smug", card=c6[1]),
        ask(q61, "바로 확인!", "mischief"),
        say("마지막은 **재귀**. 자기 자신을 부르는 함수인데, 종료 조건이 없으면 끝없이 내려가다 터져 버려!", "panic", "error", c6[2]),
        say("printf가 재귀 호출 **앞**에 있으면 내려가면서, **뒤**에 있으면 돌아오면서 출력돼. 이게 순서 문제의 전부야.", "thinking", card=c6[2]),
        ask(q62, "마지막 문제!", "determined"),
        say("이걸로 중간고사 범위 끝! 실습 탭에서 static이랑 재귀 시뮬레이터 돌려 보고, 보스전으로 실력 확인하자 ♡", "proud", "happy", c6[3]),
    ],
    [q61, q62, q63, q64, q65],
    [{"id": "c_static", "title": "static vs auto & 재귀 print_bin(9)"}],
)

CHAPTERS = [ch1, ch2, ch3, ch4, ch5, ch6]

if __name__ == "__main__":
    verify(CHAPTERS)
    r = load("route_c_part1.json")
    r["title"] = "첫 만남"
    r["tagline"] = "1~7주차 · 자료형 · 연산자 · 조건문 · 반복문 · 함수 · static · 재귀"
    r["chapters"] = CHAPTERS
    r["opening"] = [
        say("안녕, {name}! 난 **C++ 예제쨩**이야. 오늘부터 시험 끝날 때까지 1:1 전담 코딩 파트너가 되어줄게 ♡", "excited", "happy",
            card("C Part.1 — 첫 만남", "C언어 **중간고사 범위**(1~7주차)를 처음부터 차근차근 다져요.\n• 참고: C익스프레스, 강의자료")),
        say("내 이름이 C++ 예제쨩인데 왜 C부터 하냐고? 흥, 내 뿌리인 C를 제대로 알아야 나중에 내 진짜 모습도 이해할 수 있거든!", "pout",
            card=card("학습 목표", "• Ch.1 C 시작 · 자료형\n• Ch.2 수식과 연산자\n• Ch.3 조건문\n• Ch.4 반복문\n• Ch.5 함수(1)\n• Ch.6 함수(2) 범위 · static · 재귀")),
    ]
    r["ending"] = [
        say("C Part.1 완료!! 자료형부터 재귀까지, 중간고사 범위를 이렇게 깔끔하게 통과하다니. 생각보다 훨씬 든든한걸? ♡", "lovestruck", "happy",
            card("ENDING UNLOCKED — 첫 만남 클리어!", "추억 앨범에 **Memory #01 — 노을 진 실습실의 첫 컴파일** CG가 해금되었어요!"),
            code="// Route 1 Clear! Next: C Part.2 — 너의 주소를 알고 싶어"),
    ]
    save("route_c_part1.json", r)
    print("wrote", len(CHAPTERS), "chapters")
