# 설치, 실기기 테스트와 시연용 APK

기준일: 2026-11-14. **GitHub에서 처음 코드를 받은 개발자**를 위한 순서다. macOS 터미널을 기준으로 설명하며 Windows 차이는 마지막에 정리했다. 명령은 별도 안내가 없으면 `package.json`이 있는 `FE/`에서 실행한다.

## 먼저 구분하기

| 목적                                  | 사용할 것                    | PC·Metro 필요 여부                             |
| ------------------------------------- | ---------------------------- | ---------------------------------------------- |
| 코드를 수정하면서 실제 폰으로 개발    | 전용 개발 빌드와 `npm start` | 개발 서버 필요                                 |
| 다른 사람에게 설치 파일을 전달해 시연 | JS가 포함된 release APK      | Metro 불필요. 서버·카카오·지도용 인터넷은 필요 |

`npm start`는 앱 설치 명령이 아니다. `npm run export:android`도 APK 생성 명령이 아니다. 처음에는 개발 빌드를 설치하고, 최종 시연에는 아래 APK 절차를 별도로 따른다.

## 1. PC에 준비할 도구

| 도구               | 준비 기준                                                                       |
| ------------------ | ------------------------------------------------------------------------------- |
| Git                | 저장소 접근 가능한 GitHub 계정과 Git                                            |
| Node.js            | 24.21.0. `.nvmrc`와 동일하게 맞춤                                               |
| npm                | 11.19.0. `engine-strict`가 있어 다른 버전은 설치가 차단될 수 있음               |
| JDK                | 21. `java`, `keytool` 사용 가능해야 함                                          |
| Android Studio     | 현재 Gradle·SDK를 지원하는 버전                                                 |
| Android SDK        | Platform 37, Build-Tools 37.0.0, Platform-Tools, Command-line Tools             |
| 네이티브 빌드 도구 | NDK 27.1.12297006 등 Gradle이 요구하는 버전. SDK Manager에서 설치·라이선스 동의 |
| OpenSSL            | 카카오 키 해시 계산용. macOS 기본 도구 사용 가능                                |
| 휴대폰             | Android, 데이터 전송 가능한 USB 케이블, 실제 페어링 기기                        |

