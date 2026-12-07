"""Midterm boss battles (c_mid, cpp_mid). The finals (c_boss, cpp_boss) are kept as they were.
Run: python3 tools/author/bosses.py
"""
from vnlib import strip_refs, quiz, verify, load, save

CH = "#include <stdio.h>\n#include <math.h>\n"
CPPH = "#include <iostream>\n#include <string>\nusing namespace std;\n"


def cm(body, pre=""):
    return CH + pre + "\nint main(void) {\n" + body + "\nreturn 0;\n}\n"


def b(qid, tag, *a, **k):
    q = quiz(qid, *a, **k)
    q["tag"] = tag
    return q


C_MID = [
    b("cmid_01", "Ch.1 자료형", "다음 코드의 출력은?", ["10 8 16", "10 10 10", "12 10 16", "10 8 10"], 0,
      "10은 10진수, 010은 8진수(=8), 0x10은 16진수(=16)예요.",
      code='printf("%d %d %d", 10, 010, 0x10);', prog=cm('printf("%d %d %d", 10, 010, 0x10);')),
    b("cmid_02", "Ch.1 자료형", "다음 코드의 출력은?", ["65535", "-1", "0", "1"], 0,
      "unsigned short는 음수를 표현할 수 없어서 0 - 1이 최댓값 65535로 넘어가요.",
      code='unsigned short u = 0;\nu = u - 1;\nprintf("%u", u);', prog=cm('unsigned short u = 0;\nu = u - 1;\nprintf("%u", u);')),
    b("cmid_03", "Ch.2 연산자", "다음 코드의 출력은?", ["2.50", "2.00", "3.00", "2"], 1,
      "`a / b`가 정수 나눗셈으로 2가 된 다음 double에 저장돼요. 2.5를 원하면 `(double)a / b`.",
      code='int a = 5, b = 2;\ndouble r = a / b;\nprintf("%.2f", r);', prog=cm('int a = 5, b = 2;\ndouble r = a / b;\nprintf("%.2f", r);')),
    b("cmid_04", "Ch.2 연산자", "다음 코드의 출력은?", ["1 1", "1 2", "0 1", "1 0"], 0,
      "`||`의 왼쪽 `x > 0`이 이미 참이라 오른쪽 `++y`는 실행되지 않아요. r = 1, y = 1.",
      code='int x = 3, y = 1;\nint r = (x > 0) || (++y > 0);\nprintf("%d %d", r, y);',
      prog=cm('int x = 3, y = 1;\nint r = (x > 0) || (++y > 0);\nprintf("%d %d", r, y);')),
    b("cmid_05", "Ch.2 연산자", "다음 코드의 출력은?", ["2 14 12", "2 12 14", "14 2 12", "6 10 4"], 0,
      "10 = 1010, 6 = 0110. AND = 0010(2), OR = 1110(14), XOR = 1100(12).",
      code='int a = 10, b = 6;\nprintf("%d %d %d", a & b, a | b, a ^ b);',
      prog=cm('int a = 10, b = 6;\nprintf("%d %d %d", a & b, a | b, a ^ b);')),
    b("cmid_06", "Ch.3 조건문", "다음 코드의 출력은?", ["B", "BC", "C", "D"], 3,
      "'x'는 어떤 case와도 일치하지 않아서 default로 가요.",
      code="char c = 'x';\nswitch (c) {\ncase 'a': printf(\"A\");\ncase 'b': printf(\"B\");\ncase 'c': printf(\"C\"); break;\ndefault: printf(\"D\");\n}",
      prog=cm("char c = 'x';\nswitch (c) {\ncase 'a': printf(\"A\");\ncase 'b': printf(\"B\");\ncase 'c': printf(\"C\"); break;\ndefault: printf(\"D\");\n}")),
    b("cmid_07", "Ch.3 조건문", "score가 85일 때 출력은?", ["A", "B", "BC", "C"], 1,
      "큰 값부터 검사하는 else-if 체인이에요. 85 >= 90은 거짓, 85 >= 80은 참이라 B를 출력하고 끝나요.",
      code='int score = 85;\nif (score >= 90) printf("A");\nelse if (score >= 80) printf("B");\nelse if (score >= 70) printf("C");\nelse printf("F");',
      prog=cm('int score = 85;\nif (score >= 90) printf("A");\nelse if (score >= 80) printf("B");\nelse if (score >= 70) printf("C");\nelse printf("F");')),
    b("cmid_08", "Ch.4 반복문", "다음 코드의 출력은?", ["4", "5", "6", "15"], 1,
      "i = 5, 4, 3, 2, 1일 때 각각 cnt가 1씩 증가해서 5번 반복해요.",
      code='int i, cnt = 0;\nfor (i = 5; i > 0; i--)\n    cnt++;\nprintf("%d", cnt);', prog=cm('int i, cnt = 0;\nfor (i = 5; i > 0; i--)\n    cnt++;\nprintf("%d", cnt);')),
    b("cmid_09", "Ch.4 반복문", "다음 코드가 출력하는 *의 개수는?", ["6", "9", "10", "3"], 0,
      "y번째 줄에 y개씩 찍어요. 1 + 2 + 3 = 6개.",
      code='for (int y = 1; y <= 3; y++) {\n    for (int x = 1; x <= y; x++)\n        printf("*");\n    printf("\\n");\n}'),
    b("cmid_10", "Ch.4 반복문", "다음 코드의 출력은? (유클리드 호제법)", ["6", "12", "18", "3"], 0,
      "48, 18 → 18, 12 → 12, 6 → 6, 0. y가 0이 되면 x(6)가 최대공약수예요.",
      code='int x = 48, y = 18, r;\nwhile (y != 0) {\n    r = x % y;\n    x = y;\n    y = r;\n}\nprintf("%d", x);',
      prog=cm('int x = 48, y = 18, r;\nwhile (y != 0) {\n    r = x % y;\n    x = y;\n    y = r;\n}\nprintf("%d", x);')),
    b("cmid_11", "Ch.5 함수", "다음 코드의 출력은?", ["3 7", "7 3", "3 3", "7 7"], 0,
      "값에 의한 호출이라 swap 안에서 바뀐 건 복사본뿐이에요. main의 a, b는 그대로!",
      code='void swap(int x, int y) { int t = x; x = y; y = t; }\n...\nint a = 3, b = 7;\nswap(a, b);\nprintf("%d %d", a, b);',
      prog=CH + 'void swap(int x, int y) { int t = x; x = y; y = t; }\nint main(void) { int a = 3, b = 7; swap(a, b); printf("%d %d", a, b); return 0; }\n'),
    b("cmid_12", "Ch.6 static·재귀", "다음 코드의 출력은?", ["1 1 1", "1 2 3", "0 1 2", "3 3 3"], 1,
      "static 지역 변수 cnt는 최초 1회만 0으로 초기화되고 값이 유지돼요. 1, 2, 3.",
      code='int counter(void) {\n    static int cnt = 0;\n    return ++cnt;\n}\n...\nprintf("%d ", counter());  // 3번',
      prog=CH + 'int counter(void) { static int cnt = 0; return ++cnt; }\nint main(void) { int a = counter(); int b = counter(); int c = counter(); printf("%d %d %d", a, b, c); return 0; }\n'),
    b("cmid_13", "Ch.6 static·재귀", "fact(5)의 반환값은?", ["24", "120", "15", "720"], 1,
      "5 × 4 × 3 × 2 × 1 = 120. 종료 조건 n <= 1에서 1을 반환해요.",
      code='int fact(int n) {\n    if (n <= 1) return 1;\n    return n * fact(n - 1);\n}',
      prog=CH + 'int fact(int n) { if (n <= 1) return 1; return n * fact(n - 1); }\nint main(void) { printf("%d", fact(5)); return 0; }\n'),
]

