import type { AiRevisionDiff } from '@/lib/news/ai-review';
import styles from './RevisionDiffs.module.scss';

interface RevisionDiffsProps {
  changes: string[];
  diffs: AiRevisionDiff[];
  skipped?: number;
}

/** AI が直した箇所の一覧と、その前後の見比べ */
export default function RevisionDiffs({ changes, diffs, skipped = 0 }: RevisionDiffsProps) {
  return (
    <div className={styles.root}>
      {changes.length > 0 ? (
        <ul className={styles.changes}>
          {changes.map((c, i) => (
            <li key={i}>{c}</li>
          ))}
        </ul>
      ) : (
        <p className={styles.note}>直す必要のある箇所はありませんでした。</p>
      )}
      {diffs.map((d, i) => (
        <div key={i} className={styles.diff}>
          <p className={styles.label}>{d.label}</p>
          <div className={styles.pair}>
            <div className={styles.side} data-side="before">
              <span className={styles.sideLabel}>前</span>
              <p className={styles.text}>{d.before || '（なし）'}</p>
            </div>
            <div className={styles.side} data-side="after">
              <span className={styles.sideLabel}>後</span>
              <p className={styles.text}>{d.after || '（削除）'}</p>
            </div>
          </div>
        </div>
      ))}
      {skipped > 0 && (
        <p className={styles.note}>
          AIの指定が不正だったため、{skipped} 件の修正は当てていません。本文を確認してください。
        </p>
      )}
    </div>
  );
}