Node는 [nvm 공식 설치 안내](https://github.com/nvm-sh/nvm#installing-and-updating), JDK는 [Temurin 공식 다운로드](https://adoptium.net/temurin/releases/?version=21), Android Studio는 [공식 다운로드](https://developer.android.com/studio)를 참고한다. 전역 `expo-cli`나 카카오 패키지를 따로 설치하지 않는다. 프로젝트 패키지는 뒤의 `npm ci`로 함께 설치된다.

Android Studio의 SDK Manager에서 위 SDK·도구를 준비한다. API 35 에뮬레이터를 쓸 경우 시스템 이미지도 추가한다. API 37은 앱을 **빌드**하는 SDK이며, Galaxy Z Flip3 Android 15는 API 35인 **실행·검증** 환경이다.

### macOS 환경변수

JDK 21과 Android SDK를 설치한 뒤 `~/.zshrc`에 아래 값을 추가한다. SDK를 다른 폴더에 설치했다면 Android Studio에 표시되는 실제 경로를 사용한다.

```bash
export JAVA_HOME=$(/usr/libexec/java_home -v 21)
export ANDROID_HOME="$HOME/Library/Android/sdk"
export PATH="$JAVA_HOME/bin:$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$PATH"
```

```bash
source ~/.zshrc
java -version
adb version
git --version
```

JDK를 찾지 못하면 `/usr/libexec/java_home -V`로 설치 경로를 확인한다. Android Studio의 Gradle JDK도 같은 JDK 21로 맞춘다.

## 2. 저장소 받기와 의존성 설치

### 처음 받는 경우

기본 브랜치 `main`이 시연 기준 코드다. 개인 작업 브랜치(`onjunku`, `ummpa`)의 최신 코드를 보려면 clone 뒤에 `git switch <브랜치>`로 바꾼다. 브랜치마다 코드가 다를 수 있다.

```bash
git clone https://github.com/YongYong-14/FE.git
cd FE
nvm install
nvm use
npm install --global npm@11.19.0
node --version
npm --version
npm ci
```

`nvm` 명령이 없다면 먼저 nvm 설치와 셸 초기화를 마친다. nvm을 사용하지 않는 환경은 Node 24.21.0을 직접 설치한다. 의존성 버전은 lockfile을 사용하므로 초기 설치·팀원 코드 재현에는 `npm ci`를 쓴다.

### 이미 받은 저장소 갱신

```bash
git status
git fetch origin
git switch main
git pull --ff-only origin main
npm ci
```

수정 중인 파일이 있다면 먼저 별도 커밋이나 stash로 보관한다. 브랜치 전환·pull을 위해 로컬 변경을 강제로 지우지 않는다. 다른 브랜치의 변경을 합치는 것은 pull과 별도의 작업이다.

## 3. `.env` 만들기

```bash
cp .env.example .env
```

이미 `.env`가 있으면 덮어쓰지 말고 `.env.example`과 비교해 누락 변수만 추가한다. 아래 앱 키 자리에는 팀 프로젝트의 카카오디벨로퍼스 앱에서 받은 값을 넣는다. 예시 문구를 그대로 넣지 않는다.

```dotenv
EXPO_PUBLIC_API_BASE_URL=https://54-116-235-74.sslip.io/api/v1
EXPO_PUBLIC_KAKAO_NATIVE_APP_KEY=프로젝트의_네이티브_앱_키
EXPO_PUBLIC_KAKAO_REST_API_KEY=프로젝트의_REST_API_키
EXPO_PUBLIC_AGREEMENT_VERSION=
EXPO_PUBLIC_MAP_TILE_URL=
```

| 변수                               | 값과 역할                                                                              |
| ---------------------------------- | -------------------------------------------------------------------------------------- |
| `EXPO_PUBLIC_API_BASE_URL`         | 서버 API 기본 주소. `/api/v1`은 없을 때만 자동으로 붙음. Swagger HTML 주소를 넣지 않음 |
| `EXPO_PUBLIC_KAKAO_NATIVE_APP_KEY` | 카카오 로그인·Android 지도에 사용하는 프로젝트 앱 키. 실제 기능 시연에 필요            |
| `EXPO_PUBLIC_KAKAO_REST_API_KEY`   | 카카오 상호·건물명·주소 검색용. 비우면 Android 지오코더 경로 사용                      |
| `EXPO_PUBLIC_AGREEMENT_VERSION`    | 서버 약관 버전. 비우면 `2026-11-06-v1`. 서버와 다를 때만 팀 허용값으로 변경            |
| `EXPO_PUBLIC_MAP_TILE_URL`         | 웹·네이티브 지도 미준비 환경의 타일 주소 `{z}/{x}/{y}`. 비우면 OSM                     |

**`EXPO_PUBLIC_KAKAO_ACCESS_TOKEN`은 추가하거나 채우지 않는다.** 현재 로그인은 SDK가 로그인한 사람의 토큰을 받아 서버 JWT로 교환한다. 팀원끼리 사용자 액세스 토큰을 공유하지 않는다.

`.env`는 로컬 설정이고 Git에 올라가지 않는다. `.env.example`은 팀에 공유하는 변수 양식이다. `.env.local`이나 셸에 같은 변수가 있으면 `.env`보다 우선할 수 있으므로 값이 반영되지 않을 때 중복 설정을 확인한다.

`EXPO_PUBLIC_` 값은 앱 번들에서 읽을 수 있다. 카카오 Admin 키, 클라이언트 시크릿, JWT·서명 비밀 키는 넣지 않는다. 배포 APK는 빌드 시점 값을 포함하므로 `.env` 변경 후 다시 만들어야 한다. [Expo 환경변수 안내](https://docs.expo.dev/guides/environment-variables/)를 참고한다.

## 4. 휴대폰 USB 연결

1. 휴대폰 설정의 소프트웨어 정보에서 빌드 번호를 여러 번 눌러 개발자 옵션을 연다.
2. 개발자 옵션에서 USB 디버깅을 켠다.
3. 데이터 전송 가능한 USB 케이블로 PC와 연결한다.
4. 휴대폰을 잠금 해제하고 **이 컴퓨터의 USB 디버깅 허용** 창을 승인한다.
5. 터미널에서 확인한다.

```bash
adb devices
```

기기 ID 뒤가 `device`여야 한다. `unauthorized`이면 10절을 먼저 확인한다. 여러 기기가 연결돼 있으면 기기를 선택하거나 `adb -s <기기_ID>`를 사용한다. 기기 ID는 각자의 `adb devices` 결과를 사용한다.

## 5. Android 생성과 카카오 설정

### 5-1. 네이티브 프로젝트 생성

`.env`의 네이티브 앱 키를 입력한 상태에서 실행한다.

```bash
npm run prebuild:android
```

`android/`는 각자의 PC에서 생성되며 Git에 포함되지 않는다. 카카오 로그인·지도·블루투스·위치 패키지는 이미 등록되어 있으므로 다시 개별 설치하지 않는다.

### 5-2. 실제 서명 파일 확인

```bash
cd android
./gradlew :app:signingReport
cd ..
```

`debug`와 `release`의 Store·Alias를 확인한다. 현재 Expo 생성 설정은 둘 다 `android/app/debug.keystore`, 별칭 `androiddebugkey`를 사용한다. 일반 안내의 `~/.android/debug.keystore`를 이 프로젝트의 실제 파일이라고 가정하지 않는다.

현재 설정이 위와 같을 때 키 해시는 다음으로 계산한다.

```bash
keytool -exportcert \
  -alias androiddebugkey \
  -keystore android/app/debug.keystore \
  -storepass android \
  -keypass android \
  | openssl sha1 -binary \
  | openssl base64
```

파일·별칭 오류가 출력되면 계산 결과를 등록하지 말고 경로부터 바로잡는다. 별도 서명 설정을 쓴다면 signingReport에 나온 실제 파일과 별칭으로 계산한다. 여기에 쓰는 `android` 암호는 기본 개발용 키스토어의 값이다.

### 5-3. 카카오디벨로퍼스 등록

팀 프로젝트의 카카오 앱에서 다음을 확인한다.

| 설정              | 확인할 내용                                                               |
| ----------------- | ------------------------------------------------------------------------- |
| Android 앱 정보   | 패키지명 `com.yongyong14.seulkkamalkka`                                   |
| 키 해시           | 방금 실제 서명 파일에서 구한 값. 기존 팀원 값은 유지하고 필요한 값을 추가 |
| 카카오 로그인     | 해당 프로젝트 앱의 카카오 로그인 사용 설정                                |
| 카카오맵·로컬 API | 지도와 장소 검색에 필요한 제품 사용 설정·호출 제한                        |
| 앱 키             | `.env`의 네이티브·REST 키가 이 프로젝트 앱의 값인지 확인                  |
| 백엔드 검증       | 백엔드가 검증하는 카카오 앱도 같은 프로젝트 앱이어야 함                   |

콘솔 위치는 현재 **앱 → 플랫폼 키 → 네이티브 앱 키 → Android 앱 정보**를 기준으로 찾는다. 개발자별 키 해시는 실제 서명 환경에 따라 달라질 수 있다. 앱 이용이 테스트 계정으로 제한된 상태라면 해당 설정도 확인한다. 팀원 초대 자체가 모든 사용자의 로그인 필수 조건은 아니다. [카카오 Android 설정 안내](https://developers.kakao.com/docs/ko/android/getting-started)를 참고한다.

## 6. 실제 폰에 개발 빌드 설치

폰이 `adb devices`에서 `device`로 보이면 실행한다.

```bash
npm run android:device
```

연결 기기 목록에서 자신의 폰을 선택한다. 이 명령은 네이티브 빌드, 설치와 개발 실행을 진행한다. 최초 실행은 Gradle·SDK 다운로드로 시간이 걸릴 수 있다.

개발 빌드를 설치한 뒤 JS·화면을 수정하며 다시 실행할 때는 다음을 사용한다.

```bash
npm start
```

터미널의 `a`로 Android 앱을 열거나 설치된 개발 클라이언트를 실행한다. 같은 네트워크에서 연결되지 않을 경우 USB 연결 상태에서 다음을 사용할 수 있다.

```bash
adb reverse tcp:8081 tcp:8081
npm start -- --localhost
```

Metro 포트를 바꿨다면 포트도 맞춘다. 네이티브 패키지·앱 키·권한·플러그인 변경 후에는 `npm run prebuild:android`와 `npm run android:device`를 다시 실행한다. JS·스타일 수정은 일반적으로 재빌드 없이 반영된다. [Expo 로컬 개발 빌드 안내](https://docs.expo.dev/guides/local-app-development/)를 참고한다.

## 7. 권한과 실제 시연 준비

1. 카카오로 로그인하고 필수 약관에 동의한다.
2. 앱 권한 안내에서 정확한 위치와 근처 기기를 허용하고 휴대폰 GPS·블루투스를 켠다.
3. 화면 밖에서 연결 해제 순간의 위치를 확보하려면 위치 권한의 항상 허용 설정도 확인한다. 배터리 예외는 선택 사항이다.
4. 주차 감지 알림을 확인하려면 알림 권한도 허용한다. 알림 거부는 앱 복귀 후 위치 확인을 막지 않는다.
5. Android 블루투스 설정에서 차량 오디오·이어폰·스피커를 페어링하고 실제 연결한다.
6. 앱의 내 차 등록에서 그 기기 한 개를 선택한다. 기기 이름을 `Avante`로 시연하려면 OS에서 실제 기기 이름을 설정하고 사용한다. 코드에 예시 기기를 추가하지 않는다.
7. 홈에서 연결 상태를 확인하고 기기 전원이나 OS 설정으로 연결을 해제한다.

GPS는 **휴대폰**에서 읽는다. 블루투스 기기에 GPS가 있을 필요는 없다. 앱을 실행한 실제 위치가 용인시 밖이면 주차 확인·분석이 제한된다.

### 시연 확인표

- [ ] 로그인·약관·차량 등록과 재실행 복원
- [ ] 등록 기기 해제 시 홈에서 위치 확인 자동 진입
- [ ] 다른 앱 이용 중 해제 시 주차 감지 알림, 앱 복귀 후 진행
- [ ] 중앙 고정 핀·지도 이동·현재 GPS·주소와 정확도
- [ ] 15초·게이지·조작 중 정지·남은 시간 재개·시간 연장
- [ ] 자동 만료 후 횡단보도 응답 전 분석 대기
- [ ] 횡단보도 예/아니요 분류, 리포트와 기록 일치
- [ ] 완료 전 재연결 취소와 이전 완료 기록 보존
- [ ] 주변 주차장 500m/1km, 가까운 순/무료 우선, 카드 상세
- [ ] 사후 설문 응답·건너뛰기, 로그아웃

실제 분석은 서버에 주차 기록을 생성할 수 있다. 폐기 가능한 테스트 계정을 사용하며 개별 기록 삭제가 가능하다고 가정하지 않는다. 자동 검사와 실제 서버 시연은 구분한다.

## 8. Metro 없이 실행되는 시연용 APK

이 절은 **시연 파일을 만드는 절차**이며 스토어 제출 절차가 아니다. 문서 정리만으로 APK 빌드·실기기 시연이 검증된 것은 아니다.

### 8-1. 빌드 전 확인

프로젝트 루트에서 다음을 실행한다.

```bash
nvm use
npm ci
npm run check
npm run test:parking-reports
npm run test:places
npm run test:device
npm run prebuild:android
```

APK에 포함할 서버·카카오 설정이 `.env`에 있는지 확인한다. `.env.local`·production용 파일·셸의 중복 값도 확인한다. 키 값이나 사용자 토큰을 검사 로그에 출력하지 않는다.

### 8-2. release APK 생성

Galaxy Z Flip3 등 ARM64 Android 실기기용으로 만든다.

```bash
cd android
./gradlew :app:assembleRelease -PreactNativeArchitectures=arm64-v8a
cd ..
```

예상 결과 파일:

```text
android/app/build/outputs/apk/release/app-release.apk
```

이 명령은 JS·자산을 APK에 포함한다. ARM64 전용 파일은 x86 에뮬레이터에 설치할 수 없다. 다른 ABI가 필요하면 해당 환경에서 지도 SDK의 지원 여부를 확인하고 별도로 빌드한다.

현재 생성 설정의 release는 개발용 키스토어로 서명된다. 시연 범위에서 사용하고 최종 파일의 서명을 확인한다. 서명 설정이 바뀌면 카카오 해시도 다시 등록한다. `android/`를 재생성하면 이 안에만 둔 별도 서명 설정·파일은 유지되지 않을 수 있다.

```bash
"$ANDROID_HOME/build-tools/37.0.0/apksigner" verify --print-certs \
  android/app/build/outputs/apk/release/app-release.apk
```

`signingReport`의 인증서와 최종 APK 인증서를 대조한다. unsigned APK가 나왔다면 설치·배포 완료로 간주하지 말고 서명 설정을 먼저 확인한다. 운영용 키를 새로 만들거나 Git에 넣는 절차는 이번 범위에 포함하지 않는다. [Expo 로컬 release 빌드 안내](https://docs.expo.dev/guides/local-app-production/)를 참고한다.

### 8-3. 설치와 단독 실행

```bash
adb install -r android/app/build/outputs/apk/release/app-release.apk
```

`-r`은 서명이 호환되는 기존 앱을 갱신한다. 서명이 다르면 설치가 거절될 수 있으며 데이터를 보존하려면 기존 서명으로 다시 빌드한다. 앱 삭제·재설치는 기기 저장 데이터를 지울 수 있으므로 자동 해결 명령으로 사용하지 않는다.

설치 후 Metro를 종료하고 USB를 분리한 상태에서 앱을 직접 연다. 카카오 로그인·지도·실제 서버 리포트가 동작해야 한다. 이때도 휴대폰의 인터넷 연결은 필요하다.

### 8-4. 공유

검증한 APK를 팀이 사용하는 다운로드 공간에 올리고 **파일 다운로드 링크**를 전달한다. QR이 필요하면 그 링크를 QR로 만든다. 개발 서버 QR은 설치 파일 배포용 QR이 아니다.

받는 사람은 APK를 다운로드하고 해당 브라우저·파일 앱의 출처 설치 허용 절차를 거쳐 설치한다. APK를 받는 사람에게 Node·Android Studio·`.env`는 필요 없다. 앱 권한, 카카오 계정, 블루투스 기기와 인터넷은 필요하다. 이 프로젝트에는 APK 자동 업로드·QR 생성·호스팅이 설정돼 있지 않다.

## 9. 자동 검사와 에뮬레이터

| 명령                           | 확인 범위                            |
| ------------------------------ | ------------------------------------ |
| `npm run check`                | TypeScript, ESLint, Prettier         |
| `npm run test:parking-reports` | 횡단보도·결과·기록 병합·응답 변환    |
| `npm run test:places`          | 카카오 검색 요청·결과 변환·오류·취소 |
| `npm run test:device`          | 기기·GPS·권한·상태 복원              |
| `npm run doctor`               | Expo 환경 진단                       |
| `npx expo install --check`     | Expo 의존성 호환                     |
| `npm run export:android`       | Android JS 번들. 네이티브 APK가 아님 |

네이티브 상태 검사:

```bash
cd android
./gradlew :vehicle-bluetooth:testDebugUnitTest
cd ..
```

자동 회귀 검사는 OS·HTTP 경계를 대체하며 실제 계정에 기록을 쓰지 않는다. 실제 블루투스·제조사별 백그라운드·최종 APK 검증을 대신하지 않는다.

에뮬레이터는 Android Studio의 Extended controls → Location에서 용인시 좌표를 지정할 수 있다. 실기기마다 개발 빌드 설치가 필요하듯 AVD마다도 설치해야 한다. API 35는 Flip3와 같은 Android 15 검증용이며 API 37 AVD 사용을 금지하는 뜻이 아니다. 실제 블루투스 연결·해제는 지원되는 물리 기기로 확인한다. 카카오 지도의 ABI 지원도 확인한다.

## 10. 자주 발생하는 문제

### `Device ... is unauthorized`

휴대폰 잠금을 풀고 USB 디버깅 허용 창을 승인한다. 창이 없으면 USB를 다시 연결하거나 개발자 옵션의 USB 디버깅 승인을 재설정한 뒤 다시 승인한다.

```bash
adb kill-server
adb start-server
adb devices
```

여전히 목록이 비어 있으면 케이블·USB 모드·포트와 Windows 기기 드라이버를 확인한다. [Android ADB 안내](https://developer.android.com/tools/adb)를 참고한다.

### `No development build ... is installed`

해당 폰·AVD에 개발 빌드가 없다. `npm run android:device`로 설치한다. `npm start`나 캐시 삭제만으로 해결되지 않는다.

### 카카오 로그인이나 지도 인증 실패

프로젝트 앱 키, 패키지명, **현재 설치 APK의 서명 키 해시**, 콘솔 제품 사용 설정을 확인한다. 팀원 각자의 서명이 다를 수 있다. 키를 수정했다면 prebuild와 앱 재설치를 수행한다. 수동 사용자 토큰으로 우회하지 않는다.

### 환경변수·화면 변경이 반영되지 않음

`.env.local`과 셸의 동일 변수, 현재 브랜치·Metro 프로젝트를 확인하고 앱을 완전히 reload한다. 캐시가 의심될 때만 다음을 사용한다.

```bash
npm run start:clear
```

이 명령은 로그인·차량·기록 데이터를 삭제하지 않는다. release APK는 새로 빌드해야 한다.

### 앱을 처음 실행한 상태로 되돌리고 싶음

아래는 선택적인 초기화 명령이다. **로그인·차량 캐시·로컬 기록·직접 응답·설문 등 이 앱의 기기 데이터를 지운다.** 서버 계정·서버 차량·서버 주차 기록은 삭제하지 않으므로 로그인 후 다시 보일 수 있다.

```bash
adb shell pm clear com.yongyong14.seulkkamalkka
```

서버 기록까지 지우려고 회원 탈퇴를 반복하지 않는다. 테스트 계정 데이터 정리는 별도로 합의한다.

### 블루투스 목록이 없거나 위치 확인이 안 됨

OS의 실제 페어링 여부, 블루투스·위치 서비스, 정확한 위치·근처 기기 권한을 확인한다. 앱은 새 기기를 스캔·페어링하지 않는다. 네이티브 모듈 누락 오류면 개발 빌드를 다시 설치한다. GPS·행정구역 조회 실패를 예시 좌표로 대체하지 않는다.

## 11. Windows 사용 시

- Git·Node·npm 명령은 동일하다. Node 24.21.0과 npm 11.19.0을 맞춘다.
- PowerShell 파일 복사는 `Copy-Item .env.example .env`를 사용한다.
- 사용자 환경변수의 `ANDROID_HOME`은 보통 `%LOCALAPPDATA%\Android\Sdk`, `JAVA_HOME`은 설치한 JDK 21 경로다. Path에 `platform-tools`를 추가한다.
- Gradle wrapper 명령은 `./gradlew` 대신 `.\gradlew.bat`를 사용한다.
- 카카오 해시 계산에는 OpenSSL이 필요하다. Git Bash 등에서 해당 도구가 사용 가능한지 확인하고 실제 서명 파일로 계산한다.
- `apksigner`는 `%ANDROID_HOME%\build-tools\37.0.0\apksigner.bat`에 해당한다. PowerShell은 환경변수를 `$env:ANDROID_HOME` 형식으로 참조한다.
- 삼성 휴대폰이 ADB에 보이지 않으면 공식 USB 드라이버 설치 여부도 확인한다.
