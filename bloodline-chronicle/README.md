# ⚔️ 혈맹의 검 : 크로니클 (Bloodline Chronicle) — v0.1.0 프로토타입

> 어둠이 삼킨 대륙, 검과 마법이 다시 깨어난다.
> 리니지1/리니지M 스타일의 **쿼터뷰(2.5D) 실시간 필드 RPG**를 100% 오리지널 그래픽·사운드로 만든 안드로이드 앱 프로토타입입니다.

| 항목 | 링크 |
|---|---|
| 📱 **APK 다운로드 (v0.1.0 · 0.9MB · Android 8.0+)** | https://github.com/looylooy102/looylooy102.github.io/releases/download/v0.1.0/BloodlineChronicle-v0.1.0-debug.apk |
| 🌐 **랜딩 페이지** | https://looylooy102.github.io/bloodline-chronicle/ |
| 🎮 **웹에서 바로 플레이 (설치 없이)** | https://looylooy102.github.io/bloodline-chronicle/app/src/main/assets/www/index.html |
| 📦 **릴리스 페이지** | https://github.com/looylooy102/looylooy102.github.io/releases/tag/v0.1.0 |

> ℹ️ Pickle의 GitHub 연결 앱에 `createRepository`·`workflows` 권한이 없어 새 리포지토리 생성과 `.github/workflows` 커밋이 막혀 있습니다.
> 그래서 프로젝트는 기존 공개 리포지토리 `looylooy102/looylooy102.github.io` 안의 `bloodline-chronicle/` 폴더에 들어 있으며(임시 `main` 브랜치), APK 빌드 워크플로우는 `ci/build-bloodline-apk.yml`에 완성해 두었습니다.

---

## 1. 1차 프로토타입 핵심 기능

| 영역 | 구현 내용 |
|---|---|
| **직업 3종** | 기사(근접·강타·철벽, HP 240) / 요정(원거리 활·관통 사격·바람 걸음) / 마법사(원소 마법·화염 폭발 AoE·자가 치유). 직업별 기본 능력치·공격속도·사거리·스킬 2종. |
| **실시간 2.5D 쿼터뷰** | 아이소메트릭 타일 월드 + 절차적 건물·나무·폰틴·횃불·포탈. **안전 마을 「여명의 성채」**(HP 자동 회복, 잡화상인 로웬·주문서 상인 세라·대장장이 그루크·변신술사 카르마) ↔ **사냥터 3곳**: 초보 들판(Lv.1+), 고블린 폐허(Lv.5+), 해골 던전(Lv.10+). 필드 보스 「고블린 족장」·「해골 대군주」(HP바·광역 강타 텔레그래프·재등장 타이머). |
| **조작·자동사냥** | 가상 조이스틱(모바일 터치) + 탭 이동/탭 타겟팅 + 키보드(WASD/1/2/Q/F). **AUTO 자동사냥**: 최근접 몹 탐색→장애물 회피 이동→공격→스킬 자동 시전→주변 드랍 자석 루팅. **회복제 자동 복용**: 설정에서 HP% 임계치(0~90%) 지정. |
| **장비 강화 +0~+10** | 일반 무기/방어구 주문서: **+6까지 100% 안전**, **+7부터 확률(50/40/30/20%) 실패 시 장비 증발(파괴)**. **축복받은 주문서: +1~+3**(60/30/10%), +7 이상 도전 성공률 70%·실패 시 주문서만 소모되고 장비 보존. +7/+8/+9/+10 각성 보너스(무기 +2/+5/+9/+14, 방어구 +1/+2/+4/+6). 강화 기록·연출(성공/파괴) 및 불길한 경고 UI. |
| **드랍 & 루팅** | 몹 처치 시 **아데나·회복제·강화 주문서·축복 주문서·장비(일반/희귀/영웅)**가 탄성 연출로 떨어져 반짝이며, 자석(자동사냥) 또는 접근/터치로 획득. 희귀 이상은 빛기둥. 루팅 피드·획득 플로팅 텍스트. |
| **대미지 연출** | 대미지 플로팅 텍스트(일반/크리티컬 ✦), **크리티컬 시 화면 흔들림·전용 효과음**, 타격 파티클, 처치 폭발·링, 레벨업 황금 기둥. |
| **변신 카드 뽑기** | 아데나 **3,000(1회) / 27,000(11회)**. 일반 55%·희귀 30%·영웅 12%·전설 3%, 8종 오리지널 카드(중복 시 남은 시간 +2분). 변신 시 외형·왕관·발밑 오라·잔상이 변하고 **공격속도·이동속도(필요 시 공격력·치명타)가 실제 스탯에 반영**되어 확 빨라지는 것이 체감됩니다(전설 「고룡 혈족」 공속 +35%·이동 +25%·공격 +18%·치명 +10%). 변신 해제/재변신, 남은 시간 HUD 배지. |
| **자동 저장** | `localStorage`(`bloodline_chronicle_save_v1`)에 캐릭터·레벨·경험치·HP·아데나·무기/방어구(강화 단계)·가방·소모품·변신 카드·강화 기록·설정 저장. 변경 시 디바운스 저장 + 4초 주기 + `pagehide`/`visibilitychange`/`beforeunload` + Android `onPause` 시 즉시 저장. 재실행 시 **이어하기**. |
| **사운드** | Web Audio API 절차 합성 효과음 20여 종(타격·치명타·활·마법·폭발·코인·물약·강화 성공/파괴·레벨업·뽑기·변신·보스 포효 등)과 지역별 BGM(마을/필드/던전) — 오디오 파일 없음. 설정에서 SFX/BGM 개별 토글. |
| **Android 앱** | Kotlin WebView 래퍼(`MainActivity.kt`): 몰입형 전체화면(상태바·내비게이션바 숨김, 노치 확장, 화면 꺼짐 방지), **뒤로가기 = 패널 닫기 → 두 번 누르면 종료(2초)**, `assets/www` 번들 → **인터넷 권한 0개, 오프라인 실행**, `onPause` 저장. |

