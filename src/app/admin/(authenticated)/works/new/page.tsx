import type { Metadata } from 'next';
import Link from 'next/link';
import WorkForm from '../_components/WorkForm';
import { EMPTY_WORK_VALUES, loadCreditOptions, loadOtherWorks } from '../_lib/load';
import styles from '../works-admin.module.scss';

export const metadata: Metadata = {
  title: '実績を新規作成',
};

export default async function NewWorkPage() {
  const [options, otherWorks] = await Promise.all([loadCreditOptions(), loadOtherWorks()]);
  return (
    <div className={styles.root}>
      <nav className={styles.breadcrumb} aria-label="パンくず">
        <Link href="/admin/works">実績一覧</Link>
        <span aria-hidden="true">/</span>
        <span>新規作成</span>
      </nav>
      <h1 className={styles.title}>実績を新規作成</h1>
      <WorkForm values={EMPTY_WORK_VALUES} options={options} otherWorks={otherWorks} />
    </div>
  );
}
