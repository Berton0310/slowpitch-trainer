import Pictogram from './Pictogram';

/** 動作縮圖：線條圖示。12 個動作都改用 2D 人偶後不再讀 poster.jpg（先要 poster 再等 404 會讓縮圖空白一下）。 */
export default function ExerciseArt({ id }: { id: string }) {
  return (
    <span className="art">
      <Pictogram id={id} />
    </span>
  );
}
