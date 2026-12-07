# C/C++ Yeze ♡

> *"컴파일은 실패해도, 우리의 사랑은 예외 처리되지 않아. ♡"*

**C++ 예제쨩**과 함께 C언어부터 C++ 객체지향·STL·예외처리까지 기말고사 전 범위를 정복하는 **Godot 4.7.2 기반 비주얼 노벨형 학습 게임**입니다.  
PC 가로 화면은 물론 모바일(iPhone Safari 등) **가로·세로 반응형 터치 UI**를 모두 지원합니다.

## 플레이 링크 (GitHub Pages)
- **웹 플레이**: https://nerueldev.github.io/ccpp-yeze/

## 주요 기능
- **4개 메인 루트 (총 15단원)**
  - `C Part.1 — 첫 만남`: 선수 함정 · `static` · 재귀 · 배열 · 선택정렬 · 이진탐색
  - `C Part.2 — 너의 주소를 알고 싶어`: 포인터(`*p++` 4종) · 이중포인터 · 문자열 · 구조체/`union` · 파일 I/O · 연결리스트
  - `C++ Part.1 — 클래스메이트`: 프렌드 · 연산자 중복 · 상속 · 가상 함수(`virtual`) · 추상 클래스
  - `C++ Part.2 — 예외적인 사랑`: 템플릿 · STL(`vector`/`sort`) · 스트림/파일 I/O · `try-throw-catch` 예외 처리 · 스레드
- **비주얼 노벨 스토리 모드**: 타자기 대사, 4종 표정 전환, 인라인 코드 카드, 대화 중 실시간 선택지 퀴즈, 백로그, AUTO 모드
- **15종 네이티브 라이브 시뮬레이터**: C 9종 + C++ 6종 전 단원 인터랙티브 시뮬레이터
- **보스전 (모의고사 30제)**: C 최종 보스전 15제 + C++ 최종 보스전 15제
- **코드 도감 & 오픈북**: MSVC 검증 C++ 통코드 51개(줄별 클릭 해설) + C 핵심 카드 32개 + 오픈북 HTML 바로가기
- **무차감 호감도 & 오답 노트**: 오답 시 호감도 감점 없이 자동 오답노트 수집 → 재도전 극복
- **추억 앨범 · 갤러리 · 세이브/로드**: 루트별 해금 CG 4종, 엔딩 다시보기, 자동 저장 + 수동 슬롯 3개 (IndexedDB 영속화)

## 기술 스택
- **Engine**: Godot 4.7.2-stable (GDScript, GL Compatibility, Single-Threaded Web Export)
- **Fonts**: Pretendard (Regular/Bold) + D2Coding (Monospace)
- **Deploy**: GitHub Pages (`docs/` 정적 호스팅, COOP/COEP 없이 즉시 실행)
