"""C++ Part.1 — 중간고사 범위 (1~7주차, 명품 C++ 1~7장).
New Ch.1~Ch.5 + legacy chap9 (프렌드·연산자 중복) as Ch.6.
Run: python3 tools/author/cpp_part1.py
"""
from vnlib import *
from restructure import relabel_cpp

H = "#include <iostream>\n#include <string>\nusing namespace std;\n"


def prog(body, pre=""):
    return H + pre + "\nint main() {\n" + body + "\nreturn 0;\n}\n"


def q(*a, **k):
    k.setdefault("lang", "cpp")
    return quiz(*a, **k)


# ───────────────────────────── Ch.1 C++ 시작 · 기본
k1 = [
    card("1. C++ 프로그램의 기본 요소", """
• `#include <iostream>` : cout, cin, endl이 선언된 헤더
• `cout << "Hi" << endl;` — `<<`는 **스트림 삽입 연산자** (오른쪽 값을 왼쪽 스트림에 넣기)
• `cin >> n;` — `>>`는 **스트림 추출 연산자**, scanf와 달리 `&`가 필요 없어요.
• `<<`는 원래 시프트 연산자인데 iostream에서 **재정의**된 거예요.
• `endl`은 줄바꿈 + 버퍼 비우기, `'\\n'`은 줄바꿈만
""", "1~2주차", code="""#include <iostream>
using namespace std;

int main() {
    int n;
    cout << "정수 입력: ";
    cin >> n;
    cout << n << "의 제곱은 " << n * n << endl;
    return 0;
}"""),
    card("2. 이름 공간 (namespace)", """
• 서로 다른 개발자가 같은 이름을 써도 **충돌하지 않게** 구역을 나누는 것
• 표준 라이브러리의 이름(cout, cin, endl, string)은 모두 `std` 안에 있어요.
• 쓰는 법: `std::cout` 처럼 매번 붙이거나, `using namespace std;`로 생략
• 범위 지정 연산자 `::` — "어느 이름 공간의 것인지"를 가리켜요.
""", "2주차"),
    card("3. 문자열 입력: char 배열 vs string", """
| 방법 | 코드 | 특징
| `cin >>` | `cin >> name;` | **공백 전까지만** 읽음
| `cin.getline` | `cin.getline(addr, 100);` | char 배열, 공백 포함 한 줄
| `getline` | `getline(cin, s);` | string, 공백 포함 한 줄
• `string`은 크기 제한 없이 `+`로 연결, `==`로 비교, `s.length()`로 길이
• C 문자열 비교는 `strcmp`, string은 그냥 `==`
""", "단골 함정", warn=True),
    card("4. C++의 bool과 기타 기본기", """
• `bool` 타입: `true`(1) / `false`(0). cout으로 찍으면 1, 0
• `cout << boolalpha;`를 쓰면 true / false 글자로 출력
• 변수는 블록 어디서나 선언 가능, `for (int i = 0; ...)`
• C++에서도 printf/scanf를 쓸 수는 있지만, 시험 손코딩은 cout/cin으로!
""", "2주차"),
]
p11 = q("cpm1_1", "키보드로 `Kim Yeze`를 입력했을 때 출력은?", ["Kim Yeze!", "Kim!", "Yeze!", "Kim Yeze"], 1,
        "`cin >>`은 **공백 전까지만** 읽어요. 그래서 name에는 Kim만 들어가요. 한 줄 전체는 `getline(cin, name)`!",
        code='string name;\ncin >> name;          // 입력: Kim Yeze\ncout << name << "!";')
p12 = q("cpm1_2", "다음 코드의 출력은?", ["1 0", "true false", "1 1", "0 1"], 0,
        "bool을 그냥 cout으로 출력하면 true는 1, false는 0으로 나와요. 글자로 보려면 `boolalpha`!",
        code='bool a = (3 > 2), b = (2 > 3);\ncout << a << " " << b;',
        prog=prog('bool a = (3 > 2), b = (2 > 3);\ncout << a << " " << b;'))
p13 = q("cpm1_3", "다음 코드의 출력은?", ["CC++", "C++C", "C + C++", "C++"], 0,
        "string은 `+`로 이어 붙일 수 있어요. \"C\" + \"C++\" = \"CC++\".",
        code='string a = "C", b = "C++";\ncout << a + b;',
        prog=prog('string a = "C", b = "C++";\ncout << a + b;'))
p14 = q("cpm1_4", "`using namespace std;`가 없을 때 올바른 문장은?",
        ['cout << "Hi";', 'std::cout << "Hi";', 'std.cout << "Hi";', 'std->cout << "Hi";'], 1,
        "이름 공간을 지정할 때는 범위 지정 연산자 `::`를 써요. `std::cout`, `std::endl`.")
p15 = q("cpm1_5", "다음 코드의 출력은?", ["5 10", "10 5", "5", "15"], 0,
        "`<<`는 왼쪽부터 차례로 스트림에 넣어요. 연쇄해서 여러 값을 한 번에 출력할 수 있어요.",
        code='int x = 5;\ncout << x << " " << x * 2;',
        prog=prog('int x = 5;\ncout << x << " " << x * 2;'))
