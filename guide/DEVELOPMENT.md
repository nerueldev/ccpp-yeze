# 웹 개발 가이드

[문서 홈](../README.md) · [콘텐츠 편집](CONTENT.md) · [릴리스 절차](RELEASE.md)

## 첫 실행

저장소 루트에서 실행합니다. Python 3.11 이상과 Node.js 22.7 이상을 권장합니다. 웹판 실행에는 Godot 설치가 필요하지 않습니다.

```sh
python -m pip install fonttools brotli playwright
python -m playwright install chromium
python tools/verify.py
python -m http.server 8000 --bind 127.0.0.1 --directory docs
```

[타이틀](http://127.0.0.1:8000/) · [허브](http://127.0.0.1:8000/#/hub) · [추억 앨범](http://127.0.0.1:8000/#/album)

서버는 Ctrl+C로 종료합니다. 브라우저에 설치된 별도 Chromium을 사용한다면 실행 파일의 절대 경로를 환경 변수 `YEZE_BROWSER`에 지정하세요. Windows PowerShell에서 한글이 깨지면 `$env:PYTHONUTF8 = '1'`을 설정한 뒤 다시 실행하세요.

## 작업에 맞는 명령

| 목적 | 명령 | 검사 범위 |
|---|---|---|
| 소스만 빠르게 확인 | `python tools/check_content.py` | 문항, 루트, 표정, 시뮬레이터, 도감 줄 번호와 오픈북 존재 여부 |
| 웹판만 갱신 | `python tools/build_webapp.py` | `docs/`의 관리 대상 재생성 |
| 빌드 결과 대조 | `python tools/check_content.py --built` | 원본과 빌드 JSON 대조, 이미지 경로 확인 |
| 빠른 회귀 검사 | `python tools/verify.py --quick` | 원본 검사, JS 구문과 Node 테스트, 빌드 및 결과 대조 |
| 브라우저까지 검사 | `python tools/verify.py` | 위 절차와 Chromium 검사 7종 |
| 예제까지 검사 | `python tools/verify.py --examples` | 위 절차와 C++17 예제 컴파일·실행 |
| 예제 구문만 검사 | `python tools/check_examples.py` | C++17 구문 검사. 링크와 실행은 생략 |

`verify.py`는 처음 실패한 명령에서 중단합니다. 출력에 표시된 명령을 다시 실행해 원인을 좁히세요. 검사 중에 다른 터미널에서 빌드하면 파일 교체 도중 글꼴이나 모듈 요청이 실패할 수 있습니다. 테스트는 임시 브라우저 프로필과 로컬 서버를 씁니다.

### C++ 실행 환경

Windows에서는 Visual Studio의 C++ 개발자 셸에서 실행하세요. 다른 환경에서는 `c++` 또는 환경 변수 `CXX`에 지정한 컴파일러를 사용합니다. `CXX`에는 옵션을 제외한 실행 파일 경로를 넣습니다. Windows MSVC에서 검증했습니다.

`--examples`와 `check_examples.py --run`은 도감 소스에서 만든 실행 파일을 실행합니다. 검토한 소스에만 사용하세요. 임시 작업 폴더는 보안 샌드박스가 아닙니다. [입력과 출력 비교 기준](CONTENT.md#실행-예제)을 참고하세요.

## 코드에서 찾는 위치

| 기능 | 파일 | 주요 책임 |
|---|---|---|
| 화면 이동 | [app.js](../webapp/js/app.js) | 주소 해시, 타이틀, 허브, 앨범, 이전 화면 정리 |
| 대화 | [story.js](../webapp/js/story.js) · [portrait.js](../webapp/js/portrait.js) | 대사 분할, 선택지, 이어 읽기, 표정 연출 |
| 학습 | [screens.js](../webapp/js/screens.js) · [sims.js](../webapp/js/sims.js) | 실습, 추적기, 보스, 도감 |
| 모의고사 | [exam.js](../webapp/js/exam.js) · [exam-history.js](../webapp/js/exam-history.js) | 출제, 제한 시간, 제출, 결과 |
| 복습과 진도 | [progress.js](../webapp/js/progress.js) · [review.js](../webapp/js/review.js) · [activity.js](../webapp/js/activity.js) | 복습일, 업적, 기기 날짜 기준 활동 |
| 데이터와 저장 | [data.js](../webapp/js/data.js) · [state.js](../webapp/js/state.js) · [backup.js](../webapp/js/backup.js) | 퀴즈 색인, 상태 검증, 보상, 백업 |
| 오디오 | [sound.js](../webapp/js/sound.js) | Web Audio, 음량, 화면 전환, 탭 복귀 |

### 저장 호환성

자동 저장 키는 `yeze_save_v1`, 수동 슬롯은 `yeze_slot_1`부터 `yeze_slot_3`까지입니다. 새 필드를 추가할 때는 예전 데이터에 필드가 없어도 로드되는지 확인하세요. 다른 슬롯을 열었을 때 이전 슬롯의 `activity`, `exam_history`, `ending_replies`, `bond_choices`가 남지 않아야 합니다. 정답 보상과 오답 기록은 `state.js`에서 처리합니다.

## 빌드 시 주의할 점

- 웹 소스는 `webapp/`, 게임 데이터와 원화는 `godot_project/`에서 편집합니다. `docs/` 복사본만 수정하면 다음 빌드에서 사라집니다.
- 빌더는 출력 폴더의 `index.html`, `index.service.worker.js`, `css`, `js`, `data`, `fonts`, `icons`, `assets`를 지우고 다시 만듭니다. 별도 출력 경로를 지정할 때는 전용 폴더를 사용하세요. 기본 출력에서는 `docs/v2/` 리디렉션도 재생성합니다.
- `docs/legacy/`와 `docs/openbook/`은 별도로 유지됩니다. 원본 검사도 오픈북 파일을 참조하므로 저장소 전체를 준비하세요. 브라우저 테스트와 `--built` 검사는 기본 `docs/`를 읽습니다.
- 빌더는 화면과 데이터에서 문자를 모아 Pretendard 및 D2Coding의 WOFF2 파일을 만듭니다. 한글이 빠지면 먼저 다시 빌드하세요. 새 최상위 자산 폴더를 추가할 때는 [빌더](../tools/build_webapp.py)의 `MANAGED`와 해시 계산 범위를 확인하세요.
- 이전 Godot 버전을 갱신할 때만 Godot 4.7.2와 Bash 환경에서 `GODOT=/path/to/godot bash tools/build_web.sh`를 사용합니다. 기본 출력은 `docs/legacy/`입니다.
