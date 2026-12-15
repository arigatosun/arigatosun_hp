import Link from 'next/link';
import type { NewsAiGuideRole } from '@/data/news-ai-guide';
import styles from './AiGuide.module.scss';

type Props = {
  /** パンくずの戻り先（一覧） */
  back: { href: string; label: string };
  title: string;
  lead: string;
  roles: NewsAiGuideRole[];
  tips: { title: string; body: string }[];
};

/** 「AIで作成」のマニュアル（担当者・確認する人それぞれの手順）。ニュースと実績で共通 */
export default function AiGuide({ back, title, lead, roles, tips }: Props) {
  return (
    <div className={styles.root}>
      <nav className={styles.breadcrumb} aria-label="パンくず">
        <Link href={back.href} className={styles.breadcrumbLink}>
          {back.label}
        </Link>
        <span className={styles.breadcrumbSep} aria-hidden="true">
          /
        </span>
        <span>AIで作成の使い方</span>
      </nav>
      <h1 className={styles.title}>{title}</h1>
      <p className={styles.lead}>{lead}</p>

      <nav className={styles.toc} aria-label="目次">
        {roles.map((role) => (
          <a key={role.id} href={`#${role.id}`} className={styles.tocLink}>
            {role.title}
          </a>
        ))}
        <a href="#tips" className={styles.tocLink}>
          知っておくこと
        </a>
      </nav>

      <div className={styles.roles}>
        {roles.map((role) => (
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
          {tips.map((tip) => (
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
