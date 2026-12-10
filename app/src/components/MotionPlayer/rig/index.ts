// 有 2D 示範的動作：exercises/ 資料夾裡每個檔案一個動作，檔名就是動作 id（例如 db-rdl.ts），
// 用 export default 匯出 Rig。放進去就自動登記，不用改這個檔案。
// 沒有 2D 示範的動作照舊讀 public/motion/<id>/ 的影片。
import type { Rig } from './types';

const modules = import.meta.glob<{ default: Rig }>('./exercises/*.ts', { eager: true });

export const rigs: Record<string, Rig> = Object.fromEntries(
  Object.entries(modules).map(([path, mod]) => [path.replace(/^.*\/|\.ts$/g, ''), mod.default]),
);
