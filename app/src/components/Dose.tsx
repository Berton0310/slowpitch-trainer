import { parseDose } from '../lib/format';

/** 組數×次數：數字放大。拆不出來就顯示原句。 */
export default function Dose({ text }: { text: string }) {
  const dose = parseDose(text);
  if (!dose) return <span className="dose">{text}</span>;
  return (
    <span className="dose">
      <b>{dose.sets}</b>
      {dose.setsUnit}
      <span className="dose-x">×</span>
      {dose.side}
      <b>{dose.amount}</b>
      {dose.amountUnit}
    </span>
  );
}
