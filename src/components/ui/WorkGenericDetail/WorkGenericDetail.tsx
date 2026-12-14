import type { ReactNode } from 'react';
import { INTERVIEWS } from '@/data/interviews';
import { renderNewsContentToHtml } from '@/lib/news/render';
import type { Json } from '@/types/supabase';
import type { WorkGenericContent, WorkItem } from '@/types/work';
import WorkDetailHero from '@/components/ui/WorkDetailHero';
import WorkLeadBlock from '@/components/ui/WorkLeadBlock';
import WorkTextSection from '@/components/ui/WorkTextSection';
import WorkRichText from '@/components/ui/WorkRichText';
import WorkLinkLine from '@/components/ui/WorkLinkLine';
import WorkDivider from '@/components/ui/WorkDivider';
import WorkCreditList from '@/components/ui/WorkCreditList';
import WorkRelatedSection from '@/components/ui/WorkRelatedSection';
import NewsImageLightbox from '@/components/ui/NewsImageLightbox';
import styles from './WorkGenericDetail.module.scss';

interface WorkGenericDetailProps {
  content: WorkGenericContent;
  relatedWorks: WorkItem[];
  relatedSubtitle: string;
}

// ブロック間の上余白（px・1920基準）。専用レイアウトの実績（ケアGO / CHORITZ）と同じ値を使う。
function gapStyle(gap: number, spGap?: number) {
  const min = spGap ?? gap * 0.42;
  return { marginTop: `clamp(${min.toFixed(1)}px, ${(gap / 19.2).toFixed(3)}vw, ${gap}px)` };
}

/**
 * 管理画面で作った実績の詳細ページ（汎用レイアウト）。
 * メイン画像 → キャッチコピー＋何をしたか → 本文 → インタビュー → 関連URL → CREDIT → 関連実績。
 * 本文の画像は切り取らず全体を表示し、クリックで拡大する（2枚横並びはスマホで縦積み）。
 */
export default function WorkGenericDetail({ content, relatedWorks, relatedSubtitle }: WorkGenericDetailProps) {
  const bodyHtml = content.body ? renderNewsContentToHtml(content.body as Json) : '';
  const interview = content.interviewSlug
    ? INTERVIEWS.find((item) => item.slug === content.interviewSlug)
    : undefined;

  const blocks: { key: string; gap: number; spGap?: number; node: ReactNode }[] = [];
  if (content.catchcopy || content.summary) {
    blocks.push({
      key: 'lead',
      gap: content.hero ? 240 : 80,
      spGap: content.hero ? 80 : 40,
      node: <WorkLeadBlock heading={content.catchcopy} subheading={content.summary} body={[]} />,
    });
  }
  if (bodyHtml) {
    blocks.push({
      key: 'body',
      gap: 240,
      spGap: 60,
      node: (
        <div className={styles.body} data-work-body dangerouslySetInnerHTML={{ __html: bodyHtml }} />
      ),
    });
  }
  if (interview) {
    blocks.push({
      key: 'interview',
      gap: 240,
      spGap: 60,
      node: <WorkTextSection level="main" heading="■クライアントインタビュー" />,
    });
    blocks.push({
      key: 'interview-link',
      gap: 40,
      spGap: 20,
      node: (
        <WorkRichText
          segments={[
            { text: `${interview.client.replace(/\s*様$/, '様')}のインタビュー記事「` },
            { href: `/interview/${interview.slug}`, text: interview.heading.join('') },
            { text: '」はこちらからご覧いただけます。' },
          ]}
        />
      ),
    });
  }
  content.links.forEach((link, index) => {
    blocks.push({
      key: `link-${index}`,
      gap: index === 0 ? 80 : 8,
      spGap: index === 0 ? 40 : 6,
      node: <WorkLinkLine label={link.label ? `${link.label}→ ` : 'URL→ '} href={link.url} text={link.url} />,
    });
  });
  if (content.creditGroups.length > 0) {
    blocks.push({ key: 'divider-top', gap: 180, spGap: 80, node: <WorkDivider /> });
    blocks.push({
      key: 'credit',
      gap: 180,
      spGap: 51,
      node: <WorkCreditList groups={content.creditGroups} />,
    });
  }
  blocks.push({ key: 'divider-bottom', gap: 180, node: <WorkDivider /> });
  blocks.push({
    key: 'related',
    gap: 240,
    node: <WorkRelatedSection works={relatedWorks} subtitle={relatedSubtitle} />,
  });

  return (
    <>
      {content.hero && <WorkDetailHero hero={content.hero} />}
      {blocks.map((block) => (
        <div key={block.key} style={gapStyle(block.gap, block.spGap)}>
          {block.node}
        </div>
      ))}
      {bodyHtml && <NewsImageLightbox containerSelector="[data-work-body]" />}
    </>
  );
}