cch1 = chapter(
    "cpp_m1", "C++", "Ch.1 C++ 시작·기본", "Ch.1 C++ 시작 · 기본 입출력 · namespace · string (명품 C++ 1~2장 · 1~2주차)",
    "cout/cin, 이름 공간, 문자열 입력처럼 C++의 첫걸음을 C와 비교하며 정리해요.",
    "cin >>은 공백 전까지! 한 줄은 getline(cin, s)!",
    k1,
    [
        say("드디어 내 차례야, {name}! C++ Part.1은 **중간고사 범위**, 1주차부터 7주차까지야.", "triumph", "happy", k1[0]),
        say("printf 대신 `cout <<`, scanf 대신 `cin >>`. 특히 cin에는 `&`가 필요 없다는 거, C랑 제일 다른 점이야.", "focus", card=k1[0]),
        say("`std`는 표준 라이브러리 이름들이 사는 동네야. `std::cout`처럼 주소를 붙이거나 `using namespace std;`로 생략해.", "soft_smile", card=k1[1]),
        ask(p14, "확인!", "thinking"),
        say("!!함정!! `cin >> name`은 공백을 만나면 멈춰. 이름이나 주소처럼 띄어쓰기가 있으면 `getline`을 써야 해.", "shocked", "error", k1[2]),
        ask(p11, "그럼 이건?", "mischief"),
        say("string은 C 문자열보다 훨씬 편해. `+`로 붙이고 `==`로 비교하고, 크기 걱정도 없어.", "laugh", "happy", k1[2]),
        ask(p13, "몸풀기!", "wink"),
        say("실습 탭에서 cout 연쇄 출력이 어떻게 쌓이는지 한 줄씩 봐 봐 ♡", "soft_smile", "happy", k1[3]),
    ],
    [p11, p12, p13, p14, p15],
    [trace("cpp_trace_io", "cout 연쇄 · string 추적", "`<<`가 왼쪽부터 차례로 출력을 쌓는 모습을 봐요.", """
#include <iostream>
#include <string>
using namespace std;
int main() {
    string name = "Yeze";
    int age = 20;
    name = name + "짱";
    cout << name << " ";
    cout << age + 1 << endl;
    cout << (name == "Yeze짱") << endl;
}""", steps=[
        st(5, {"name": '"Yeze"'}, note="string 객체 생성"),
        st(6, {"name": '"Yeze"', "age": "20"}),
        st(7, {"name": '"Yeze짱"', "age": "20"}, note="+ 로 문자열 연결"),
        st(8, {"name": '"Yeze짱"', "age": "20"}, "Yeze짱 ", "name, 그다음 공백이 스트림에 들어가요."),
        st(9, {"name": '"Yeze짱"', "age": "20"}, "21\n", "age + 1을 계산해서 출력하고 endl로 줄바꿈"),
        st(10, {"name": '"Yeze짱"', "age": "20"}, "1\n", "string은 == 로 비교! 참이라 1이 출력돼요."),
    ])],
)

# ───────────────────────────── Ch.2 클래스와 객체
k2 = [
    card("1. 클래스 = 설계도, 객체 = 실체", """
• 클래스는 **멤버 변수(상태)** + **멤버 함수(행동)** 를 묶은 틀
• **캡슐화**: 데이터를 숨기고 필요한 함수만 공개해서 외부로부터 보호
• 접근 지정자: `private`(기본값, 클래스 안에서만), `public`(어디서나), `protected`(상속에서)
• 클래스 선언 끝의 `};` 세미콜론 필수!
• 선언부(.h)와 구현부(.cpp)를 나누고, 구현부는 `Circle::getArea()`처럼 `::`로 소속 표시
""", "3주차", code="""class Circle {
public:
    int radius;
    double getArea();
};
double Circle::getArea() {
    return 3.14 * radius * radius;
}"""),
    card("2. 생성자", """
• 객체가 생성될 때 **딱 한 번** 자동 호출, 이름 = 클래스 이름
• **리턴 타입이 없어요** (void도 안 됨!)
• 여러 개 중복 가능 → 인자에 맞는 하나만 실행
• 생성자가 **하나도 없으면** 컴파일러가 기본 생성자를 자동으로 만들어 줘요.
• 하나라도 만들면 기본 생성자는 자동 생성 안 됨 → `Circle c;` 오류!
• 위임 생성자: `Circle() : Circle(1) { }` / 멤버 초기화 리스트: `Circle(int r) : radius(r) { }`
""", "단골 함정", warn=True),
    card("3. 소멸자와 생성·소멸 순서", """
• 소멸자 `~Circle()` — 객체가 사라질 때 자동 호출, 매개변수·리턴 없음, **딱 하나**
• 지역 객체는 함수가 끝날 때, 전역 객체는 프로그램이 끝날 때 소멸
• 소멸 순서는 생성의 **반대** (나중에 만든 것부터)
• 전역 객체가 main보다 먼저 생성되고, main이 끝난 뒤 소멸
""", "3주차"),
    card("4. 인라인 함수 · struct", """
• `inline int square(int x) { return x * x; }` — 호출 대신 코드를 그 자리에 펼쳐 오버헤드 제거
• 짧은 함수에만! 클래스 선언부 안에 구현한 멤버 함수는 **자동 인라인**
• C++ `struct`도 멤버 함수·생성자를 가질 수 있어요.
• class와 struct의 유일한 차이: **기본 접근 지정** (class는 private, struct는 public)
""", "3주차"),
]
p21 = q("cpm2_1", "다음 코드의 출력은?", ["AB~B~A", "AB~A~B", "BA~A~B", "AB"], 0,
        "a, b 순서로 생성되고 main이 끝날 때 **반대 순서**(b → a)로 소멸돼요.",
        code='class T {\n    char n;\npublic:\n    T(char c) { n = c; cout << n; }\n    ~T() { cout << "~" << n; }\n};\nint main() {\n    T a(\'A\'), b(\'B\');\n}',
        prog=H + 'class T { char n; public: T(char c) { n = c; cout << n; } ~T() { cout << "~" << n; } };\nint main() { T a(\'A\'), b(\'B\'); }\n')
