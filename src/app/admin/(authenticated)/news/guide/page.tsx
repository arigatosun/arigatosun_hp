import type { Metadata } from 'next';
import Link from 'next/link';
import { NEWS_AI_GUIDE_LEAD, NEWS_AI_GUIDE_ROLES, NEWS_AI_GUIDE_TIPS } from '@/data/news-ai-guide';
import styles from './page.module.scss';

export const metadata: Metadata = {
  title: 'AIで作成の使い方',
};

/** ニュース「AIで作成」のマニュアル（担当者・確認する人それぞれの手順） */
export default function NewsAiGuidePage() {
  return (
    <div className={styles.root}>
      <nav className={styles.breadcrumb} aria-label="パンくず">
        <Link href="/admin/news" className={styles.breadcrumbLink}>
          ニュース一覧
        </Link>
        <span className={styles.breadcrumbSep} aria-hidden="true">/</span>
        <span>AIで作成の使い方</span>
      </nav>
      <h1 className={styles.title}>ニュース「AIで作成」の使い方</h1>
      <p className={styles.lead}>{NEWS_AI_GUIDE_LEAD}</p>

      <nav className={styles.toc} aria-label="目次">
        {NEWS_AI_GUIDE_ROLES.map((role) => (
          <a key={role.id} href={`#${role.id}`} className={styles.tocLink}>
            {role.title}
          </a>
        ))}
        <a href="#tips" className={styles.tocLink}>
          知っておくこと
        </a>
      </nav>

      <div className={styles.roles}>
        {NEWS_AI_GUIDE_ROLES.map((role) => (
          <section key={role.id} id={role.id} className={styles.role} aria-labelledby={`${role.id}-title`}>
            <h2 id={`${role.id}-title`} className={styles.roleTitle}>
              {role.title}
            </h2>
            <p className={styles.roleLead}>{role.lead}</p>
            <ol className={styles.steps}>
              {role.steps.map((step, i) => (
                <li key={i} className={styles.step}>
                  <span className={styles.stepNo} aria-hidden="true">
                    {i + 1}
                  </span>
                  <div>
                    <p className={styles.stepText}>{step.text}</p>
                    {step.notes && (
                      <ul className={styles.notes}>
                        {step.notes.map((note) => (
                          <li key={note}>{note}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                </li>
              ))}
            </ol>
            {role.caution && <p className={styles.caution}>{role.caution}</p>}
            <Link href={role.link.href} className={styles.roleLink}>
              {role.link.label} →
            </Link>
          </section>
        ))}
      </div>

      <section id="tips" className={styles.tips} aria-labelledby="tips-title">
        <h2 id="tips-title" className={styles.roleTitle}>
          知っておくこと
        </h2>
        <dl className={styles.tipList}>
          {NEWS_AI_GUIDE_TIPS.map((tip) => (
            <div key={tip.title} className={styles.tip}>
              <dt className={styles.tipTitle}>{tip.title}</dt>
              <dd className={styles.tipBody}>{tip.body}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