## 2. 폴더 구조

```
bloodline-chronicle/
├─ app/
│  ├─ build.gradle.kts                 # AGP 8.5.2 · Kotlin 1.9.24 · compileSdk 34 · minSdk 26 · 외부 의존성 0
│  └─ src/main/
│     ├─ AndroidManifest.xml           # 권한 없음(오프라인), fullSensor, singleTask
│     ├─ java/com/bloodline/chronicle/MainActivity.kt   # Kotlin WebView 래퍼
│     ├─ res/                          # 앱 이름·테마·적응형 런처 아이콘(벡터)
│     └─ assets/www/                   # ★ 게임 본체 (APK에 그대로 번들)
│        ├─ index.html
│        ├─ css/style.css
│        └─ js/ data.js · audio.js · sprites.js · game.js · ui.js · main.js
├─ build.gradle.kts · settings.gradle.kts · gradle.properties
├─ ci/build-bloodline-apk.yml          # GitHub Actions 자동 APK 빌드 워크플로우 (.github/workflows/ 로 복사해 활성화)
├─ e2e/full_e2e.py · report.md · results.json   # Playwright E2E (69개 체크)
├─ screenshots/                        # 갤러리용 스크린샷
└─ index.html                          # 랜딩 페이지 (GitHub Pages)
```

## 3. 빌드 방법

### 3-1. GitHub Actions 무료 자동 빌드 (활성화 1회 필요)
Pickle의 GitHub 연결 앱에 `workflows` 권한이 없어 워크플로우 파일을 자동 커밋할 수 없었습니다. 아래 둘 중 하나로 활성화하면 푸시할 때마다 APK가 자동 빌드되어 Release `v0.1.0`에 첨부됩니다.

- **방법 A (웹에서 파일 1개 추가)**: GitHub → `looylooy102/looylooy102.github.io` → **Add file → Create new file** → 경로 `.github/workflows/build-bloodline-apk.yml` → `bloodline-chronicle/ci/build-bloodline-apk.yml` 내용을 붙여넣고 Commit → **Actions → Build Bloodline Chronicle APK → Run workflow**.
- **방법 B (권한 부여)**: Pickle GitHub App 설치에 **Workflows: Read and write** 권한을 추가한 뒤, 아래 명령으로 커밋.
  ```bash
  mkdir -p .github/workflows && cp bloodline-chronicle/ci/build-bloodline-apk.yml .github/workflows/build-bloodline-apk.yml
  git add .github/workflows/build-bloodline-apk.yml && git commit -m "ci: enable Bloodline Chronicle APK build" && git push origin main
  ```