p22 = q("cpm2_2", "다음 코드에서 컴파일 오류가 나는 줄은?", ["Circle a(3);", "Circle b;", "a.radius = 5;", "오류 없음"], 1,
        "생성자 `Circle(int r)`을 하나라도 만들면 컴파일러가 **기본 생성자를 만들어 주지 않아요**. 그래서 `Circle b;`가 오류!",
        code='class Circle {\npublic:\n    int radius;\n    Circle(int r) { radius = r; }\n};\nCircle a(3);\nCircle b;\na.radius = 5;')
p23 = q("cpm2_3", "생성자에 대한 설명으로 **틀린** 것은?",
        ["생성자 이름은 클래스 이름과 같다", "생성자는 void를 리턴 타입으로 써야 한다", "생성자는 여러 개 중복할 수 있다", "객체 생성 시 한 번만 호출된다"], 1,
        "생성자는 **리턴 타입 자체가 없어요**. void도 쓰면 안 돼요!")
p24 = q("cpm2_4", "다음 코드의 출력은?", ["0", "1", "10", "컴파일 오류"], 2,
        "위임 생성자예요. `Box()`가 `Box(10)`에게 초기화를 맡겨서 w가 10이 돼요.",
        code='class Box {\npublic:\n    int w;\n    Box() : Box(10) { }\n    Box(int x) : w(x) { }\n};\nBox b;\ncout << b.w;',
        prog=H + 'class Box { public: int w; Box() : Box(10) { } Box(int x) : w(x) { } };\nint main() { Box b; cout << b.w; }\n')
p25 = q("cpm2_5", "class와 struct의 차이로 옳은 것은?",
        ["struct는 멤버 함수를 가질 수 없다", "struct의 기본 접근 지정은 public, class는 private이다", "struct는 생성자를 가질 수 없다", "차이가 전혀 없다"], 1,
        "C++ struct는 멤버 함수와 생성자를 모두 가질 수 있어요. 차이는 **기본 접근 지정**뿐!")
cch2 = chapter(
    "cpp_m2", "C++", "Ch.2 클래스와 객체", "Ch.2 클래스와 객체 · 생성자 · 소멸자 · 접근 지정 (명품 C++ 3장 · 3주차)",
    "클래스 작성, 생성자/소멸자 규칙, 생성·소멸 순서, 인라인과 struct까지 객체지향의 첫 단원을 끝내요.",
    "생성자는 리턴 타입 없음! 생성자를 하나라도 만들면 기본 생성자는 사라짐!",
    k2,
    [
        say("이제 진짜 객체지향이야! **클래스**는 설계도, **객체**는 그 설계도로 찍어 낸 실체야.", "excited", "happy", k2[0]),
        say("멤버는 기본이 `private`이라 밖에서 못 건드려. 이렇게 데이터를 감싸서 보호하는 게 **캡슐화**야.", "focus", card=k2[0]),
        say("생성자는 객체가 태어날 때 딱 한 번 불려. 리턴 타입이 **아예 없다**는 거, 꼭 기억해!", "determined", card=k2[1]),
        ask(p23, "확인!", "thinking"),
        say("!!시험 단골!! 생성자를 하나라도 직접 만들면 기본 생성자는 자동으로 안 생겨. 그래서 `Circle b;`가 오류가 나.", "panic", "error", k2[1]),
        ask(p22, "어느 줄일까?", "mischief"),
        say("소멸자는 객체가 사라질 때 불리고, 순서는 생성의 **정반대**야. 나중에 태어난 객체가 먼저 사라져.", "thinking", card=k2[2]),
        ask(p21, "출력 순서 문제!", "smug"),
        say("실습 탭에서 생성자·소멸자가 언제 불리는지 직접 추적해 봐. 순서 문제는 눈으로 한 번 보면 안 틀려 ♡", "wink", "happy", k2[3]),
    ],
    [p21, p22, p23, p24, p25],
    [trace("cpp_trace_ctor", "생성자 · 소멸자 호출 순서 추적", "객체가 언제 태어나고 언제 사라지는지 한 줄씩 따라가요.", """
class T {
    char n;
public:
    T(char c) { n = c; cout << "생성" << n << " "; }
    ~T() { cout << "소멸" << n << " "; }
};
void f() {
    T c('C');
}
int main() {
    T a('A');
    f();
    T b('B');
}""", steps=[
        st(11, {"살아있는 객체": "-"}, note="main 시작"),
        st(4, {"살아있는 객체": "a"}, "생성A ", "a 생성 → 생성자 호출"),
        st(12, {"살아있는 객체": "a"}, note="f() 호출"),
        st(4, {"살아있는 객체": "a, c"}, "생성C ", "f 안의 지역 객체 c 생성"),
        st(9, {"살아있는 객체": "a"}, "소멸C ", "f가 끝나면서 지역 객체 c 소멸!"),
        st(13, {"살아있는 객체": "a, b"}, "생성B ", "b 생성"),
        st(14, {"살아있는 객체": "a"}, "소멸B ", "main 종료: 생성의 반대 순서로 b부터 소멸"),
        st(14, {"살아있는 객체": "-"}, "소멸A ", "마지막으로 a 소멸"),
    ])],
)

