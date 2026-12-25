import sprite from './scenes.svg?raw';

/** Tám hình vẽ, chèn một lần cho cả trang để thẻ gọi bằng `<use>`; màu theo token nên đổi theo sáng tối. */
export default function SceneSymbols() {
  return <div className="sr-only" aria-hidden="true" dangerouslySetInnerHTML={{ __html: sprite }} />;
}
