# 🎮 League of Legends 인게임 시각화 프로젝트

리그오브레전드 API를 활용하여 KR 서버 플레이어의 실시간 게임 상태를 시각화하는 웹 애플리케이션입니다.

## 📋 주요 기능

- ✅ 플레이어 검색 (Riot ID: 닉네임#태그)
- ✅ 게임 중 여부 확인
- ✅ 실시간 게임 정보 시각화:
  - 블루팀 vs 레드팀 구성
  - 팀 구성 정보
  - 승률 예측 기능
- ✅ **최근 게임 분석 (게임 종료 후)**:
  - 팀별 골드 차이 시각화
  - 오브젝트 비교 (드래곤, 바론, 전령, 타워, 억제기)
  - 킬/데스 통계
  - 승패 결과
- ✅ 2분 새로고침 제한 (Rate Limiting)

## 🚀 시작하기

### 1. 사전 요구사항

- Node.js (v14 이상)
- Riot Games API 키

### 2. Riot API 키 발급

1. [Riot Developer Portal](https://developer.riotgames.com/)에 접속
2. 로그인 후 "DEVELOPMENT API KEY" 발급
3. API 키를 복사해둡니다

### 3. 설치 및 설정

```bash
# 의존성 설치
npm install

# 환경 변수 설정
cp .env.example .env
```

`.env` 파일을 열고 Riot API 키를 입력합니다:
```
RIOT_API_KEY=your_riot_api_key_here
PORT=3000
```

### 4. 실행

```bash
# 프로덕션 모드
npm start

# 개발 모드 (nodemon 사용)
npm run dev
```

브라우저에서 `http://localhost:3000` 접속

## 📖 사용 방법

1. **플레이어 검색**
   - 게임 닉네임과 태그를 입력 (예: 소다팝#SODA)
   - "검색" 버튼 클릭

2. **게임 상태 확인**
   - 게임 중이면 실시간 정보가 표시됩니다
   - 게임 중이 아니면 상태 메시지가 표시됩니다

3. **최근 게임 분석**
   - "최근 게임 불러오기" 버튼 클릭
   - 최근 5개 게임의 상세 통계 확인
   - 팀별 골드 차이, 오브젝트 비교 시각화

4. **데이터 새로고침**
   - "새로고침" 버튼을 클릭하여 최신 데이터 확인
   - 2분마다 새로고침 가능 (Rate Limiting)

## 🏗️ 프로젝트 구조

```
├── server.js           # Express 백엔드 서버
├── package.json        # 프로젝트 설정 및 의존성
├── .env                # 환경 변수 (API 키)
├── .env.example        # 환경 변수 예제
└── public/
    ├── index.html      # 메인 HTML
    ├── app.js          # 프론트엔드 로직
    └── style.css       # 스타일시트
```

## 🔧 기술 스택

- **백엔드**: Node.js, Express.js
- **프론트엔드**: HTML, CSS, JavaScript
- **API**: Riot Games API
- **기타**: Axios, CORS, dotenv

## 📊 API 엔드포인트

### GET `/api/summoner/:gameName/:tagLine`
플레이어 정보 조회

**응답 예시:**
```json
{
  "id": "summoner_id",
  "puuid": "puuid",
  "summonerLevel": 123,
  "profileIconId": 4567,
  "gameName": "소다팝",
  "tagLine": "SODA"
}
```

### GET `/api/spectator/:summonerId`
실시간 게임 정보 조회

**응답 예시:**
```json
{
  "gameId": 123456789,
  "gameMode": "CLASSIC",
  "gameLength": 720,
  "participants": [...],
  "bannedChampions": [...]
}
```

### GET `/api/champion/:championId`
챔피언 정보 조회

### GET `/api/matches/:puuid?count=5`
최근 매치 ID 목록 조회

**응답 예시:**
```json
["KR_1234567890", "KR_9876543210", ...]
```

### GET `/api/match/:matchId`
매치 상세 정보 조회 (게임 종료 후)

**응답 예시:**
```json
{
  "matchId": "KR_1234567890",
  "gameDuration": 1800,
  "teams": {
    "blue": {
      "win": true,
      "gold": 75000,
      "kills": 25,
      "objectives": {
        "dragon": 3,
        "baron": 1,
        "tower": 8,
        "inhibitor": 2
      }
    },
    "red": { ... }
  }
}
```

## ⚠️ 알려진 제한사항

### Riot API 제한
- **실시간 골드 데이터**: Spectator API v5는 실시간 골드 정보를 제공하지 않습니다
- **실시간 오브젝트 상세**: 드래곤, 바론 등의 정확한 획득 횟수는 게임 중 제공되지 않습니다
- **실시간 상세 통계**: 킬, 데스, 어시스트 등의 상세 정보는 게임 중에는 제공되지 않습니다

### ✅ 해결방법
- **게임 종료 후 데이터**: Match API V5를 통해 게임 종료 후 모든 상세 데이터를 확인할 수 있습니다
- "최근 게임 불러오기" 기능으로 완료된 게임의 골드, 오브젝트, 킬 등 모든 통계를 시각화합니다

### API 키 제한
- Development API 키는 20 requests/second, 100 requests/2 minutes로 제한됩니다
- 프로덕션 사용을 위해서는 Personal API Key 또는 Production API Key가 필요합니다

## 🎯 목적

이 프로젝트의 주요 목적은 인게임 상황을 시각화하여 **승률을 예측**하는 것입니다. 하지만 Riot API의 제한으로 인해 실시간 상세 데이터가 제한적이므로, 현재는 기본적인 팀 구성 정보를 바탕으로 예측을 제공합니다.

## 🔮 향후 개선사항

- [ ] Third-party API 연동 (실시간 골드, 오브젝트 데이터)
- [ ] 머신러닝 기반 승률 예측 모델
- [ ] 플레이어 전적 분석
- [ ] 실시간 알림 기능
- [ ] 모바일 반응형 개선

## 📝 라이선스

MIT License

## 👨‍💻 개발자

이 프로젝트는 League of Legends API를 활용한 학습 및 데모 목적으로 제작되었습니다.

---

**참고**: 이 프로젝트는 Riot Games API를 사용하며, Riot Games의 공식 제품이 아닙니다.