# ───────────────────────────── Ch.3 객체 포인터 · 배열 · 동적 생성 · this · string
k3 = [
    card("1. 객체 포인터와 객체 배열", """
• `Circle *p = &donut;` → 멤버 접근은 `p->getArea()` 또는 `(*p).getArea()`
• 초기화 안 한 포인터로 접근하면 실행 오류!
• `Circle c[3];` → 원소마다 **기본 생성자** 호출 (없으면 컴파일 오류)
• 초기화: `Circle c[3] = { Circle(10), Circle(20), Circle() };`
• 배열 소멸은 **역순**: c[2] → c[1] → c[0]
""", "4주차"),
    card("2. new / delete 동적 생성", """
| 대상 | 생성 | 반환
| 기본 타입 | `int *p = new int(5);` | `delete p;`
| 배열 | `int *a = new int[n];` | `delete [] a;`
| 객체 | `Circle *c = new Circle(3);` | `delete c;`
| 객체 배열 | `Circle *ca = new Circle[3];` | `delete [] ca;`
• new는 생성자를, delete는 소멸자를 자동 호출 (malloc/free는 안 함!)
• 배열은 반드시 `delete []` — 빠뜨리면 첫 원소만 소멸돼요.
• 같은 메모리를 두 번 delete하거나 new로 받지 않은 주소를 delete하면 오류
""", "단골 함정", warn=True),
    card("3. this 포인터", """
• 멤버 함수 안에서 **자기 자신(객체)의 주소**를 가리키는 포인터
• 매개변수 이름이 멤버와 같을 때: `this->radius = radius;`
• 자기 자신을 반환할 때: `return *this;` (연산자 중복에서 다시 등장!)
• 멤버 함수에서만 사용 가능 — static 멤버 함수, 전역 함수에서는 사용 불가
""", "4주차"),
    card("4. string 클래스 핵심 함수", """
| 함수 | 예 (s = "hello") | 결과
| `length()` / `size()` | `s.length()` | 5
| `substr(pos, n)` | `s.substr(1, 3)` | "ell"
| `find(str)` | `s.find("l")` | 2 (처음 위치)
| `append` / `+=` | `s += "!"` | "hello!"
| `insert(pos, str)` | `s.insert(0, "oh ")` | "oh hello"
| `at(i)` / `[i]` | `s.at(1)` | 'e'
• `to_string(123)` → "123", `stoi("45")` → 45
""", "4주차"),
]
p31 = q("cpm3_1", "다음 코드의 출력은?", ["123", "321", "1 2 3", "3"], 1,
        "객체 배열은 c[0] → c[1] → c[2] 순서로 생성되고, 소멸은 **역순** c[2] → c[1] → c[0]이에요.",
        code='class T {\npublic:\n    int id;\n    ~T() { cout << id; }\n};\nint main() {\n    T c[3];\n    for (int i = 0; i < 3; i++) c[i].id = i + 1;\n}',
        prog=H + 'class T { public: int id; ~T() { cout << id; } };\nint main() { T c[3]; for (int i = 0; i < 3; i++) c[i].id = i + 1; }\n')
p32 = q("cpm3_2", "`int *a = new int[10];`으로 할당한 메모리를 반환하는 올바른 문장은?",
        ["delete a;", "delete [] a;", "free(a);", "delete a[];"], 1,
        "new로 할당한 **배열**은 반드시 `delete [] a;`로 반환해요.")
p33 = q("cpm3_3", "다음 코드의 출력은?", ["0", "5", "쓰레기값", "컴파일 오류"], 1,
        "`this->r`은 멤버 변수, 그냥 `r`은 매개변수예요. this로 둘을 구분해서 멤버에 5가 들어가요.",
        code='class C {\npublic:\n    int r;\n    void set(int r) { this->r = r; }\n};\nC c;\nc.set(5);\ncout << c.r;',
        prog=H + 'class C { public: int r; void set(int r) { this->r = r; } };\nint main() { C c; c.set(5); cout << c.r; }\n')
p34 = q("cpm3_4", "다음 코드의 출력은?", ["ell 2", "hel 2", "ell 3", "llo 2"], 0,
        "`substr(1, 3)`은 인덱스 1부터 3글자라 \"ell\", `find(\"l\")`은 처음 나오는 l의 위치 2예요.",
        code='string s = "hello";\ncout << s.substr(1, 3) << " " << s.find("l");',
        prog=prog('string s = "hello";\ncout << s.substr(1, 3) << " " << s.find("l");'))
p35 = q("cpm3_5", "다음 코드의 출력은?", ["NC", "N~C", "N~", "NC~"], 1,
        "new는 생성자(N)를, delete는 소멸자(~)를 자동으로 호출해요. 그 뒤에 C가 출력돼요.",
        code='class T {\npublic:\n    T() { cout << "N"; }\n    ~T() { cout << "~"; }\n};\nT *p = new T;\ndelete p;\ncout << "C";',
        prog=H + 'class T { public: T() { cout << "N"; } ~T() { cout << "~"; } };\nint main() { T *p = new T; delete p; cout << "C"; }\n')
