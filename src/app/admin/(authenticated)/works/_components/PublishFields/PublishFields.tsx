'use client';

import { useRef, useState } from 'react';
import styles from './PublishFields.module.scss';

interface PublishFieldsProps {
  isPublished: boolean;
  publishedAt: string | null;
  isPending: boolean;
  /** 画像のアップロード中は保存させない */
  isBusy?: boolean;
}

function toDatetimeLocal(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/**
 * 公開日時と「下書き保存 / 公開する」ボタン（ニュースと同じ動き）。
 * - React 19 の form action では押したボタンの name/value が送られないことがあるため、hidden の intent を書き換える
 * - 公開日時はブラウザの時刻で UTC に直して hidden で送る（サーバーが UTC で読み違えないように）
 */
export default function PublishFields({ isPublished, publishedAt, isPending, isBusy = false }: PublishFieldsProps) {
  const intentRef = useRef<HTMLInputElement>(null);
  const localRef = useRef<HTMLInputElement>(null);
  const isoRef = useRef<HTMLInputElement>(null);
  const [pendingIntent, setPendingIntent] = useState<'draft' | 'publish' | null>(null);

  const prepare = (intent: 'draft' | 'publish') => {
    if (intentRef.current) intentRef.current.value = intent;
    const local = localRef.current?.value ?? '';
    const d = local ? new Date(local) : null;
    if (isoRef.current) isoRef.current.value = d && !Number.isNaN(d.getTime()) ? d.toISOString() : local;
    setPendingIntent(intent);
  };

  const disabled = isPending || isBusy;

  return (
    <>
      <input ref={intentRef} type="hidden" name="intent" defaultValue="draft" />
      <input ref={isoRef} type="hidden" name="published_at" />
      <div className={styles.field}>
        <label htmlFor="published_at_local" className={styles.label}>
          公開日時
        </label>
        <input
          id="published_at_local"
          ref={localRef}
          type="datetime-local"
          defaultValue={toDatetimeLocal(publishedAt)}
          className={styles.input}
        />
        <p className={styles.hint}>
          「公開する」を押したときに使います。空欄なら今の時刻で公開。未来の日時にすると予約公開になります。
        </p>
      </div>
      <div className={styles.actions}>
        {isBusy && <p className={styles.status}>画像を処理しています。終わったら保存できます。</p>}
        <button
          type="submit"
          className={styles.secondary}
          disabled={disabled}
          data-pending={isPending && pendingIntent === 'draft' ? 'true' : undefined}
          onClick={(e) => {
            if (isPublished && !window.confirm('公開をやめて下書きに戻しますか？')) {
              e.preventDefault();
              return;
            }
            prepare('draft');
          }}
        >
          {isPending && pendingIntent === 'draft' ? '保存中...' : isPublished ? '下書きに戻す' : '下書きとして保存'}
        </button>
        <button
          type="submit"
          className={styles.primary}
          disabled={disabled}
          data-pending={isPending && pendingIntent === 'publish' ? 'true' : undefined}
          onClick={() => prepare('publish')}
        >
          {isPending && pendingIntent === 'publish' ? '保存中...' : isPublished ? '公開情報を更新' : '公開する'}
        </button>
      </div>
    </>
  );
}
