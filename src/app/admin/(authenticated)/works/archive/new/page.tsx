import type { Metadata } from 'next';
import Link from 'next/link';
import ArchiveEntryForm from '../../_components/ArchiveEntryForm';
import { EMPTY_ARCHIVE_VALUES, loadCreditOptions } from '../../_lib/load';
import styles from '../../works-admin.module.scss';

export const metadata: Metadata = {
  title: 'ロゴアーカイブに追加',
};

export default async function NewArchiveEntryPage() {
  const options = await loadCreditOptions();
  return (
    <div className={styles.root}>
      <nav className={styles.breadcrumb} aria-label="パンくず">
        <Link href="/admin/works">実績一覧</Link>
        <span aria-hidden="true">/</span>
        <Link href="/admin/works/archive">ロゴアーカイブ</Link>
        <span aria-hidden="true">/</span>
        <span>追加</span>
      </nav>
      <h1 className={styles.title}>ロゴアーカイブに追加</h1>
      <ArchiveEntryForm values={EMPTY_ARCHIVE_VALUES} options={options} />
    </div>
  );
}
