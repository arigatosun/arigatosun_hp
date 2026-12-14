import styles from './page.module.scss';
import Button from '@/components/ui/Button';
import SectionTitle from '@/components/ui/SectionTitle';
import RevealText, { RevealBlock, RevealLine } from '@/components/ui/RevealText';
import ParallaxMotifs from '@/components/ui/ParallaxMotifs';
import ServiceSection from '@/components/ui/ServiceSection';
import WorksSection from '@/components/ui/WorksSection';
import NewsSection from '@/components/ui/NewsSection';
import InterviewSection from '@/components/ui/InterviewSection';
import LogoSlider from '@/components/ui/LogoSlider';
import MessageSection from '@/components/ui/MessageSection';
import GlobalCanvasLoader from '@/components/three/GlobalCanvasLoader';
import HeroResponsiveCharacter from '@/components/three/HeroResponsiveCharacter';
import type { Metadata } from 'next';
import { getAllWorks } from '@/lib/works/queries';

// 実績は Supabase の works テーブルから読む。管理画面での更新を60秒以内に反映する
export const revalidate = 60;

export const metadata: Metadata = {
  alternates: { canonical: '/' },
};

export default async function Home() {
  const works = await getAllWorks();

  return (
    <div className={styles.page}>
      {/* LCP対策: ヒーローのロゴ画像を head で先読み（SP/PC を media で出し分け）。
          <img> 側の fetchPriority="high" と合わせ、最初の描画要素を最速で取得させる。
          React が <link> を head へ巻き上げる。 */}
      <link
        rel="preload"
        as="image"
        href="/images/sections/hero/title-logo-sp.png"
        media="(max-width: 1023px)"
        fetchPriority="high"
      />
      <link
        rel="preload"
        as="image"
        href="/images/sections/hero/title-logo.png"
        media="(min-width: 1024px)"
        fetchPriority="high"
      />
      {/* サービスセクション歩行キャラ用3Dキャンバス */}
      <GlobalCanvasLoader />
      {/* 赤モチーフ（ページレベルで配置、セクション間をまたいで表示） */}
      <ParallaxMotifs />

      {/* ── ヒーローセクション ── */}
      <section className={styles.hero} data-section="hero">
        <div className={styles.heroContent}>
          <h1 className={styles.heroLogo}>
            {/* PC/SP で別書き出し画像を出し分け。<picture> で SP は title-logo-sp.png（612x142）、
                PC は title-logo.png（1144x264）。next/image を picture で囲むと <source> が
                解釈されないため、ここは素の <img> を使う（PNG なので priority 相当の preload は
                ヘッダーで別途指定可能）。 */}
            <picture>
              <source media="(max-width: 1023px)" srcSet="/images/sections/hero/title-logo-sp.png" />
              <img
                src="/images/sections/hero/title-logo.png"
                alt="株式会社アリガトサン"
                width={1144}
                height={264}
                className={styles.heroLogoImage}
                fetchPriority="high"
                decoding="async"
              />
            </picture>
          </h1>

          <div className={styles.heroLabelsArea}>
            <div className={styles.heroCharacter}>
              {/* TOP Hero 用キャラ。位置調整：
                  デフォルト -19.37 → -22.52（左に 3.15 world ≒ 40px シフト）。
                  heroCharacter の transform: translate(20px, 0) で枠も右にシフト。
                  charRotationY で body 向きを微調整して完全正面に。
                  位置確認したい時は `debug` prop を付ければ視覚化される。
                  cameraPosition Z=28 はデフォルト 14 の 2x。SCSS 側で Canvas を
                  2x に拡張しているので、カメラを引いて見た目のキャラサイズを維持しつつ
                  手振り等の動きが見切れないよう描画余白を確保している。
                  cameraPosition Y=-5 は、キャラ本体 (armature root が world Y≒-1.79) より
                  さらに下に降ろし、見下ろし気味だった視点を正面〜やや下からの見え方に補正。
                  キャラ自体の回転は変えていない。 */}
              <div className={styles.heroCharacterCanvas}>
                {/* SP は 390:70% → 1023:100% に可変（3D charScale で縮小し位置を保つ）。PC は等倍。 */}
                <HeroResponsiveCharacter
                  glbPath="/models/arigatokunn_wave_meshopt.glb?v=opt1"
                  meshopt
                  charPosition={[-20.93, -0.75, 0]}
                  charRotationY={0}
                  cameraPosition={[2, -5, 28]}
                  orthographic
                  cameraZoom={15}
                />
              </div>
            </div>
            <ul className={styles.heroLabels}>
              <li>AI / DEVELOPMENT</li>
              <li>DESIGN / BRANDING</li>
              <li>IP / CREATIVE</li>
            </ul>
          </div>
        </div>

        <div className={styles.heroInfo}>
          <p className={styles.heroInfoTitle}>RISE WITH THANKS.</p>
          <p className={styles.heroInfoBody}>Arigatosun Inc.</p>
          <p className={styles.heroInfoBody}>Address : Room 802, ZERO Bldg. 4-6-26</p>
          <p className={styles.heroInfoBody}>Nishinaniwa-cho, Amagasaki-shi Hyogo Japan</p>
          <p className={styles.heroInfoCopyright}>&copy; 2026 ARIGATOSUN. ALL RIGHTS RESERVED.</p>
        </div>

      </section>

      {/* ── アバウトセクション ── */}
      <section className={styles.about}>
        <SectionTitle
          src="/images/sections/about/title-text.png"
          alt="アバウト"
          width={216}
          height={48}
          label="ABOUT"
        />

        <div className={styles.aboutContent}>
          <h3 className={styles.aboutHeading}>
            「AIにフルベット」と<br className={styles.aboutHeadingBr} />決めて、2年。
          </h3>

          <RevealText className={styles.aboutMessage}>
            <RevealBlock className={styles.aboutBlock}>
              {/* Figma の段落構造（空行区切り）に合わせて RevealBlock 単位で分け、長い1文は自然改行させる */}
              <RevealLine>誰よりもAIと向き合ってきた私たちは、こう考えています。</RevealLine>
              <RevealLine>ホワイトカラーの仕事の多くは、数年で塗り替わる。</RevealLine>
              <RevealLine>それでも最後まで価値が残るのは、ヒトにしか出せない判断・感性・関係性だと。</RevealLine>
            </RevealBlock>

            <RevealBlock className={styles.aboutBlock}>
              <RevealLine>私たちのミッションは、不可能に見える未来を、実装すること。</RevealLine>
              <RevealLine>机上の正解を出すことは、もう難しくありません。</RevealLine>
              <RevealLine>難しいのは、その正解を現場で動かし、成果に変えることです。</RevealLine>
            </RevealBlock>

            <RevealBlock className={styles.aboutBlock}>
              <RevealLine>だから、PoCでも、分厚い仕様書でもなく、&quot;動く実装&quot;を届ける。</RevealLine>
              <RevealLine>AIでできることはAIに任せ、ヒトが本当に向き合うべき仕事に、時間を取り戻す。</RevealLine>
            </RevealBlock>

            <div className={styles.aboutLastRow} data-motifs-trigger>
              <RevealBlock className={styles.aboutBlock}>
                <RevealLine>AI開発・実装と、人に届くデザインで。</RevealLine>
                <RevealLine>私たちは、AIを「試す」会社ではなく、AIを「使える状態にする」会社です。</RevealLine>
              </RevealBlock>

              <Button href="/about" size="sm">VIEW ABOUT &gt;</Button>
            </div>
          </RevealText>
        </div>
      </section>

      {/* ── サービスセクション ── */}
      <ServiceSection />

      {/* ── ワークスセクション ── */}
      <WorksSection works={works} />

      {/* ── インタビューセクション ── */}
      <InterviewSection />

      {/* ── ニュースセクション ── */}
      <NewsSection />

      {/* ── 企業ロゴスライダー ── */}
      <LogoSlider />

      {/* ── メッセージセクション ── */}
      <MessageSection />
    </div>
  );
}
