# 길동님 디지털 허브 — looylooy102.github.io

무료 웹 도구와 채널 링크를 모은 개인 허브입니다. GitHub Pages(정적 호스팅)로 배포됩니다.

- `/` — 허브 랜딩 페이지 (도구 2종 + 채널 6곳 + 향후 광고·제휴 슬롯)
- `/salary/` — 2026 연봉 실수령액·퇴직금·연차수당 계산기 (PWA)
- `/lotto/` — 로또 6/45 번호 생성기 (PWA, `guide.html`·`privacy.html` 포함)

## 배포

`main` 브랜치 루트가 그대로 공개됩니다. 저장소 루트의 `.nojekyll` 로 Jekyll 처리를 끄고 정적 파일을 그대로 올립니다.

```
git add -A && git commit -m "사이트 수정" && git push origin main
```

## 광고 슬롯

`index.html` 의 `#ad-tools`(도구 아래), `#affiliate-slot`(채널 아래) 두 곳에 자리만 잡아 두었습니다.
AdSense 승인 후 `hidden` 을 지우고 `data-ad-client`·`data-ad-slot` 을 실제 값으로 바꾸고, `<head>` 의 AdSense 스크립트 주석을 풀면 노출됩니다.
AdMob 앱 검증용 `app-ads.txt` 를 쓸 경우 실제 게시자 ID로 만들어 도메인 루트(`/app-ads.txt`)에 올려야 합니다.

## 구성

| 경로 | 내용 |
| --- | --- |
| `index.html` | 랜딩(허브) 페이지, 인라인 CSS |
| `404.html` | 404 안내 |
| `og-image.png` | 공유 미리보기 이미지 (1200×630) |
| `favicon.svg` | 파비콘 |
| `robots.txt`, `sitemap.xml` | 검색엔진 안내 |
| `salary/`, `lotto/` | 각 웹앱 (상대경로 전용, 하위 경로 배포 호환) |

© 2026 길동님