cch3 = chapter(
    "cpp_m3", "C++", "Ch.3 객체 포인터·동적 생성", "Ch.3 객체 포인터 · 객체 배열 · 동적 생성 · this · string (명품 C++ 4장 · 4주차)",
    "객체 포인터와 배열, new/delete, this 포인터, string 함수까지 메모리 감각을 키워요.",
    "배열은 delete []! 소멸은 생성의 역순!",
    k3,
    [
        say("{name}, 이번 단원은 객체를 **주소로 다루는 법**이야. 포인터로 멤버를 부를 땐 점 대신 화살표 `->`!", "focus", card=k3[0]),
        say("객체 배열을 만들면 원소마다 기본 생성자가 불려. 소멸은 역시 **역순**이야.", "thinking", card=k3[0]),
        ask(p31, "소멸 순서 문제!", "smug"),
        say("C의 malloc/free 대신 C++은 `new`/`delete`! 생성자랑 소멸자까지 알아서 불러 줘서 훨씬 똑똑해.", "proud", "happy", k3[1]),
        say("!!감점 주의!! 배열로 할당했으면 반드시 `delete []`. 대괄호 빼먹는 거 손코딩에서 진짜 많이 틀려.", "angry", "error", k3[1]),
        ask(p32, "확인!", "determined"),
        say("`this`는 '나 자신'을 가리키는 포인터야. 매개변수 이름이 멤버랑 같을 때 구분하는 용도로 제일 많이 써.", "soft_smile", card=k3[2]),
        ask(p33, "this 문제!", "tease"),
        say("string 함수는 카드에 표로 모아 뒀어. `substr`, `find`는 출력 예측 문제로 자주 나와. 실습 탭에서 new/delete 흐름도 봐 봐 ♡", "wink", "happy", k3[3]),
    ],
    [p31, p32, p33, p34, p35],
    [trace("cpp_trace_new", "new · delete · this 추적", "힙에 객체가 생겼다 사라지는 과정을 따라가요.", """
class Circle {
    int radius;
public:
    Circle(int r) { radius = r; cout << "생성" << r << " "; }
    ~Circle() { cout << "소멸" << radius << " "; }
    void setRadius(int radius) { this->radius = radius; }
};
int main() {
    Circle *p = new Circle(3);
    p->setRadius(7);
    delete p;
    Circle *arr = new Circle[2]{ Circle(1), Circle(2) };
    delete [] arr;
}""", steps=[
        st(10, {"p": "→ Circle(3)", "heap": "radius=3"}, "생성3 ", "new가 힙에 객체를 만들고 생성자를 호출해요."),
        st(7, {"p": "→ Circle", "heap": "radius=7"}, note="this->radius는 멤버, radius는 매개변수 7"),
        st(12, {"p": "(반환됨)", "heap": "-"}, "소멸7 ", "delete가 소멸자를 부르고 메모리를 돌려줘요."),
        st(13, {"arr": "→ [1, 2]", "heap": "radius=1, radius=2"}, "생성1 생성2 ", "객체 배열을 동적으로 생성"),
        st(14, {"arr": "(반환됨)", "heap": "-"}, "소멸2 소멸1 ", "delete []는 모든 원소의 소멸자를 역순으로 불러요."),
    ])],
)

# ───────────────────────────── Ch.4 함수와 참조 · 복사 생성자
k4 = [
    card("1. 인자 전달 3가지", """
| 방식 | 선언 | 호출 | 원본 변경
| 값에 의한 호출 | `void f(int x)` | `f(a)` | ✗ (복사본)
| 주소에 의한 호출 | `void f(int *x)` | `f(&a)` | ○ (`*x = ...`)
| **참조에 의한 호출** | `void f(int &x)` | `f(a)` | ○ (`x = ...`)
• 객체를 값으로 넘기면 복사본이 생기고, 함수가 끝나면 **복사본의 소멸자**가 불려요.
""", "5주차"),
    card("2. 참조 변수와 참조 리턴", """
• `int &r = n;` — n의 **별명**. 선언과 동시에 반드시 초기화!
• r을 바꾸면 n이 바뀌어요. 한 번 정하면 다른 변수로 못 바꿔요.
• 참조 리턴: `char &find(char s[], int i) { return s[i]; }`
  → `find(s, 0) = 'S';`처럼 **대입문의 왼쪽**에 올 수 있어요.
• 지역 변수의 참조를 리턴하면 안 돼요 (함수가 끝나면 사라지니까!)
""", "5주차"),
    card("3. 복사 생성자 · 얕은/깊은 복사", """
• 형식: `Circle(const Circle &c);` — 매개변수는 **자기 클래스의 참조**
• 호출 시점: ① `Circle b(a);` / `Circle b = a;` ② 객체를 **값으로** 함수에 전달 ③ 객체를 **값으로** 리턴
• 직접 안 만들면 컴파일러가 **디폴트 복사 생성자**(멤버 단순 복사 = 얕은 복사)를 만들어요.
• 포인터 멤버가 있으면 얕은 복사 → 두 객체가 같은 메모리를 가리키다 **이중 delete**로 오류!
• 해결: 깊은 복사 — 새로 `new` 하고 내용을 복사
""", "최빈출", warn=True, code="""class Person {
    char *name;
public:
    Person(const Person &p) {          // 깊은 복사
        name = new char[strlen(p.name) + 1];
        strcpy(name, p.name);
    }
    ~Person() { delete [] name; }
};"""),
    card("4. 참조 매개변수로 객체 넘기기", """
• 값 전달: 복사 생성자 + 소멸자 호출 → 느리고, 원본은 안 바뀜
• 참조 전달 `void f(Circle &c)`: 복사 없음, 원본을 직접 수정
• 바꾸면 안 될 때는 `const Circle &c` → 복사 없이 안전하게 읽기만
""", "5주차"),
]
p41 = q("cpm4_1", "다음 코드의 출력은?", ["1 2", "2 1", "1 1", "2 2"], 1,
        "참조 매개변수 `int &a, int &b`는 원본의 별명이라, 함수 안의 교환이 원본에 그대로 반영돼요.",
        code='void swap(int &a, int &b) {\n    int t = a; a = b; b = t;\n}\nint x = 1, y = 2;\nswap(x, y);\ncout << x << " " << y;',
        prog=H + 'void swap2(int &a, int &b) { int t = a; a = b; b = t; }\nint main() { int x = 1, y = 2; swap2(x, y); cout << x << " " << y; }\n')
