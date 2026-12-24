import { Fragment } from 'react';
import { findRanges } from './search';

/** Tô đậm các từ khớp câu tìm. */
export default function Highlight({ text, query }: { text: string; query: string }) {
  const source = text.normalize('NFC');
  let done = 0;
  const parts = findRanges(source, query).map(([from, to]) => {
    const before = source.slice(done, from);
    done = to;
    return (
      <Fragment key={from}>
        {before}
        <mark>{source.slice(from, to)}</mark>
      </Fragment>
    );
  });
  return (
    <>
      {parts}
      {source.slice(done)}
    </>
  );
}
