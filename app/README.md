# 홍국기문 앱 (iOS · Android)

저장소 맨 위의 웹사이트를 그대로 앱에 넣습니다 (Capacitor 9). 계산과 화면은 모두 앱 안에 있어 인터넷 없이 열립니다.

준비물: Node 24 이상. iOS 는 맥과 Xcode 27 이상, Android 는 Android Studio 2026.1.4 이상.

```
cd app
npm install
npm run sync              # 웹사이트를 고친 뒤마다 실행
npx cap open ios          # Xcode 로 열기
npx cap open android      # Android Studio 로 열기
```

- 앱에서는 "계산 규칙과 확인할 점" 을 숨깁니다 (`build-www.js` 가 `in-app` 을 붙임).
- 저장한 명반은 기기 안에만 둡니다. Android 자동 백업은 꺼 두었습니다.
- 앱 ID `com.elva73.gimun` 은 스토어에 한 번 올리면 바꿀 수 없습니다.
- 아이콘 원본은 `icon/icon.svg`, 만들 때 쓴 그림은 `assets/` 입니다. 바꿀 때는 `npx @capacitor/assets generate --ios --android`.
