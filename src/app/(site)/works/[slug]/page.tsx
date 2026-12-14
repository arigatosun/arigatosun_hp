import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { notFound } from 'next/navigation';
import { getAllWorks, getRelatedWorks, getWorkBySlug, getWorkDetailBySlug } from '@/lib/works/queries';
import WorkDetailHero from '@/components/ui/WorkDetailHero';
import WorkLeadBlock from '@/components/ui/WorkLeadBlock';
import WorkPageTitle from '@/components/ui/WorkPageTitle';
import WorkTextSection from '@/components/ui/WorkTextSection';
import WorkNamingCard from '@/components/ui/WorkNamingCard';
import WorkParagraph from '@/components/ui/WorkParagraph';
import WorkLinkLine from '@/components/ui/WorkLinkLine';
import WorkRichText from '@/components/ui/WorkRichText';
import WorkShowcaseCard from '@/components/ui/WorkShowcaseCard';
import WorkImageGrid from '@/components/ui/WorkImageGrid';
import WorkMockupCard from '@/components/ui/WorkMockupCard';
import WorkCaption from '@/components/ui/WorkCaption';
import WorkDivider from '@/components/ui/WorkDivider';
import WorkCreditList from '@/components/ui/WorkCreditList';
import WorkInterview from '@/components/ui/WorkInterview';
import WorkAppBadges from '@/components/ui/WorkAppBadges';
import WorkRelatedSection from '@/components/ui/WorkRelatedSection';
import WorkArchive from '@/components/ui/WorkArchive';
import WorkGenericDetail from '@/components/ui/WorkGenericDetail';
import styles from './page.module.scss';

type PageParams = {
  params: Promise<{ slug: string }>;
};

// 実績は Supabase の works テーブルから読む。管理画面での更新を60秒以内に反映する
export const revalidate = 60;

export async function generateStaticParams() {
  const works = await getAllWorks();
  return works.map((work) => ({ slug: work.id }));
}

export async function generateMetadata({
  params,
}: PageParams): Promise<Metadata> {
  const { slug } = await params;
  const work = await getWorkBySlug(slug);
  if (!work) return { title: 'WORKS' };
  const description = work.description ?? `${work.client} — ${work.title
    .replace(/\n/g, '')
    .replace(/\s*\|\s*/g, ' / ')}`
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120);
  return {
    title: `${work.client} | WORKS`,
    description,
    alternates: { canonical: `/works/${slug}` },
    openGraph: { title: `${work.client} | WORKS | 株式会社アリガトサン`, description },
  };
}

// ブロック間の上余白（Figma 実測 px・1920基準）を fluid な margin-top に変換。
// spGap が指定されればその値を clamp min に使い、SP の見た目を Figma 実測に合わせる。
function gapStyle(gap: number, spGap?: number) {
  const min = spGap ?? gap * 0.42;
  return {
    marginTop: `clamp(${min.toFixed(1)}px, ${(gap / 19.2).toFixed(3)}vw, ${gap}px)`,
  };
}

export default async function WorkDetailPage({ params }: PageParams) {
  const { slug } = await params;
  const work = await getWorkBySlug(slug);
  if (!work) notFound();

  const detail = await getWorkDetailBySlug(slug);
  // 関連実績：管理画面で選んだもの → 形が近い実績の順で3件。見出しも実績の形に合わせる
  const { works: relatedWorks, subtitle: relatedSubtitle } = await getRelatedWorks(slug);

  // パターンB（アーカイブ）はスライダーカードのループ構成
  if (detail && detail.pattern === 'archive') {
    return (
      <div className={styles.page}>
        <WorkArchive
          lead={detail.lead}
          entries={detail.entries}
          relatedWorks={relatedWorks}
          relatedSubtitle={relatedSubtitle}
        />
      </div>
    );
  }

  // 管理画面で作った実績は汎用レイアウト
  if (detail && detail.pattern === 'generic') {
    return (
      <div className={styles.page} data-section="work-detail">
        <WorkGenericDetail content={detail} relatedWorks={relatedWorks} relatedSubtitle={relatedSubtitle} />
      </div>
    );
  }

  // パターンA（詳細）はブロック積み上げ構成
  return (
    <div className={styles.page} data-section="work-detail">
      {detail && <WorkDetailHero hero={detail.hero} />}

      {detail?.blocks.map((block, index) => {
        let node: ReactNode = null;
        if (block.type === 'lead') {
          node = (
            <WorkLeadBlock
              heading={block.heading}
              subheading={block.subheading}
              body={block.body}
            />
          );
        } else if (block.type === 'pageTitle') {
          node = (
            <WorkPageTitle label={block.label} subtitle={block.subtitle} />
          );
        } else if (block.type === 'textSection') {
          node = (
            <WorkTextSection
              level={block.level}
              heading={block.heading}
              body={block.body}
              width={block.width}
            />
          );
        } else if (block.type === 'namingCard') {
          node = <WorkNamingCard rows={block.rows} spImage={block.spImage} />;
        } else if (block.type === 'paragraph') {
          node = <WorkParagraph body={block.body} width={block.width} />;
        } else if (block.type === 'linkLine') {
          node = (
            <WorkLinkLine
              label={block.label}
              href={block.href}
              text={block.text}
              width={block.width}
            />
          );
        } else if (block.type === 'richText') {
          node = <WorkRichText segments={block.segments} width={block.width} />;
        } else if (block.type === 'showcaseCard') {
          node = (
            <WorkShowcaseCard
              background={block.background}
              card={block.card}
              spCard={block.spCard}
              graphic={block.graphic}
            />
          );
        } else if (block.type === 'imageGrid') {
          node = (
            <WorkImageGrid
              images={block.images}
              imageRatio={block.imageRatio}
              caption={block.caption}
              cardHeight={block.cardHeight}
              blur={block.blur}
              bare={block.bare}
              spImages={block.spImages}
              spImageRatio={block.spImageRatio}
              spCardHeight={block.spCardHeight}
              spGridCols={block.spGridCols}
              spBlur={block.spBlur}
            />
          );
        } else if (block.type === 'mockupCard') {
          node = (
            <WorkMockupCard
              src={block.src}
              w={block.w}
              h={block.h}
              width={block.width}
              sp={block.sp}
              spSrc={block.spSrc}
              spW={block.spW}
              spH={block.spH}
              spFullBleed={block.spFullBleed}
              spCaption={block.spCaption}
              spSlider={block.spSlider}
              spSliderAspect={block.spSliderAspect}
            />
          );
        } else if (block.type === 'caption') {
          node = <WorkCaption text={block.text} spHidden={block.spHidden} />;
        } else if (block.type === 'divider') {
          node = <WorkDivider />;
        } else if (block.type === 'creditList') {
          node = <WorkCreditList groups={block.groups} />;
        } else if (block.type === 'interview') {
          node = (
            <WorkInterview
              title={block.title}
              photo={block.photo}
              heading={block.heading}
              qa={block.qa}
            />
          );
        } else if (block.type === 'appBadges') {
          node = <WorkAppBadges badges={block.badges} />;
        } else if (block.type === 'relatedWorks') {
          node = <WorkRelatedSection works={relatedWorks} subtitle={relatedSubtitle} />;
        }

        return (
          <div key={index} style={gapStyle(block.gap, block.spGap)}>
            {node}
          </div>
        );
      })}
    </div>
  );
}
