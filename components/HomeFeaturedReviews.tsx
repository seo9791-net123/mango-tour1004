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
  if (!Array.isArray(posts) || posts.length === 0) return [];
  const safePosts = posts.filter(
    (p): p is CommunityPost => Boolean(p && typeof p === 'object') && !(p as any).isDeleted
  );
  if (safePosts.length === 0) return [];
  const publicPosts = safePosts.filter((p) => !p?.isPrivate);
  const source = publicPosts.length > 0 ? publicPosts : safePosts;

  return [...source]
    .sort((a, b) => {
      const aComments = Array.isArray(a?.comments) ? a.comments.length : 0;
      const bComments = Array.isArray(b?.comments) ? b.comments.length : 0;
      const scoreA = (Number(a?.likes) || 0) * 10 + (Number(a?.views) || 0) + aComments * 3;
      const scoreB = (Number(b?.likes) || 0) * 10 + (Number(b?.views) || 0) + bComments * 3;
      if (scoreB !== scoreA) return scoreB - scoreA;
      return String(b?.date || '').localeCompare(String(a?.date || ''));
    })
    .slice(0, 4);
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

        {/* Mobile: Horizontal Swipe (scrollbar hidden) | PC (md+): 4 Cards in 1 Row (aligned with HomeFeaturedProducts) */}
        <div className="flex md:grid md:grid-cols-4 gap-3 md:gap-4 overflow-x-auto md:overflow-visible scrollbar-hide snap-x snap-mandatory -mx-4 px-4 md:mx-0 md:px-0 pb-1 md:pb-0">
          {topPosts.map((post, idx) => {
            const postId = String(post?.id ?? `review-${idx}`);
            const commentCount = Array.isArray(post?.comments) ? post.comments.length : 0;
            const metaText = [post?.region, post?.theme]
              .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
              .join(' · ');
            const hasValidImage = typeof post?.image === 'string' && Boolean(post.image.trim()) && !brokenImages?.[postId];
            const authorName =
              typeof post?.author === 'string' && post.author.trim()
                ? post.author.trim()
                : '여행자';
            const titleText = typeof post?.title === 'string' ? post.title : String(post?.title ?? '');
            const dateText = typeof post?.date === 'string' ? post.date : String(post?.date ?? '');
            const contentText = typeof post?.content === 'string' ? post.content : '';

            return (
              <button
                key={postId}
                type="button"
                onClick={() => onSelectPost?.(post)}
                className="shrink-0 w-[72vw] max-w-[272px] sm:w-[44vw] sm:max-w-[290px] md:w-auto md:max-w-none snap-start text-left bg-[#FAFAFA] md:bg-white rounded-2xl border border-black/[0.08] overflow-hidden flex flex-col hover:border-[#0A7E54]/40 hover:shadow-md md:hover:-translate-y-0.5 active:scale-[0.98] transition-all duration-200 cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A7E54]"
              >
                {/* 4:3 Thumbnail Image */}
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#EEF3F0] shrink-0">
                  {hasValidImage ? (
                    <img
                      src={getFreshImageUrl(post.image!)}
                      alt={titleText}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setBrokenImages((prev) => ({ ...prev, [postId]: true }))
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

                  <h3 className="text-[14px] sm:text-[15px] font-bold tracking-tight text-gray-900 leading-snug line-clamp-2 min-h-[2.6em] group-hover:text-[#0A7E54] transition-colors">
                    {titleText}
                  </h3>

                  <p className="text-xs text-[#5A5A60] line-clamp-2 leading-relaxed min-h-[2.9em] mt-1.5 mb-3 font-normal">
                    {contentText}
                  </p>

                  {/* Footer Meta */}
                  <div className="mt-auto pt-2.5 border-t border-black/[0.06] flex items-center justify-between gap-2 text-[11px] text-[#5A5A60] w-full">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="w-4.5 h-4.5 rounded-full bg-[#ECFDF5] text-[#0A7E54] font-bold text-[10px] flex items-center justify-center shrink-0">
                        {authorName.slice(0, 1)}
                      </span>
                      <span className="font-semibold text-gray-800 truncate">
                        {authorName}
                      </span>
                      <span aria-hidden="true" className="text-gray-300 shrink-0">
                        ·
                      </span>
                      <span className="text-[#727278] tabular-nums shrink-0 whitespace-nowrap">
                        {dateText}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 tabular-nums whitespace-nowrap">
                      <span className="inline-flex items-center gap-0.5 text-[#727278] font-medium" title="조회수">
                        <Eye className="w-3 h-3" />
                        <span>{post?.views ?? 0}</span>
                      </span>
                      <span className="text-[#0A7E54] font-bold" title="댓글수">
                        [{commentCount}]
                      </span>
                      <span className="text-rose-500 font-semibold" title="좋아요">
                        ♥{post?.likes ?? 0}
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
