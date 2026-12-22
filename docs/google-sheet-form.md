# 웹 폼 → 구글 시트 저장 방식 정리

장례매치에서 실제로 구축하고 검증한 방식. 다른 페이지에도 그대로 재사용할 수 있다.

## 전체 흐름

```
방문자가 폼 제출
  → Netlify Forms가 접수 (스팸 필터 Akismet 통과분만)
  → Netlify Function(submission-created) 자동 실행
  → Apps Script 웹 앱으로 전달 (환경 변수 APPS_SCRIPT_URL)
  → 구글 시트에 한 줄 추가 (접수ID로 중복 방지)
```

핵심: Netlify의 outgoing webhook을 직접 Apps Script로 보내면 안 된다.
Apps Script 응답을 Netlify가 실패로 판단해 재전송(중복)하다가
웹훅을 비활성화해 버린다. 중간에 함수를 끼워 항상 200을 반환하게 한다.

## 1. HTML 폼 (Netlify Forms)

```html
<form name="consult" method="POST" data-netlify="true"
      netlify-honeypot="bot-field" action="/thanks.html">
  <input type="hidden" name="form-name" value="consult">
  <p hidden><label>채우지 마세요 <input name="bot-field"></label></p>
  <input name="name" required>
  <input name="phone" required>
  <input name="region">
  <textarea name="message"></textarea>
  <label><input type="checkbox" name="privacy" required> 개인정보 동의</label>
  <button type="submit">상담 신청</button>
</form>
```

- Netlify 대시보드 Forms에서 **form detection을 켜고 재배포**해야 폼이 등록된다.
- 필드 `name`이 시트 열과 매핑되는 키다.

## 2. 구글 시트 + Apps Script

시트 첫 행에 열 제목, 마지막 열에 숨긴 `접수ID` 열을 둔다.
시트에서 확장 프로그램 → Apps Script에 아래 코드:

```javascript
const SECRET = '본인만-아는-긴-문자열';

function doPost(e) {
  if (!e || e.parameter.key !== SECRET) {
    return ContentService.createTextOutput('forbidden');
  }
  const body = JSON.parse(e.postData.contents);
  const payload = body.payload || body;
  const data = payload.data || payload;
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const id = payload.id || '';
    if (id && sheet.getRange('I:I').getValues().flat().includes(id)) {
      return ContentService.createTextOutput('duplicate');
    }
    sheet.appendRow([new Date(), data.name || '', data.phone || '',
      data.region || '', data.message || '',
      data.privacy ? '동의' : '', '신규', '', id]);
  } finally {
    lock.releaseLock();
  }
  return ContentService.createTextOutput('ok');
}
```

주의점:
- Netlify가 보내는 JSON은 `payload.data` 안에 필드가 들어 있다.
  `body.payload || body`, `payload.data || payload`로 양쪽 다 받아야 한다.
- 시트 시간대를 Asia/Seoul로 바꿔야 접수 시간이 맞는다.
- 배포: 배포 → 새 배포 → 웹 앱, 실행 계정 본인, 액세스 **모든 사용자**.
- 코드 수정 후에는 배포 관리 → 수정 → **새 버전**으로 배포해야 반영된다.
- 새 배포를 만들면 URL이 바뀐다. URL이 바뀌면 환경 변수도 교체해야 한다(404 원인).

## 3. Netlify Function (전달자)

`netlify/functions/submission-created.js` — 파일 이름이 곧 트리거다.
폼 신청이 접수되면 Netlify가 자동으로 실행한다.

```javascript
exports.handler = async (event) => {
  const url = process.env.APPS_SCRIPT_URL;
  if (!url) return { statusCode: 500, body: 'missing APPS_SCRIPT_URL' };
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: event.body,
    redirect: 'follow',
  });
  const text = await response.text();
  console.log('Apps Script 응답:', response.status, text.slice(0, 100));
  return { statusCode: 200, body: 'ok' };
};
```

`netlify.toml`에 함수 폴더를 명시한다:

```toml
[build]
  publish = "."

[functions]
  directory = "netlify/functions"
```

## 4. 환경 변수

Netlify → Environment variables에 추가:

- Key: `APPS_SCRIPT_URL` (코드와 정확히 같은 이름)
- Value: Apps Script 배포 URL + `?key=비밀문자열`
- Contains secret values 체크, Scopes에 Functions 포함
- 비밀 값을 체크하면 "모든 컨텍스트 동일 값"이 꺼지므로
  Production·Deploy Previews·Branch deploys에 같은 값을 각각 넣는다.

비밀 URL은 채팅·공개 레포에 적지 않는다. 입력할 때는 보이기 버튼을 켜서 확인한다.

## 5. 배포 연결 확인 (함정이었던 부분)

- Netlify가 연결된 GitHub 저장소가 실제 레포와 같은지 확인한다.
  엉뚱한 저장소에 붙어 있으면 옛 커밋만 계속 배포된다.
- Deploys에서 최신 배포 커밋이 GitHub main 최신 커밋과 같은지 본다.
- Functions 화면에 `submission-created`가 떠야 함수가 배포된 것이다.
  "Build your first function"이면 아직 안 올라간 것.

## 6. 테스트와 스팸

- 실제 문장으로 테스트 신청을 넣고 시트에 한 줄만 쌓이는지 확인한다.
- 짧은 시간에 같은 IP에서 의미 없는 문자열로 반복 제출하면
  Akismet이 스팸으로 분류해 시트에 안 간다. Forms의 Spam submissions에서 확인.
- 스팸에서 "스팸 아님"으로 옮겨도 함수는 다시 실행되지 않는다.
- 문제 생기면 Functions 로그의 "Apps Script 응답" 상태 코드부터 본다.
  404면 배포 URL 불일치, forbidden이면 비밀 문자열·파라미터 이름(`key`) 불일치.

## 체크리스트

1. 폼 HTML + form detection 켜고 재배포
2. 시트 열 제목 + 접수ID 열, 시간대 Asia/Seoul
3. Apps Script 코드 + 웹 앱 배포 (모든 사용자)
4. submission-created.js + netlify.toml 함수 폴더 명시
5. 환경 변수 APPS_SCRIPT_URL (배포 URL + ?key=비밀)
6. GitHub 저장소 연결·최신 커밋 배포 확인
7. Functions에 함수 뜨는지 확인, 옛 outgoing webhook은 삭제
8. 실제 문장 테스트 → 시트 한 줄 확인 → 테스트 행 삭제
