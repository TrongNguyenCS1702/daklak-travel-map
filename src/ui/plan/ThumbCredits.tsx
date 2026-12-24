import { useBoard } from './board';

/** Ghi công cho các ảnh nhỏ đang hiện: ảnh mở giấy phép nào cũng phải có tên người chụp. */
export default function ThumbCredits({ ids }: { ids: string[] }) {
  const { byId } = useBoard();
  const credits = new Set(
    ids.flatMap((id) => {
      const photo = byId.get(id)?.photos[0];
      return photo ? [`${photo.credit}, ${photo.license}`] : [];
    }),
  );
  return credits.size ? <p className="ngay__anh">Ảnh: {[...credits].join('; ')}</p> : null;
}
