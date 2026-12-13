# 콘텐츠 편집 가이드

[문서 홈](../README.md) · [개발 환경과 검사](DEVELOPMENT.md)

## 어느 파일을 수정할까요?

| 바꿀 내용 | 원본 |
|---|---|
| 루트명, 커버, CG, 오픈북 연결 | [routes.json](../godot_project/data/routes.json) |
| C 단원과 본편 대사 | [중간](../godot_project/data/route_c_part1.json) · [기말](../godot_project/data/route_c_part2.json) |
| C++ 단원과 본편 대사 | [중간](../godot_project/data/route_cpp_part1.json) · [기말](../godot_project/data/route_cpp_part2.json) |
| 보스전과 도감 | [boss_battles.json](../godot_project/data/boss_battles.json) · [codex.json](../godot_project/data/codex.json) |
| 일상, 호감도, 엔딩의 추가 선택지 | [daily.js](../webapp/js/daily.js) · [bond.js](../webapp/js/bond.js) · [epilogues.js](../webapp/js/epilogues.js) |

`tools/author/`의 생성 스크립트는 일부 원본 JSON을 덮어씁니다. 일반 수정은 위 파일에서 시작하세요. 예전 로컬 자료용 `tools/build_game_data.mjs`는 현재 빌드 경로에서 사용하지 않습니다.

## 대사 한 줄 바꾸기

1. 해당 루트의 `chapters`에서 단원 `id`를 찾고 `vn_nodes`의 장면을 고릅니다. 도입과 엔딩은 각각 `opening`과 `ending`에 있습니다.
2. `text`에 대사를, `expr`에 [표정 목록](../webapp/js/data.js)의 식별자를 넣습니다. 플레이어 이름은 `{name}`으로 표시합니다. 강조는 `[b]강조[/b]`, 코드 조각은 `[code]int n[/code]`처럼 씁니다.
3. `python tools/verify.py --quick`을 실행하고 로컬 게임에서 해당 장면을 확인합니다. 짧은 이름과 긴 이름, 좁은 가로 화면에서 조사와 줄바꿈을 확인하세요.
4. 장면 순서를 바꿨다면 이전 저장 파일로 이어 읽기와 이미 읽은 대사 건너뛰기도 확인합니다. 저장된 장면 위치가 달라질 수 있습니다.

## 문항과 보상

- `id`는 학습 기록을 연결하는 키입니다. 같은 문제를 본편에서 재사용할 때는 `quiz_id`로 참조합니다. 보기, 정답 인덱스, 코드, 해설이 실제로 일치해야 합니다.
- `answer_index`는 0부터 시작합니다. `answer_text`는 해당 보기와 일치해야 합니다. 같은 질문·코드·보기를 보스전에 다시 넣으면 검사기가 실패합니다.
- 문제를 새로 만들 때는 정답의 근거가 문제 안에 있어야 합니다. 생략한 함수의 동작이나 컴파일러 전제가 필요하면 본문에 적으세요.
- 정답을 맞힌 기록, 첫 보상, 오답 해소, 복습 예정일은 서로 다릅니다. 같은 문제를 두 번 맞혀도 첫 보상이 한 번만 들어오는지 확인하세요.

### 정답과 힌트 관리

본편의 `react_correct`와 `react_wrong`은 정답일 때 확인한 원리와 오답일 때 다시 볼 단서를 각각 담습니다. 단원 퀴즈와 보스전의 필드는 `npc_correct`, `npc_wrong`입니다. 본편과 단원 퀴즈에서 같은 ID를 쓰면 두 반응을 각각 일치시키세요. `check_content.py`에서 누락과 불일치를 검사합니다.

[퀴즈 실행 검사](../tools/check_quiz_outputs.py)는 현재 81개 문항을 검사합니다. 독립 실행이 가능한 프로그램은 그대로 쓰고, 조각 코드에는 헤더와 main, 지문에 지정한 호출·입력만 보완합니다. `b11`은 마지막에 개행이 있는 파일, `b12`는 학번 1·2·3을 순서대로 저장한 파일을 사용합니다. 실행 결과는 앞뒤 공백을 제거하고 해당 정답 보기와 대조합니다. 개수를 묻는 문제는 문자 개수로, 줄바꿈 표기 문제는 보기의 표기 방식으로 바꿔 비교합니다.

검토한 코드만 실행하세요. Windows에서는 Visual Studio 개발자 셸에서 `python tools/check_quiz_outputs.py`를 실행합니다. 문항에 적힌 자료형 크기나 문자 인코딩이 다른 환경에서는 결과가 달라질 수 있습니다. 모르는 코드의 동작을 알아내기 위해 미정의 동작이나 고의적인 컴파일 오류를 포함한 보기를 실행 검사 목록에 넣지 마세요.

