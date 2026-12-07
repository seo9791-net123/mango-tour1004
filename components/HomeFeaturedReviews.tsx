import React, { useMemo, useState } from 'react';
import { Eye, Image as ImageIcon } from 'lucide-react';
import { CommunityPost } from '../types';
import { getFreshImageUrl } from '../utils/imageUtils';

interface Props {
  posts: CommunityPost[];
  onSelectPost: (post: CommunityPost) => void;
  onViewAllClick?: () => void;
}

const selectTopReviews = (posts: CommunityPost[]): CommunityPost[] => {
  if (!posts || posts.length === 0) return [];
  const publicPosts = posts.filter((p) => !p.isPrivate);
  const source = publicPosts.length > 0 ? publicPosts : posts;

  return [...source]
    .sort((a, b) => {
      const scoreA = (a.likes ?? 0) * 10 + (a.views ?? 0) + (a.comments?.length ?? 0) * 3;
      const scoreB = (b.likes ?? 0) * 10 + (b.views ?? 0) + (b.comments?.length ?? 0) * 3;
      if (scoreB !== scoreA) return scoreB - scoreA;
      return String(b.date || '').localeCompare(String(a.date || ''));
    })
    .slice(0, 3);
};

const HomeFeaturedReviews: React.FC<Props> = ({
  posts,
  onSelectPost,
  onViewAllClick,
}) => {
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  const topPosts = useMemo(() => selectTopReviews(posts), [posts]);

  if (topPosts.length === 0) return null;

  return (
    <section
      id="home-featured-reviews"
      aria-labelledby="home-featured-reviews-heading"
      className="w-full max-w-7xl mx-auto px-0 md:px-4 shrink-0 scroll-mt-20"
    >
      <div className="bg-white rounded-none md:rounded-[20px] shadow-none md:shadow-sm px-4 md:px-6 py-5 sm:py-6">
        {/* Section Header */}
        <div className="flex items-end justify-between gap-3 mb-4">
          <div className="min-w-0">
            <h2
              id="home-featured-reviews-heading"
              className="text-base sm:text-xl font-extrabold tracking-tight text-gray-900 leading-snug"
            >
              생생한 회원 라운딩 &amp; 여행 후기
            </h2>
            <p className="text-xs sm:text-[13px] text-[#5A5A60] mt-0.5 truncate">
              실제 다녀오신 회원님들의 인기 라운딩·여행 스토리
            </p>
          </div>
          {onViewAllClick && (
            <button
              type="button"
              onClick={onViewAllClick}
              className="text-xs sm:text-sm font-bold text-[#0A7E54] hover:text-[#086945] flex items-center gap-1 whitespace-nowrap shrink-0 py-1 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A7E54]/40 rounded-lg"
            >
              <span>전체 후기</span>
              <span aria-hidden="true">→</span>
            </button>
          )}
        </div>

        {/* Mobile: Horizontal Swipe (scrollbar hidden) | PC (md+): 3 Cards in 1 Row */}
        <div className="flex md:grid md:grid-cols-3 gap-3 md:gap-4 overflow-x-auto md:overflow-visible scrollbar-hide snap-x snap-mandatory -mx-4 px-4 md:mx-0 md:px-0 pb-1 md:pb-0">
          {topPosts.map((post) => {
            const commentCount = post.comments ? post.comments.length : 0;
            const metaText = [post.region, post.theme].filter(Boolean).join(' · ');
            const hasValidImage = Boolean(post.image) && !brokenImages[post.id];

            return (
              <button
                key={post.id}
                type="button"
                onClick={() => onSelectPost(post)}
                className="shrink-0 w-[78vw] max-w-[300px] sm:w-[52vw] sm:max-w-[330px] md:w-auto md:max-w-none snap-start text-left bg-[#FAFAFA] md:bg-white rounded-2xl border border-black/[0.08] overflow-hidden flex flex-col hover:border-[#0A7E54]/40 hover:shadow-md md:hover:-translate-y-0.5 active:scale-[0.98] transition-all duration-200 cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A7E54]"
              >
                {/* 16:10 Thumbnail Image */}
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#EEF3F0] shrink-0">
                  {hasValidImage ? (
                    <img
                      src={getFreshImageUrl(post.image!)}
                      alt={post.title}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setBrokenImages((prev) => ({ ...prev, [post.id]: true }))
                      }
                      className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-[#ECFDF5] via-[#E6F4EE] to-[#F3F8F5] flex flex-col items-center justify-center text-[#0A7E54]/75 gap-1.5 px-4 text-center">
                      <ImageIcon className="w-7 h-7 stroke-[1.5]" />
                      <span className="text-[11px] font-semibold text-[#3A3A3C] line-clamp-1">
                        {metaText || 'MANGO TOUR REVIEW'}
                      </span>
                    </div>
                  )}
                </div>

                {/* Card Body */}
                <div className="p-3.5 sm:p-4 flex flex-col flex-1 w-full">
                  {metaText && (
                    <p className="text-[11px] sm:text-xs font-bold text-[#0A7E54] mb-1 truncate">
                      {metaText}
                    </p>
                  )}

                  <h3 className="text-[14px] sm:text-[15px] font-bold tracking-tight text-gray-900 leading-snug line-clamp-2 group-hover:text-[#0A7E54] transition-colors">
                    {post.title}
                  </h3>

                  {post.content && (
                    <p className="text-xs text-[#5A5A60] line-clamp-2 leading-relaxed mt-1.5 mb-3 font-normal flex-1">
                      {post.content}
                    </p>
                  )}

                  {/* Footer Meta */}
                  <div className="mt-auto pt-2.5 border-t border-black/[0.06] flex items-center justify-between gap-2 text-[11px] text-[#5A5A60] w-full">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="w-4.5 h-4.5 rounded-full bg-[#ECFDF5] text-[#0A7E54] font-bold text-[10px] flex items-center justify-center shrink-0">
                        {post.author.slice(0, 1)}
                      </span>
                      <span className="font-semibold text-gray-800 truncate">
                        {post.author}
                      </span>
                      <span aria-hidden="true" className="text-gray-300 shrink-0">
                        ·
                      </span>
                      <span className="text-[#727278] tabular-nums shrink-0 whitespace-nowrap">
                        {post.date}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 tabular-nums whitespace-nowrap">
                      <span className="inline-flex items-center gap-0.5 text-[#727278] font-medium" title="조회수">
                        <Eye className="w-3 h-3" />
                        <span>{post.views ?? 0}</span>
                      </span>
                      <span className="text-[#0A7E54] font-bold" title="댓글수">
                        [{commentCount}]
                      </span>
                      <span className="text-rose-500 font-semibold" title="좋아요">
                        ♥{post.likes ?? 0}
                      </span>
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default HomeFeaturedReviews;