p42 = q("cpm4_2", "다음 코드의 출력은?", ["hello", "Hello", "hEllo", "컴파일 오류"], 1,
        "`find`가 s[0]의 **참조**를 리턴해서, 대입문 왼쪽에서 원본 배열의 첫 글자를 바꿔요.",
        code="char &find(char s[], int i) { return s[i]; }\n\nchar s[] = \"hello\";\nfind(s, 0) = 'H';\ncout << s;",
        prog=H + "char &find(char s[], int i) { return s[i]; }\nint main() { char s[] = \"hello\"; find(s, 0) = 'H'; cout << s; }\n")
p43 = q("cpm4_3", "다음 코드에서 복사 생성자가 호출되는 횟수는?", ["1번", "2번", "3번", "0번"], 1,
        "`T b(a);`에서 1번, 객체를 **값으로** 넘기는 `f(b)`에서 1번, 총 2번이에요. 참조로 넘겼다면 1번!",
        code='class T {\npublic:\n    T() { }\n    T(const T &t) { cout << "C"; }\n};\nvoid f(T t) { }\nint main() {\n    T a;\n    T b(a);\n    f(b);\n}',
        prog=H + 'class T { public: T() { } T(const T &t) { cout << "C"; } };\nvoid f(T t) { }\nint main() { T a; T b(a); f(b); }\n')
# count copies instead of printing them, so stdout matches the answer text
p43["_prog"] = H + 'int cnt = 0;\nclass T { public: T() { } T(const T &t) { cnt++; } };\nvoid f(T t) { }\nint main() { T a; T b(a); f(b); cout << cnt << "번"; }\n'
p44 = q("cpm4_4", "포인터 멤버를 가진 클래스에서 디폴트 복사 생성자만 사용하면 생기는 문제는?",
        ["컴파일 오류가 난다", "두 객체가 같은 메모리를 공유하다가 소멸 시 이중 delete가 일어난다", "복사가 전혀 되지 않는다", "생성자가 호출되지 않는다"], 1,
        "디폴트 복사 생성자는 포인터 **값(주소)** 만 복사하는 얕은 복사예요. 두 객체가 같은 메모리를 가리키다 각각 delete하면 오류!")
p45 = q("cpm4_5", "다음 코드의 출력은?", ["10", "20", "30", "컴파일 오류"], 1,
        "r은 n의 별명이라 `r = 20`은 곧 `n = 20`이에요.",
        code='int n = 10;\nint &r = n;\nr = 20;\ncout << n;',
        prog=prog('int n = 10;\nint &r = n;\nr = 20;\ncout << n;'))
cch4 = chapter(
    "cpp_m4", "C++", "Ch.4 참조·복사 생성자", "Ch.4 함수와 참조 · 참조 리턴 · 복사 생성자 (명품 C++ 5장 · 5주차)",
    "값·주소·참조 전달의 차이와 복사 생성자의 호출 시점, 얕은/깊은 복사를 정리해요.",
    "참조는 별명! 값으로 넘기면 복사 생성자가 불린다!",
    k4,
    [
        say("함수에 값을 넘기는 방법이 C++엔 세 가지야. 값, 주소, 그리고 새로 등장한 **참조**!", "focus", card=k4[0]),
        say("참조 `int &r = n;`은 n의 **별명**이야. 포인터처럼 `*`나 `&`를 붙일 필요 없이 원본을 바로 바꿀 수 있어.", "soft_smile", card=k4[1]),
        ask(p41, "swap 문제!", "thinking"),
        say("참조를 **리턴**하면 함수 호출이 대입문 왼쪽에 올 수 있어. 처음 보면 신기하지?", "surprised", card=k4[1]),
        ask(p42, "이건 어때?", "mischief"),
        say("이번 단원 최빈출, **복사 생성자**! 객체를 복사해서 만들 때, 값으로 넘길 때, 값으로 리턴할 때 불려.", "determined", card=k4[2]),
        ask(p43, "몇 번일까?", "smug"),
        say("포인터 멤버가 있는데 디폴트 복사 생성자를 쓰면 **얕은 복사**가 돼서 같은 메모리를 두 번 delete해. 그래서 깊은 복사를 직접 만들어야 해!", "panic", "error", k4[2]),
        say("실습 탭에서 복사 생성자가 언제 불리는지 추적해 봐 ♡", "wink", "happy", k4[3]),
    ],
    [p41, p42, p43, p44, p45],
    [trace("cpp_trace_copy", "복사 생성자 호출 시점 추적", "값 전달과 참조 전달에서 복사가 일어나는지 비교해요.", """
class T {
public:
    T() { cout << "생성 "; }
    T(const T &t) { cout << "복사 "; }
    ~T() { cout << "소멸 "; }
};
void byValue(T t) { }
void byRef(T &t) { }
int main() {
    T a;
    byValue(a);
    byRef(a);
}""", steps=[
        st(11, {"객체": "a"}, "생성 ", "a 생성 → 일반 생성자"),
        st(12, {"객체": "a, t(복사본)"}, "복사 ", "값으로 넘기면 매개변수 t가 복사 생성자로 만들어져요."),
        st(8, {"객체": "a"}, "소멸 ", "byValue가 끝나면 복사본 t가 소멸돼요."),
        st(13, {"객체": "a (t는 a의 별명)"}, note="참조로 넘기면 복사도 소멸도 없어요!"),
        st(14, {"객체": "-"}, "소멸 ", "main 종료, a 소멸"),
    ])],
)