CPP_MID = [
    b("cppmid_01", "Ch.1 기본", "다음 코드의 출력은?", ["C++20", "C++ 20", "C++2", "20C++"], 0,
      "`<<`는 왼쪽부터 차례로 출력해요. 공백을 따로 넣지 않았으니 붙어서 나와요.",
      code='string s = "C++";\nint n = 20;\ncout << s << n;', prog=CPPH + 'int main() { string s = "C++"; int n = 20; cout << s << n; }\n', lang="cpp"),
    b("cppmid_02", "Ch.1 기본", "공백이 포함된 한 줄을 string s에 입력받는 문장은?",
      ["cin >> s;", "getline(cin, s);", "cin.getline(s);", "scanf(\"%s\", s);"], 1,
      "string에 한 줄 전체를 받으려면 `getline(cin, s)`. char 배열이면 `cin.getline(buf, 100)`이에요."),
    b("cppmid_03", "Ch.2 클래스", "다음 코드의 출력은?", ["123~3~2~1", "123~1~2~3", "321~1~2~3", "123"], 0,
      "생성은 1, 2, 3 순서, 소멸은 그 **반대** 3, 2, 1 순서예요.",
      code='class T {\n    int n;\npublic:\n    T(int x) : n(x) { cout << n; }\n    ~T() { cout << "~" << n; }\n};\nint main() { T a(1), b(2), c(3); }',
      prog=CPPH + 'class T { int n; public: T(int x) : n(x) { cout << n; } ~T() { cout << "~" << n; } };\nint main() { T a(1), b(2), c(3); }\n', lang="cpp"),
    b("cppmid_04", "Ch.2 클래스", "다음 중 컴파일 오류가 나는 것은?",
      ["Point a(1, 2);", "Point b;", "a.show();", "Point c = Point(3, 4);"], 1,
      "생성자 `Point(int, int)`만 있으면 기본 생성자가 자동으로 만들어지지 않아서 `Point b;`가 오류예요.",
      code='class Point {\n    int x, y;\npublic:\n    Point(int a, int b) { x = a; y = b; }\n    void show() { cout << x << y; }\n};'),
    b("cppmid_05", "Ch.2 클래스", "멤버에 접근 지정자를 쓰지 않았을 때 class와 struct의 기본 접근은?",
      ["둘 다 private", "class는 private, struct는 public", "class는 public, struct는 private", "둘 다 public"], 1,
      "class의 기본은 private, struct의 기본은 public이에요. 이게 둘의 유일한 차이!"),
    b("cppmid_06", "Ch.3 객체 포인터", "다음 코드의 출력은?", ["10", "20", "30", "쓰레기값"], 2,
      "p는 c를 가리켜요. `p->r = 30`은 c.r을 30으로 바꿔요.",
      code='class C { public: int r = 10; };\nC c;\nC *p = &c;\np->r = 30;\ncout << c.r;',
      prog=CPPH + 'class C { public: int r = 10; };\nint main() { C c; C *p = &c; p->r = 30; cout << c.r; }\n', lang="cpp"),
    b("cppmid_07", "Ch.3 동적 생성", "`Circle *arr = new Circle[5];`의 올바른 반환은?",
      ["delete arr;", "delete [] arr;", "free(arr);", "delete arr[5];"], 1,
      "new로 만든 배열은 `delete []`로 반환해야 모든 원소의 소멸자가 호출돼요."),
    b("cppmid_08", "Ch.3 string", "다음 코드의 출력은?", ["5 Yeze", "4 Yeze", "4 eze", "5 eze"], 1,
      "`length()`는 글자 수를 돌려줘요. \"Yeze\"는 4글자예요.",
      code='string s = "Yeze";\ncout << s.length() << " " << s;', prog=CPPH + 'int main() { string s = "Yeze"; cout << s.length() << " " << s; }\n', lang="cpp"),
    b("cppmid_09", "Ch.4 참조", "다음 코드의 출력은?", ["5", "6", "7", "10"], 2,
      "참조 매개변수 `int &x`는 원본 n의 별명이에요. 두 번 호출되어 5 → 6 → 7.",
      code='void inc(int &x) { x++; }\nint n = 5;\ninc(n);\ninc(n);\ncout << n;',
      prog=CPPH + 'void inc(int &x) { x++; }\nint main() { int n = 5; inc(n); inc(n); cout << n; }\n', lang="cpp"),
    b("cppmid_10", "Ch.4 복사 생성자", "복사 생성자가 호출되지 **않는** 경우는?",
      ["T b(a);", "T b = a;", "void f(T t) 에 f(a) 호출", "void g(T &t) 에 g(a) 호출"], 3,
      "참조로 넘기면 복사본을 만들지 않으니 복사 생성자가 호출되지 않아요."),
    b("cppmid_11", "Ch.5 함수 중복", "다음 코드의 출력은?", ["3 3.5", "3 3", "3.5 3.5", "컴파일 오류"], 0,
      "인자 타입에 맞는 함수가 선택돼요. int 버전은 3, double 버전은 3.5.",
      code='int add(int a, int b) { return a + b; }\ndouble add(double a, double b) { return a + b; }\ncout << add(1, 2) << " " << add(1.5, 2.0);',
      prog=CPPH + 'int add(int a, int b) { return a + b; }\ndouble add(double a, double b) { return a + b; }\nint main() { cout << add(1, 2) << " " << add(1.5, 2.0); }\n', lang="cpp"),
    b("cppmid_12", "Ch.5 static", "다음 코드의 출력은?", ["1 1", "2 2", "1 2", "0 2"], 1,
      "static 멤버 n은 모든 객체가 공유해요. 두 객체가 생성되어 n = 2이고, 어느 쪽으로 읽어도 같아요.",
      code='class A {\npublic:\n    static int n;\n    A() { n++; }\n};\nint A::n = 0;\nA x, y;\ncout << x.n << " " << A::n;',
      prog=CPPH + 'class A { public: static int n; A() { n++; } };\nint A::n = 0;\nint main() { A x, y; cout << x.n << " " << A::n; }\n', lang="cpp"),
    b("cppmid_13", "Ch.6 연산자 중복", "`a + b`를 멤버 함수로 중복했을 때 실제 호출 모양은?",
      ["operator+(a, b)", "a.operator+(b)", "b.operator+(a)", "+(a, b)"], 1,
      "멤버 함수로 만든 연산자는 **왼쪽 피연산자**의 멤버 함수로 호출돼요: `a.operator+(b)`."),
]

if __name__ == "__main__":
    verify([{"quizzes": C_MID}, {"quizzes": CPP_MID}])
    d = load("boss_battles.json")
    d = {"c_mid": C_MID, "c_boss": d["c_boss"], "cpp_mid": CPP_MID, "cpp_boss": d["cpp_boss"]}
    save("boss_battles.json", strip_refs(d))
    print({k: len(v) for k, v in d.items()})
