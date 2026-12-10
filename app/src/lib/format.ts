// 把資料裡的句子拆成畫面上的短標籤和大數字。只拆不改字；拆不出來就回傳 null，畫面改顯示原句。

/** 括號前面的部分：「多功能綜合訓練機（館內僅 1 台）」→「多功能綜合訓練機」 */
export function head(text: string): string {
  return text.split(/\s*[（(]/)[0].trim();
}

export interface Dose {
  sets: string;
  /** 組／趟 */
  setsUnit: string;
  /** 每邊／每腳／每手 */
  side?: string;
  amount: string;
  /** 下／公尺 */
  amountUnit: string;
}

/** 「2–3 組 × 每邊 8–10 下」 */
export function parseDose(text: string): Dose | null {
  const m = text.match(/^([\d–]+)\s*(組|趟)\s*×\s*(每[邊腳手])?\s*([\d–]+)\s*(下|公尺)/);
  return m ? { sets: m[1], setsUnit: m[2], side: m[3], amount: m[4], amountUnit: m[5] } : null;
}

/** 取最後一個時間（「換腳休 30 秒，組間 2 分鐘」要的是組間那個） */
export function parseRest(text: string): { value: string; unit: string } | null {
  const last = text.match(/\d+(?:–\d+)?\s*(?:秒|分鐘)(?:–\d+\s*分鐘)?/g)?.at(-1);
  if (!last) return null;
  const simple = last.match(/^(\d+(?:–\d+)?)\s*(秒|分鐘)$/);
  return simple ? { value: simple[1], unit: simple[2] } : { value: last, unit: '' };
}

/** 「1 秒推出 → 停 2 秒 → 1 秒收回」 */
export function tempoSteps(text: string): string[] {
  return text.split('→').map((s) => s.trim());
}

/** 「常見錯誤：身體站太直 ＋ 只用手推」→ 兩個重點 */
export function errorPoints(title: string): string[] {
  return title
    .replace(/^常見錯誤[：:]/, '')
    .split('＋')
    .map((s) => s.trim());
}

/** 第一句和剩下的 */
export function splitFirstSentence(text: string): [string, string] {
  const end = text.indexOf('。');
  return end < 0 ? [text, ''] : [text.slice(0, end + 1), text.slice(end + 1)];
}