# ───────────────────────────── Ch.5 함수 중복 · 디폴트 매개변수 · static 멤버
k5 = [
    card("1. 함수 중복 (overloading)", """
• 같은 이름의 함수를 **매개변수 타입이나 개수**를 다르게 해서 여러 개 만드는 것
• !!리턴 타입만 다른 건 중복이 아니에요!! → 컴파일 오류
• 생성자도 중복 가능 (가장 흔한 사례), 소멸자는 불가 (하나뿐)
• 컴파일러가 호출할 함수를 결정 (정적 바인딩)
""", "6주차", code="""int sum(int a, int b) { return a + b; }
double sum(double a, double b) { return a + b; }
int sum(int a, int b, int c) { return a + b + c; }"""),
    card("2. 디폴트 매개변수", """
• `void star(int n = 5);` → `star()`는 `star(5)`와 같아요.
• 디폴트 값은 **오른쪽 끝부터** 연속으로만: `f(int a, int b = 0, int c = 0)` ○ / `f(int a = 0, int b)` ✗
• 원형과 정의가 나뉘면 디폴트 값은 **원형에만** 써요.
• 디폴트 매개변수로 함수 중복을 간소화할 수 있어요.
""", "6주차"),
    card("3. 함수 중복의 모호성", """
• 형변환 모호성: `f(float)`, `f(double)`이 있을 때 `f(3)` → 어느 쪽으로 변환할지 모호
• 참조 모호성: `f(int a)`, `f(int &a)` → `f(n)` 호출이 모호
• 디폴트 모호성: `f(char *s, int n = 0)`, `f(char *s)` → `f("hi")`가 모호
• 모호한 호출은 **컴파일 오류**
""", "단골 함정", warn=True),
    card("4. static 멤버", """
• `static int count;` — 클래스의 **모든 객체가 공유**하는 멤버 (객체마다 따로 없음)
• 반드시 클래스 밖에서 **전역 공간에 선언**: `int Person::count = 0;`
• 접근: `Person::count` (클래스 이름으로) 또는 `객체.count`
• static 멤버 함수는 **static 멤버만** 사용 가능, `this` 사용 불가
• 객체 개수 세기, 공유 카운터, 유틸리티 함수(`Math::abs`)에 활용
""", "최빈출", warn=True, code="""class Person {
public:
    static int count;
    Person() { count++; }
    ~Person() { count--; }
};
int Person::count = 0;     // 클래스 밖 선언 필수!"""),
]
p51 = q("cpm5_1", "다음 중 함수 중복이 **성립하지 않는** 것은?",
        ["int f(int); / int f(int, int);", "int f(int); / double f(double);", "int f(int); / double f(int);", "void f(char*); / void f(int);"], 2,
        "매개변수가 똑같고 **리턴 타입만** 다르면 컴파일러가 구분할 수 없어서 중복이 아니에요.")
p52 = q("cpm5_2", "다음 코드의 출력은?", ["2 5 0", "2 5 5", "0 5 0", "2 0 5"], 0,
        "`f(2)`는 b에 디폴트 값 0이 들어가서 2, `f(2, 3)`은 5, `f()`는 둘 다 디폴트라 0이에요.",
        code='int f(int a = 0, int b = 0) { return a + b; }\ncout << f(2) << " " << f(2, 3) << " " << f();',
        prog=H + 'int f(int a = 0, int b = 0) { return a + b; }\nint main() { cout << f(2) << " " << f(2, 3) << " " << f(); }\n')
p53 = q("cpm5_3", "다음 코드의 출력은?", ["1", "2", "3", "0"], 1,
        "static 멤버 count는 **모든 객체가 공유**해요. 3개 생성되어 3이 됐다가, 블록이 끝나면서 c가 소멸해 2가 돼요.",
        code='class P {\npublic:\n    static int count;\n    P() { count++; }\n    ~P() { count--; }\n};\nint P::count = 0;\nint main() {\n    P a, b;\n    { P c; }\n    cout << P::count;\n}',
        prog=H + 'class P { public: static int count; P() { count++; } ~P() { count--; } };\nint P::count = 0;\nint main() { P a, b; { P c; } cout << P::count; }\n')
p54 = q("cpm5_4", "디폴트 매개변수 선언으로 **옳은** 것은?",
        ["void f(int a = 1, int b);", "void f(int a, int b = 2, int c);", "void f(int a, int b = 2, int c = 3);", "void f(int a = 1, int b, int c = 3);"], 2,
        "디폴트 값은 **오른쪽 끝부터 연속으로**만 지정할 수 있어요.")