### 보기별 오답 해설

실행 검사 대상 81문항을 제외한 94문항에는 오답 262개에 대한 `choice_feedback`이 있습니다. 연습 문제 또는 보스 문제에 작성합니다. 같은 ID의 본편 문제는 연습 문제의 해설을 읽습니다.

- 키는 공백을 포함한 보기 원문입니다. 보스전에서 순서가 바뀌어도 같은 해설을 찾도록 번호를 쓰지 않습니다.
- 각 오답이 왜 틀렸는지 짧게 설명합니다. 정답 키는 제외합니다. 보기 문구를 바꾸면 키도 함께 고칩니다.
- `python tools/check_content.py`로 누락과 불필요한 키를 검사합니다. 빌드 후 `python tools/test_mobile_release.py`로 보기와 해설의 표시를 확인합니다.

## 실행 예제

`codex.json`의 `cpp_examples`에서 `full_code`, `expected_output`, `line_explanations`를 함께 관리합니다. 설명의 줄 번호는 첫 줄이 1입니다. 코드가 바뀌면 줄 번호와 `code_hint`도 확인하세요.

```sh
python tools/check_content.py
python tools/check_examples.py --run
```

출력이 고정된 예제에 `predict_output`을 `true`로 설정하면 [출력 예측 연습](../webapp/js/prediction.js)이 표시됩니다. 빈 줄을 제외하고 한 줄씩 비교합니다. `11-12`의 마지막 벨 소리 안내는 채점에서 뺍니다. 대상 개수가 달라지면 `tools/test_round2.py`의 개수와 문서 수치도 갱신하세요.

실행 검사는 [check_examples.py](../tools/check_examples.py)의 입력표를 사용합니다. 콘솔에 표시되는 사용자 입력과 부가 설명을 분리한 뒤 공백·줄바꿈을 정규화해 비교합니다. 공백 개수가 학습 목표인 예제는 별도 확인하세요.

| 예제 | 검증 방식 |
|---|---|
| `13-8` | 정상 나눗셈, 음수, 0 나눗셈을 각각 실행합니다. `__LINE__` 값이 소스 위치와 맞아야 합니다. |
| `Prac13-3` | 기본 입력 외에 문자 입력 후 연산 복귀와 입력 종료도 확인합니다. |
| `12-3`, `Prac13-4` | 임시 소스의 시스템 파일 경로를 고정된 테스트 파일로 교체합니다. 실제 PC의 파일 크기는 다를 수 있습니다. |
| `12-6` | 검색어를 포함하는 단어와 포함하지 않는 단어가 있는 임시 `words.txt`를 준비합니다. |
| `14주차` 스레드 | 두 구간의 완료 문구와 출력 문자 구성을 확인합니다. 스레드 간 출력 순서는 고정하지 않습니다. |

### 입력 상황 추가하기

`predict_output` 대신 `input_cases` 배열을 사용합니다. 각 항목에는 표준 입력 `stdin`, 예상 출력 한 줄 `output`, 짧은 힌트 `hint`를 넣습니다. 한 예제 안에서 중복 입력을 허용하지 않습니다.

```json
{
  "stdin": "9 4 -3 9 0",
  "output": "-3 0 4 9 9",
  "hint": "중복된 값도 남겨 두고 오름차순으로 정렬해요."
}
```

위 항목은 `10-13`의 정렬 사례입니다. 검증 도구는 첫 줄의 마지막 입력 안내 구분자 뒤를 비교합니다. 일반 예제는 `>>`, `Prac11-8`은 `지수:`를 사용합니다. 새 예제의 안내 형식이 다르면 검사기도 함께 조정합니다.

### 호감도 선택지

[bond.js](../webapp/js/bond.js)의 `replies`는 호감도 해금값을 키로 사용합니다. 각 선택지는 플레이어 대답, 표정 ID, 바로 이어지는 반응, 허브에서 다시 들을 대사 순서입니다. 저장값 `bond_choices`는 이야기별 마지막 선택 인덱스입니다. 보기 순서를 바꾸면 과거 선택의 의미도 달라지므로 주의하세요.

## 표정 연출

본편, 일상, 호감도 이야기와 도감은 `godot_project/assets/characters/yeje/expr/`의 원화 32종을 사용합니다. 표정은 장면에 맞춰 전환합니다. RC4.1부터 눈 깜빡임과 입 움직임을 제거했습니다.

새 표정을 추가할 때는 [표정 목록](../webapp/js/data.js)과 [도감 설명](../webapp/js/app.js)을 함께 수정하세요. [모바일 검사](../tools/test_mobile_release.py)에서 본편 원화와 파일 요청을, [브라우저 검사](../tools/test_round2.py)에서 도감의 전체 표정과 키보드 이동을 확인합니다.