워크플로우가 하는 일: Ubuntu 러너에서 JDK 17 + Gradle 8.7 + Android SDK 34로 `gradle assembleDebug` → Artifact 업로드 → Release `v0.1.0` 생성/갱신(`BloodlineChronicle-v0.1.0-debug.apk`).

### 3-2. 로컬 빌드 (Android SDK 없이도 가능 — JDK 17 + SDK 34 + Gradle 8.7)
```bash
export JAVA_HOME=/path/to/jdk17
export ANDROID_HOME=/path/to/android-sdk     # platforms;android-34, build-tools;34.0.0
export PATH=$JAVA_HOME/bin:$PATH
cd bloodline-chronicle
gradle --no-daemon assembleDebug
# 결과: app/build/outputs/apk/debug/app-debug.apk  (약 0.9MB)
```
이번 v0.1.0 APK는 위와 동일한 방식(JDK 17.0.21 + Gradle 8.7 + Android SDK 34)으로 로컬에서 빌드·검증했습니다.

### 3-3. APK 검증 명령
```bash
aapt2 dump badging app-debug.apk      # package com.bloodline.chronicle · versionName 0.1.0 · minSdk 26 · targetSdk 34
aapt2 dump permissions app-debug.apk  # 권한 없음 (인터넷 권한 없음)
apksigner verify --print-certs app-debug.apk
```

## 4. E2E 자동 검증 (Playwright)

`e2e/full_e2e.py`는 Chromium을 모바일 뷰포트(390×844, dpr 2)로 띄워 **APK WebView와 동일한 `file://` 로컬 로드**로 게임 전체를 실제 UI 클릭·터치·드래그로 검증합니다.

```bash
pip install playwright && playwright install chromium
python3 e2e/full_e2e.py
```

최신 결과: **69 / 69 통과 · JS 에러 0건** — 상세는 [`e2e/report.md`](e2e/report.md), 원자료는 [`e2e/results.json`](e2e/results.json).

검증 항목 요약:
- 타이틀·직업 3종 선택·게임 시작, HUD 표시
- 안전 마을 HP 자동 회복, NPC 탭(잡화상인·주문서 상인·대장장이·변신술사), 구매(아데나 차감·수량 증가), 지도 레벨 잠금
- 탭 이동, 가상 조이스틱 드래그 이동·해제
- 초보 들판 이동 → AUTO 자동사냥 → 몹 처치 → 드랍/루팅 → 플로팅 텍스트 → 치명타
- 회복제 자동 사용 임계치 설정·자동 복용·수동 복용
- 강화: 일반 주문서 +0→+6 안전 6연속 성공 → +6→+7 실패 **장비 파괴(증발)·기초 무기 대체** → 축복 주문서 +1~+3 → +7 이상 축복 실패 시 장비 보존 → 각성(+8) 보너스
- 가방 장비 교체, 변신 뽑기(1회 3,000 / 11회 27,000 / 전설 확률 판정) → 변신 시 공격속도 +35%·이동속도 +25%·공격력 +18% 실제 반영·오라 표시 → 해제/재변신
- localStorage 저장·`pagehide` 즉시 저장·새로고침 후 이어하기 복원
- 해골 던전 필드 보스 HP바·보스 처치 드랍, 고블린 폐허 전투, 사망→마을 부활
- 마법사(화염 폭발·자가 치유), 요정(원거리 연사·관통 사격), 가로 모드 레이아웃

## 5. 저작권 안내
- 원작 게임(리니지 등)의 고유 명사·로고·이미지·도트·사운드·UI를 일절 사용하지 않았습니다.
- 모든 그래픽은 Canvas 2D 절차 드로잉(타일·건물·캐릭터·몬스터·이펙트), 모든 소리는 Web Audio 절차 합성입니다.
- 등장 명칭·세계관·카드·몬스터 디자인은 모두 본 프로젝트의 오리지널입니다.
