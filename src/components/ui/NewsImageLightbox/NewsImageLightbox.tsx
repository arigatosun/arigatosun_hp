'use client';

import { useEffect, useRef, useState } from 'react';
import styles from './NewsImageLightbox.module.scss';

interface NewsImageLightboxProps {
  /** 拡大対象の画像を含む要素のセレクタ（本文の figure[data-news-img] 内の img を拾う） */
  containerSelector: string;
}

/**
 * ニュース本文の画像をクリックで拡大表示する。
 * 本文は dangerouslySetInnerHTML の HTML なので、コンテナへのイベント委譲で img を拾う。
 * 2枚横並びの画像も、押した1枚だけを拡大する。
 */
export default function NewsImageLightbox({ containerSelector }: NewsImageLightboxProps) {
  const [image, setImage] = useState<{ src: string; alt: string } | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const container = document.querySelector(containerSelector);
    if (!container) return;
    const onClick = (e: Event) => {
      const target = e.target;
      if (!(target instanceof HTMLImageElement) || !target.closest('figure[data-news-img]')) return;
      setImage({ src: target.currentSrc || target.src, alt: target.alt });
    };
    container.addEventListener('click', onClick);
    return () => container.removeEventListener('click', onClick);
  }, [containerSelector]);

  useEffect(() => {
    if (!image) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setImage(null);
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKey);
    closeRef.current?.focus();
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKey);
    };
  }, [image]);

  if (!image) return null;

  return (
    <div
      className={styles.overlay}
      role="dialog"
      aria-modal="true"
      aria-label="画像の拡大表示"
      onClick={() => setImage(null)}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- 本文の画像（Supabase Storage）を原寸比で拡大表示 */}
      <img src={image.src} alt={image.alt} className={styles.image} />
      <button ref={closeRef} type="button" className={styles.close} aria-label="閉じる" onClick={() => setImage(null)}>
        ×
      </button>
    </div>
  );
}
