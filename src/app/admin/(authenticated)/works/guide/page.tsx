import type { Metadata } from 'next';
import { WORKS_AI_GUIDE_LEAD, WORKS_AI_GUIDE_ROLES, WORKS_AI_GUIDE_TIPS } from '@/data/works-ai-guide';
import AiGuide from '../../news/_components/AiGuide';

export const metadata: Metadata = {
  title: '実績 AIで作成の使い方',
};

/** 実績「AIで作成」のマニュアル（担当者・確認する人それぞれの手順） */
export default function WorksAiGuidePage() {
  return (
    <AiGuide
      back={{ href: '/admin/works', label: '実績一覧' }}
      title="実績「AIで作成」の使い方"
      lead={WORKS_AI_GUIDE_LEAD}
      roles={WORKS_AI_GUIDE_ROLES}
      tips={WORKS_AI_GUIDE_TIPS}
    />
  );
}
