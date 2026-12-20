import { Fragment } from 'react';

/**
 * Heading text split into letters for the home page letter-by-letter entrance (hooks/useReveal + main.css
 * "letter headings"). Put it inside an element with the `lr` class. Letters are grouped per word, so lines only
 * break between words. Screen readers get the plain text; the split copy is hidden from them.
 * Elsewhere (service / company pages) it renders as ordinary text.
 */
export function Letters({ text }: { text: string }) {
  return (
    <>
      <span className="lr-sr">{text}</span>
      <span aria-hidden="true">
        {text.split(' ').map((word, w) => (
          <Fragment key={w}>
            {w > 0 && ' '}
            {word && (
              <span className="lr-w">
                {Array.from(word).map((ch, c) => (
                  <span key={c} className="lr-c">
                    {ch}
                  </span>
                ))}
              </span>
            )}
          </Fragment>
        ))}
      </span>
    </>
  );
}
