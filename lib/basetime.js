// 단기예보(getVilageFcst) base_date / base_time 계산
// 발표 시각: 02, 05, 08, 11, 14, 17, 20, 23시 (1일 8회).
// 각 발표 자료는 발표 시각 이후 약 10분 뒤부터 제공되므로 버퍼를 둔다.

const ANNOUNCE_HOURS = [2, 5, 8, 11, 14, 17, 20, 23];
const PUBLISH_DELAY_MIN = 10; // 발표 후 제공까지 버퍼(분)

function pad2(n) {
  return String(n).padStart(2, "0");
}

function formatDate(d) {
  return `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}`;
}

/**
 * 주어진 시각 기준으로 사용 가능한 가장 최근 발표 base_date/base_time을 반환한다.
 * @param {Date} [now] 기준 시각 (기본: 현재)
 * @returns {{ base_date: string, base_time: string }}
 */
export function getBaseDateTime(now = new Date()) {
  // 발표 후 제공 지연을 반영: 현재 시각에서 버퍼만큼 빼서 판단.
  const ref = new Date(now.getTime() - PUBLISH_DELAY_MIN * 60 * 1000);
  const hour = ref.getHours();

  // 현재 시각 이하인 발표 시각 중 가장 늦은 것.
  let chosen = null;
  for (const h of ANNOUNCE_HOURS) {
    if (hour >= h) chosen = h;
  }

  if (chosen === null) {
    // 02시 발표 전 → 전날 23시 발표 사용.
    const prev = new Date(ref);
    prev.setDate(prev.getDate() - 1);
    return { base_date: formatDate(prev), base_time: "2300" };
  }

  return { base_date: formatDate(ref), base_time: `${pad2(chosen)}00` };
}