p55 = q("cpm5_5", "static 멤버 함수에 대한 설명으로 **틀린** 것은?",
        ["클래스 이름으로 호출할 수 있다", "this 포인터를 사용할 수 있다", "static 멤버 변수에 접근할 수 있다", "객체 없이도 호출할 수 있다"], 1,
        "static 멤버 함수는 특정 객체에 속하지 않아서 `this`가 없어요. non-static 멤버도 사용할 수 없어요.")
cch5 = chapter(
    "cpp_m5", "C++", "Ch.5 함수 중복·static", "Ch.5 함수 중복 · 디폴트 매개변수 · static 멤버 (명품 C++ 6장 · 6주차)",
    "함수 중복의 조건과 모호성, 디폴트 매개변수 규칙, 모든 객체가 공유하는 static 멤버를 정리해요.",
    "리턴 타입만 다르면 중복 아님! static 멤버는 클래스 밖에서 꼭 선언!",
    k5,
    [
        say("같은 이름, 다른 매개변수! **함수 중복**이면 sum 하나로 int도 double도 다 더할 수 있어.", "laugh", "happy", k5[0]),
        say("!!함정!! 리턴 타입만 다르면 중복이 아니야. 컴파일러는 매개변수만 보고 함수를 고르거든.", "frustrated", "error", k5[0]),
        ask(p51, "확인!", "thinking"),
        say("디폴트 매개변수는 인자를 생략하면 대신 들어가는 값이야. 단, **오른쪽 끝부터** 연속으로만!", "focus", card=k5[1]),
        ask(p52, "출력 문제!", "tease"),
        say("함수 중복이랑 디폴트 매개변수를 같이 쓰면 **모호성** 오류가 날 수 있어. 카드에 세 가지 유형 정리해 뒀어.", "confused", card=k5[2]),
        say("이번 단원 하이라이트, **static 멤버**! 모든 객체가 하나를 같이 써. 그리고 클래스 밖에서 `int P::count = 0;` 선언 필수!", "determined", card=k5[3]),
        ask(p53, "count는 몇일까?", "smug"),
        say("실습 탭에서 static 카운터가 객체 생성·소멸에 따라 어떻게 변하는지 추적해 봐. 다음은 프렌드와 연산자 중복이야 ♡", "wink", "happy", k5[3]),
    ],
    [p51, p52, p53, p54, p55],
    [trace("cpp_trace_static", "static 멤버 공유 카운터 추적", "객체가 생기고 사라질 때 공유 변수 count가 어떻게 변하는지 봐요.", """
class P {
public:
    static int count;
    P() { count++; }
    ~P() { count--; }
};
int P::count = 0;
int main() {
    P a, b;
    {
        P c;
        cout << P::count << " ";
    }
    cout << P::count << endl;
}""", steps=[
        st(7, {"P::count": "0"}, note="static 멤버는 프로그램 시작 시 클래스 밖에서 초기화돼요."),
        st(9, {"P::count": "2", "객체": "a, b"}, note="a, b 생성 → 생성자가 count를 두 번 증가"),
        st(11, {"P::count": "3", "객체": "a, b, c"}, note="블록 안에서 c 생성"),
        st(12, {"P::count": "3", "객체": "a, b, c"}, "3 ", "세 객체가 같은 count 하나를 공유해요."),
        st(13, {"P::count": "2", "객체": "a, b"}, note="블록 끝 → c 소멸, count--"),
        st(14, {"P::count": "2", "객체": "a, b"}, "2\n", "클래스 이름으로 접근: P::count"),
    ])],
)

CHAPTERS = [cch1, cch2, cch3, cch4, cch5]

if __name__ == "__main__":
    import restructure
    ch7 = restructure.cpp_midterm_chap9()
    verify(CHAPTERS)
    r = load("route_cpp_part1.json")
    r["tagline"] = "1~7주차 · 기본 입출력 · 클래스 · 객체 포인터 · 참조 · 복사 생성자 · static · 연산자 중복"
    r["chapters"] = CHAPTERS + [ch7]
    r["opening"] = [
        say("{name}, C 루트 수고했어! 이제 진짜 내 무대야. **C++ Part.1**은 중간고사 범위, 클래스의 세계로 들어가 볼까?", "triumph", "happy",
            card("C++ Part.1 — 클래스메이트", "C++ **중간고사 범위**(1~7주차)를 다져요.\n• 참고: 명품 C++, 강의자료\n• 시험: 손코딩")),
        say("C랑 비슷해 보여도 생각하는 방식이 달라. 이제부터는 '함수'보다 '**객체**'가 주인공이야!", "smug",
            card=card("학습 목표", "• Ch.1 C++ 시작 · 기본\n• Ch.2 클래스와 객체\n• Ch.3 객체 포인터 · 동적 생성\n• Ch.4 참조 · 복사 생성자\n• Ch.5 함수 중복 · static\n• Ch.6 프렌드 · 연산자 중복")),
    ]
    r["ending"] = [
        say("C++ Part.1 클리어! 클래스부터 연산자 중복까지, 이제 우리 진짜 **클래스메이트**네 ♡", "lovestruck", "happy",
            card("ENDING UNLOCKED — 클래스메이트 클리어!", "추억 앨범에 **Memory #03 — 같은 스코프, 나란히 쓴 이어폰** CG가 해금되었어요!"),
            code="// Route 3 Clear! Next: C++ Part.2 — 예외적인 사랑"),
    ]
    save("route_cpp_part1.json", r)
    print("wrote", len(r["chapters"]), "chapters")
