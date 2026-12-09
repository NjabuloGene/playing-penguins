import React, { useCallback, useEffect, useRef, useState } from 'react';
import Icon from './Icon';

const INTERVAL = 6000;

/**
 * Photo carousel. Features: previous/next buttons, dots, swipe on touch screens,
 * left/right arrow keys, autoplay that pauses on hover/focus and has a pause
 * button, and no autoplay for people who prefer reduced motion.
 */
export default function Carousel({ slides, label = 'Photo gallery' }) {
  const count = slides.length;
  const [index, setIndex] = useState(0);
  const [userPaused, setUserPaused] = useState(
    () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  );
  const [held, setHeld] = useState(false);
  const [failed, setFailed] = useState({});
  const touchX = useRef(null);

  const playing = !userPaused && !held && count > 1;
  const go = useCallback((i) => setIndex(((i % count) + count) % count), [count]);

  useEffect(() => {
    if (!playing) return undefined;
    const t = setTimeout(() => setIndex((i) => (i + 1) % count), INTERVAL);
    return () => clearTimeout(t);
  }, [playing, index, count]);

  if (count === 0) return null;

  function onKeyDown(e) {
    if (e.key === 'ArrowLeft') go(index - 1);
    if (e.key === 'ArrowRight') go(index + 1);
  }

  function onTouchEnd(e) {
    if (touchX.current === null) return;
    const dx = e.changedTouches[0].clientX - touchX.current;
    touchX.current = null;
    if (Math.abs(dx) > 40) go(index + (dx < 0 ? 1 : -1));
  }

  return (
    <section
      className="carousel"
      aria-roledescription="carousel"
      aria-label={label}
      onMouseEnter={() => setHeld(true)}
      onMouseLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setHeld(false);
      }}
      onKeyDown={onKeyDown}
    >
      <div
        className="carousel-viewport"
        onTouchStart={(e) => { touchX.current = e.touches[0].clientX; }}
        onTouchEnd={onTouchEnd}
      >
        <div
          className="carousel-track"
          style={{ transform: `translateX(-${index * 100}%)` }}
          aria-live={playing ? 'off' : 'polite'}
        >
          {slides.map((s, i) => (
            <figure
              key={s.src}
              className="carousel-slide"
              role="group"
              aria-roledescription="slide"
              aria-label={`${i + 1} of ${count}`}
              aria-hidden={i !== index}
            >
              {failed[s.src] ? (
                <div className="carousel-fallback">{s.alt}</div>
              ) : (
                <img
                  src={s.src}
                  alt={s.alt}
                  loading={i === 0 ? 'eager' : 'lazy'}
                  draggable="false"
                  onError={() => setFailed((f) => ({ ...f, [s.src]: true }))}
                />
              )}
              {s.caption && <figcaption>{s.caption}</figcaption>}
            </figure>
          ))}
        </div>

        {count > 1 && (
          <>
            <button type="button" className="carousel-btn carousel-prev" aria-label="Previous photo" onClick={() => go(index - 1)}>
              <Icon name="prev" size={22} />
            </button>
            <button type="button" className="carousel-btn carousel-next" aria-label="Next photo" onClick={() => go(index + 1)}>
              <Icon name="next" size={22} />
            </button>
          </>
        )}
      </div>

      {count > 1 && (
        <div className="carousel-bar">
          <div className="carousel-dots">
            {slides.map((s, i) => (
              <button
                key={s.src}
                type="button"
                className={`dot ${i === index ? 'is-active' : ''}`}
                aria-label={`Show photo ${i + 1}`}
                aria-current={i === index}
                onClick={() => go(i)}
              />
            ))}
          </div>
          <button
            type="button"
            className="carousel-toggle"
            aria-label={userPaused ? 'Play slideshow' : 'Pause slideshow'}
            onClick={() => setUserPaused((p) => !p)}
          >
            <Icon name={userPaused ? 'play' : 'pause'} size={16} />
          </button>
        </div>
      )}
    </section>
  );
}
