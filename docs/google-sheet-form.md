# 상담 신청 폼 → 구글 시트 연동

상담 신청이 들어오면 구글 시트에 한 줄씩 자동으로 쌓이게 하는 방법입니다.
Zapier 같은 유료 도구 없이 구글 Apps Script만으로 됩니다.

## 1. 구글 시트 만들기

1. 새 구글 시트를 만들고 이름을 `장례매치 상담 신청`으로 정합니다.
2. 첫 행에 열 제목을 적습니다.
   `접수일시 | 이름 | 연락처 | 지역 | 문의 내용 | 개인정보 동의 | 상태 | 메모`

## 2. Apps Script 붙여넣기

시트에서 **확장 프로그램 → Apps Script**를 열고 아래 코드를 붙여넣습니다.
`SECRET` 값은 본인만 아는 긴 문자열로 바꿉니다.

```javascript
const SECRET = '여기에-긴-비밀문자열';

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
    if (id) {
      const ids = sheet.getRange('I:I').getValues().flat();
      if (ids.includes(id)) {
        return ContentService.createTextOutput('duplicate');
      }
    }
    sheet.appendRow([
      new Date(),
      data.name || '',
      data.phone || '',
      data.region || '',
      data.message || '',
      data.privacy ? '동의' : '',
      '신규',
      '',
      id
    ]);
  } finally {
    lock.releaseLock();
  }
  return ContentService.createTextOutput('ok');
}
```

## 3. 웹 앱으로 배포

1. Apps Script에서 **배포 → 새 배포 → 웹 앱**을 선택합니다.
2. 실행 계정은 본인, 액세스 권한은 **모든 사용자**로 둡니다.
3. 배포 후 나오는 웹 앱 URL 뒤에 `?key=비밀문자열`을 붙여 복사합니다.

## 4. Netlify에 웹훅 등록

1. Netlify 대시보드 → funeral-match 사이트 → **Forms** → 설정(폼 알림).
2. **Outgoing webhook** 알림을 추가하고, 이벤트는 form submission, URL은 3번에서 복사한 주소를 넣습니다.

## 5. 테스트

사이트에서 본인 이름으로 상담 신청을 한 번 넣고,
구글 시트에 한 줄이 쌓이는지, Netlify Forms에도 뜨는지 확인합니다.

주의: 웹 앱 URL과 비밀 문자열은 다른 사람에게 공유하지 말고, 채팅에도 적지 마세요. Netlify 웹훅 칸에 본인이 직접 붙여넣으면 됩니다.
