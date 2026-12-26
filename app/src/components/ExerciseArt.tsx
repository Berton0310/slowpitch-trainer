import { useState } from 'react';
import Pictogram from './Pictogram';

/** 動作縮圖：統一使用批次渲染的 3D 靜態縮圖（./3d-thumbs/<id>.webp），失敗時降級為線條圖示。 */
export default function ExerciseArt({ id }: { id: string }) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <span className="art">
        <Pictogram id={id} />
      </span>
    );
  }

  return (
    <span className="art art-3d">
      <img
        src={`./3d-thumbs/${id}.webp`}
        alt=""
        width={48}
        height={48}
        loading="lazy"
        decoding="async"
        onError={() => setFailed(true)}
      />
    </span>
  );
}

