import type { Metadata } from 'next';
import { NEWS_AI_GUIDE_LEAD, NEWS_AI_GUIDE_ROLES, NEWS_AI_GUIDE_TIPS } from '@/data/news-ai-guide';
import AiGuide from '../_components/AiGuide';

export const metadata: Metadata = {
  title: 'AIで作成の使い方',
};

/** ニュース「AIで作成」のマニュアル（担当者・確認する人それぞれの手順） */
export default function NewsAiGuidePage() {
  return (
    <AiGuide
      back={{ href: '/admin/news', label: 'ニュース一覧' }}
      title="ニュース「AIで作成」の使い方"
      lead={NEWS_AI_GUIDE_LEAD}
      roles={NEWS_AI_GUIDE_ROLES}
      tips={NEWS_AI_GUIDE_TIPS}
    />
  );
}
