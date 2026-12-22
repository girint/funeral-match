// Netlify Forms 상담 신청이 접수되면 자동으로 실행되어
// 구글 시트 Apps Script 웹 앱으로 내용을 전달한다.
// 전달 주소(비밀 문자열 포함)는 Netlify 환경 변수 APPS_SCRIPT_URL 에 둔다.
exports.handler = async (event) => {
  const url = process.env.APPS_SCRIPT_URL;
  if (!url) {
    console.error('APPS_SCRIPT_URL 환경 변수가 없습니다.');
    return { statusCode: 500, body: 'missing APPS_SCRIPT_URL' };
  }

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
