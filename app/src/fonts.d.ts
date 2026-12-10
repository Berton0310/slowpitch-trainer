// @fontsource/big-shoulders-display 的 exports 會自己補上 .css，
// 所以 main.tsx 的匯入路徑不能寫副檔名，TypeScript 就認不出那是 CSS。這裡告訴它這些是純樣式匯入。
declare module '@fontsource/big-shoulders-display/*';
