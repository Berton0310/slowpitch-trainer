import { useState } from 'react';
import { motionUrl } from '../lib/content';
import Pictogram from './Pictogram';

/** 動作縮圖：有 poster.jpg 用照片，沒有就用線條圖示。 */
export default function ExerciseArt({ id }: { id: string }) {
  const [failedId, setFailedId] = useState<string | null>(null);
  return (
    <span className="art">
      {failedId === id ? (
        <Pictogram id={id} />
      ) : (
        <img src={motionUrl(id, 'poster.jpg')} alt="" loading="lazy" onError={() => setFailedId(id)} />
      )}
    </span>
  );
}
