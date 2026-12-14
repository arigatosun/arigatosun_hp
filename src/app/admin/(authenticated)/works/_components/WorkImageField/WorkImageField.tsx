'use client';

import { useEffect, useRef, useState } from 'react';
import { uploadWorkImage } from '../../../../_actions/upload';
import type { WorkImage } from '@/types/work';
import styles from './WorkImageField.module.scss';

interface WorkImageFieldProps {
  /** hidden input の name。値は {src,width,height} の JSON（未設定は空） */
  name: string;
  defaultValue?: WorkImage | null;
  /** 複数枚（ロゴアーカイブのスライダー）。値は src の配列の JSON */
  multiple?: boolean;
  defaultValues?: string[];
  onBusyChange?: (busy: boolean) => void;
}

/** 画像 URL から実寸を読む（公開ページで切り取らずに全体を出すため、縦横比を保存する） */
function readSize(src: string): Promise<{ width: number; height: number } | null> {
  return new Promise((resolve) => {
    const img = new window.Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/** 実績の画像を work-images バケットにアップロードする欄（1枚 / 複数枚） */
export default function WorkImageField({
  name,
  defaultValue = null,
  multiple = false,
  defaultValues = [],
  onBusyChange,
}: WorkImageFieldProps) {
  const [single, setSingle] = useState<WorkImage | null>(defaultValue);
  const [list, setList] = useState<string[]>(defaultValues);
  const [error, setError] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    onBusyChange?.(isUploading);
  }, [isUploading, onBusyChange]);

  const handleFiles = (files: FileList | null) => {
    const picked = Array.from(files ?? []);
    if (picked.length === 0) return;
    setError(null);
    setIsUploading(true);
    void (async () => {
      try {
        for (const file of multiple ? picked : picked.slice(0, 1)) {
          const formData = new FormData();
          formData.append('file', file);
          const result = await uploadWorkImage(formData);
          if (!result.ok) {
            setError(result.error);
            break;
          }
          if (multiple) {
            setList((prev) => [...prev, result.url]);
          } else {
            const size = await readSize(result.url);
            if (!size) {
              setError('画像の大きさを読み取れませんでした。別の画像でお試しください。');
              break;
            }
            setSingle({ src: result.url, ...size });
          }
        }
      } catch {
        setError('画像の処理に失敗しました。時間をおいて再度お試しください。');
      } finally {
        setIsUploading(false);
        if (inputRef.current) inputRef.current.value = '';
      }
    })();
  };

  const move = (index: number, direction: -1 | 1) => {
    setList((prev) => {
      const next = [...prev];
      const target = index + direction;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const images = multiple ? list : single ? [single.src] : [];
  const value = multiple ? JSON.stringify(list) : single ? JSON.stringify(single) : '';

  return (
    <div className={styles.root}>
      {images.length > 0 && (
        <ul className={styles.previews}>
          {images.map((src, index) => (
            <li key={`${src}-${index}`} className={styles.preview}>
              {/* 管理画面のサムネイルなので最適化は不要（アップロード直後の URL をそのまま出す） */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt="" className={styles.previewImg} />
              <div className={styles.previewActions}>
                {multiple && (
                  <>
                    <button type="button" onClick={() => move(index, -1)} disabled={index === 0}>
                      ←
                    </button>
                    <button type="button" onClick={() => move(index, 1)} disabled={index === images.length - 1}>
                      →
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => (multiple ? setList((prev) => prev.filter((_, i) => i !== index)) : setSingle(null))}
                >
                  削除
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <div className={styles.controls}>
        <label className={styles.uploadBtn}>
          {isUploading ? 'アップロード中...' : multiple ? '画像を追加' : single ? '別の画像にする' : '画像をアップロード'}
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            multiple={multiple}
            onChange={(e) => handleFiles(e.target.files)}
            className={styles.fileInput}
            disabled={isUploading}
          />
        </label>
        <span className={styles.hint}>jpg / png / webp / gif、5MB 以下</span>
      </div>
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      <input type="hidden" name={name} value={value} />
    </div>
  );
}
