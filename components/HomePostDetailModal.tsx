import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { CommunityPost, Comment, User } from '../types';
import {
  getBrokenImageRescueUrl,
  getPostImageCandidates,
  getPostThumbnailFallbackChain,
  preserveOriginalImageUrl,
  stripHtmlImgTags,
} from '../utils/postImageUtils';
import { useBodyScrollLock } from '../utils/useBodyScrollLock';
import BackButton from './BackButton';
import PhotoSectionBlockView from './PhotoSectionBlockView';
import { appConfirm } from '../services/dialogService';

interface Props {
  post: CommunityPost;
  user: User | null;
  isLiked: boolean;
  onToggleLike: (post: CommunityPost) => void;
  onAddComment: (post: CommunityPost, comment: Comment) => void;
  onInquireSimilarTrip: (post: CommunityPost) => void;
  onReqLogin: () => void;
  onClose: () => void;
}

const HomePostDetailModal: React.FC<Props> = ({
  post,
  user,
  isLiked,
  onToggleLike,
  onAddComment,
  onInquireSimilarTrip,
  onReqLogin,
  onClose,
}) => {
  const [commentInput, setCommentInput] = useState('');
  const [brokenBlockImages, setBrokenBlockImages] = useState<Record<string, boolean>>({});
  const [rescuedUrls, setRescuedUrls] = useState<Record<string, string>>({});
  const [coverCandidateIdx, setCoverCandidateIdx] = useState(0);

  useBodyScrollLock(Boolean(post));

  useEffect(() => {
    setBrokenBlockImages({});
    setRescuedUrls({});
    setCoverCandidateIdx(0);
    setCommentInput('');
  }, [post?.id]);

  useEffect(() => {
    const handleSubViewBack = (e: Event) => {
      onClose();
      (e as CustomEvent)?.detail?.handled?.();
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('mango_subview_back', handleSubViewBack, true);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('mango_subview_back', handleSubViewBack, true);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose]);

  if (!post || typeof post !== 'object') return null;

  const handleCommentSubmit = async () => {
    if (!user) {
      if (await appConfirm('로그인이 필요한 서비스입니다. 로그인 하시겠습니까?')) {
        onReqLogin();
      }
      return;
    }
    const clean = commentInput.trim();
    if (!clean) return;
    const newComment: Comment = {
      id: Date.now().toString(),
      author: user.nickname || user.username,
      content: clean,
      date: new Date().toISOString().split('T')[0],
      isAdmin: user.role === 'admin',
    };
    onAddComment(post, newComment);
    setCommentInput('');
  };

  const handleImageLoadError = (key: string, currentUrl: string) => {
    if (!rescuedUrls?.[key]) {
      const rescue = getBrokenImageRescueUrl(currentUrl);
      if (rescue && rescue !== currentUrl) {
        setRescuedUrls((prev) => ({ ...prev, [key]: rescue }));
        return;
      }
    }
    setBrokenBlockImages((prev) => ({ ...prev, [key]: true }));
  };

  const postTitle = typeof post?.title === 'string' ? post.title : String(post?.title ?? '');
  const authorName =
    typeof post?.author === 'string' && post.author.trim() ? post.author.trim() : '여행자';
  const dateText = typeof post?.date === 'string' ? post.date : String(post?.date ?? '');
  const metaText = [post?.region, post?.theme]
    .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
    .join(' · ');
  const safeComments = Array.isArray(post?.comments)
    ? post.comments.filter((c): c is Comment => Boolean(c && typeof c === 'object'))
    : [];
  const safeContentBlocks = Array.isArray(post?.contentBlocks)
    ? post.contentBlocks.filter((b) => Boolean(b && typeof b === 'object'))
    : [];
  const hasContentBlocks = safeContentBlocks.length > 0;
  const contentBlocksHaveImages =
    hasContentBlocks &&
    safeContentBlocks.some(
      (b) =>
        (b.type === 'image' && Boolean(preserveOriginalImageUrl(b.url))) ||
        (b.type === 'photoSection' &&
          Array.isArray(b.slots) &&
          b.slots.some((s) => Boolean(preserveOriginalImageUrl(s?.url))))
    );

  const coverFallbackChain = getPostThumbnailFallbackChain(post) || [];
  const topCoverUrl = coverFallbackChain?.[coverCandidateIdx] || '';

  const legacyImages = !hasContentBlocks ? getPostImageCandidates(post) || [] : [];
  const legacyCleanText = stripHtmlImgTags(post?.content);

  const modalContent = (
    <div
      className="fixed inset-0 z-[10000] bg-black/55 min-[769px]:bg-[#F5F7F6] pt-safe min-[769px]:pt-0 flex items-end min-[769px]:block justify-center p-0 backdrop-blur-sm min-[769px]:backdrop-blur-none min-[769px]:overflow-y-auto animate-fade-in overscroll-contain"
      style={{ WebkitOverflowScrolling: 'touch' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="home-review-modal-title"
    >
      {/* Desktop (>= 769px) Sticky Full-Screen Top Navigation Bar */}
      <header
        className="hidden min-[769px]:block sticky top-0 z-30 bg-[#ffffff] border-b border-black/[0.07]"
        style={{ backgroundColor: '#ffffff', paddingTop: 'env(safe-area-inset-top, 0px)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="max-w-7xl mx-auto px-6 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <BackButton
              onClick={onClose}
              variant="light"
              label="뒤로가기"
              className="shrink-0 border border-black/[0.08]"
            />
            <span className="text-sm font-bold text-gray-900 truncate">
              {postTitle}
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="상세 페이지 닫기"
            className="w-9 h-9 rounded-full bg-[#F2F2F7] flex items-center justify-center text-[#5A5A60] hover:text-gray-900 hover:bg-gray-200 active:scale-90 transition font-bold text-sm shrink-0 cursor-pointer"
          >
            ✕
          </button>
        </div>
      </header>

      <div
        className="bg-white w-full max-h-[90vh] overflow-y-auto overscroll-contain rounded-t-3xl shadow-2xl flex flex-col animate-ios-sheet-up min-[769px]:bg-transparent min-[769px]:max-w-7xl min-[769px]:mx-auto min-[769px]:max-h-none min-[769px]:h-auto min-[769px]:rounded-none min-[769px]:shadow-none min-[769px]:overflow-visible min-[769px]:grid min-[769px]:grid-cols-12 min-[769px]:gap-6 min-[769px]:px-6 min-[769px]:py-7 min-[769px]:pb-16 min-[769px]:items-start min-[769px]:animate-none"
        style={{ WebkitOverflowScrolling: 'touch' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Left/Top: Content & Sequential Text/Images */}
        <div className="bg-white px-5 py-5 sm:px-7 sm:py-6 min-[769px]:col-span-8 min-[769px]:rounded-3xl min-[769px]:border min-[769px]:border-black/[0.07] min-[769px]:shadow-xs min-[769px]:p-9">
          <div className="max-w-3xl mx-auto w-full">
            <div className="w-10 h-1 bg-gray-300 rounded-full mx-auto mb-4 min-[769px]:hidden" />

          <div className="flex justify-between items-start gap-3 mb-5 sm:mb-6">
            <div className="min-w-0 flex-1 text-center">
              {metaText && (
                <p className="text-xs font-bold text-[#0A7E54] mb-1.5 text-center">
                  {metaText}
                </p>
              )}
              <h2
                id="home-review-modal-title"
                className="text-lg sm:text-xl min-[769px]:text-2xl font-extrabold text-gray-900 mb-3 leading-snug break-keep text-center"
              >
                {postTitle}
              </h2>
              <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-2.5 text-xs min-[769px]:text-sm text-gray-500">
                <div className="flex items-center gap-1.5">
                  <div className="w-6 h-6 rounded-full bg-[#0A7E54] text-white flex items-center justify-center font-bold text-xs">
                    {authorName.slice(0, 1)}
                  </div>
                  <span className="font-semibold text-gray-800">{authorName}</span>
                </div>
                <span className="text-gray-300">·</span>
                <span className="font-normal text-gray-400 tabular-nums">{dateText}</span>
                <span className="text-gray-300">·</span>
                <span className="font-normal text-gray-400 tabular-nums">조회 {post?.views ?? 0}</span>
                <span className="text-gray-300">·</span>
                <button
                  type="button"
                  onClick={() => onToggleLike(post)}
                  className={`inline-flex items-center gap-1 font-semibold transition cursor-pointer ${
                    isLiked ? 'text-rose-600' : 'text-rose-500 hover:text-rose-600'
                  }`}
                >
                  <span>{isLiked ? '❤️' : '🤍'}</span>
                  <span className="tabular-nums">좋아요 {post?.likes ?? 0}</span>
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="min-[769px]:hidden w-8 h-8 rounded-full bg-[#F2F2F7] text-gray-500 hover:text-gray-800 flex items-center justify-center text-base shrink-0 cursor-pointer"
              aria-label="닫기"
            >
              ✕
            </button>
          </div>

          {/* Naver-Blog-style Sequential Body Blocks or Legacy Fallback */}
          {hasContentBlocks ? (
            <div className="space-y-4">
              {!contentBlocksHaveImages && topCoverUrl && (
                <div className="mb-4 rounded-2xl overflow-hidden shadow-xs border border-gray-200 bg-gray-50">
                  <img
                    src={topCoverUrl}
                    alt={postTitle}
                    referrerPolicy={/^https?:\/\//i.test(topCoverUrl) ? 'no-referrer' : undefined}
                    onError={() => setCoverCandidateIdx((prev) => prev + 1)}
                    className="w-full h-auto max-h-[520px] object-cover"
                  />
                </div>
              )}

              {safeContentBlocks.map((block, bIdx) => {
                const blockKey = String(block?.id ?? `block-${bIdx}`);
                if (block?.type === 'photoSection') {
                  return (
                    <PhotoSectionBlockView
                      key={blockKey}
                      block={block}
                      postTitle={postTitle}
                    />
                  );
                }
                if (block?.type === 'image') {
                  const rawUrl = preserveOriginalImageUrl(block.url);
                  const activeUrl = rescuedUrls?.[blockKey] || rawUrl;
                  if (!activeUrl || brokenBlockImages?.[blockKey]) return null;
                  return (
                    <figure
                      key={blockKey}
                      className="my-4 sm:my-5 rounded-2xl overflow-hidden border border-black/[0.07] bg-gray-50 shadow-xs"
                    >
                      <img
                        src={activeUrl}
                        alt={postTitle}
                        loading="lazy"
                        referrerPolicy={/^https?:\/\//i.test(activeUrl) ? 'no-referrer' : undefined}
                        onError={() => handleImageLoadError(blockKey, activeUrl)}
                        className="w-full h-auto max-h-[620px] object-contain mx-auto block"
                      />
                    </figure>
                  );
                }

                const cleanText = stripHtmlImgTags(block?.text);
                if (!cleanText || !cleanText.trim()) return null;
                return (
                  <div
                    key={blockKey}
                    className="text-center prose max-w-none text-gray-800 whitespace-pre-wrap leading-relaxed sm:leading-7 text-sm sm:text-[15px] min-[769px]:text-base font-normal break-keep"
                  >
                    {cleanText}
                  </div>
                );
              })}
            </div>
          ) : (
            <>
              {legacyImages.length > 0 && (
                <div className="mb-6 space-y-3">
                  {legacyImages.map((rawUrl, idx) => {
                    const key = `legacy-${idx}`;
                    const activeUrl = rescuedUrls?.[key] || rawUrl;
                    if (!activeUrl || brokenBlockImages?.[key]) return null;
                    return (
                      <div
                        key={key}
                        className="rounded-2xl overflow-hidden shadow-xs border border-gray-200 bg-gray-50"
                      >
                        <img
                          src={activeUrl}
                          alt={`${postTitle} 사진 ${idx + 1}`}
                          referrerPolicy={/^https?:\/\//i.test(activeUrl) ? 'no-referrer' : undefined}
                          onError={() => handleImageLoadError(key, activeUrl)}
                          className="w-full h-auto max-h-[520px] object-cover mx-auto block"
                        />
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="text-center prose max-w-none text-gray-800 whitespace-pre-wrap leading-relaxed sm:leading-7 text-sm sm:text-[15px] min-[769px]:text-base font-normal break-keep">
                {legacyCleanText}
              </div>
            </>
          )}

          {typeof post?.adminReply === 'string' && post.adminReply.trim() && (
            <div className="mt-6 bg-emerald-50/70 border border-emerald-200/80 p-4 sm:p-5 rounded-2xl">
              <div className="flex items-center gap-2 mb-1.5">
                <span className="text-[#0A7E54] font-bold text-xs min-[769px]:text-sm">👑 관리자 답변</span>
              </div>
              <p className="text-xs min-[769px]:text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">
                {post.adminReply}
              </p>
            </div>
          )}

          {/* Mint CTA Button right at the bottom of the post content (above comments) */}
          <div className="mt-6 pt-5 border-t border-black/[0.06]">
            <button
              type="button"
              onClick={() => onInquireSimilarTrip(post)}
              className="w-full py-3.5 px-4 rounded-2xl bg-[#D1FAE5] hover:bg-[#A7F3D0] border border-[#10B981]/50 text-[#065F46] font-extrabold text-xs sm:text-sm transition-all duration-200 active:scale-[0.99] flex items-center justify-center gap-2 shadow-xs cursor-pointer"
            >
              <span>✈️</span>
              <span>이 일정과 동일하게 맞춤 견적 문의하기</span>
            </button>
          </div>
          </div>
        </div>

        {/* Right/Bottom: Comments */}
        <div className="w-full bg-gray-50 min-[769px]:bg-white border-t min-[769px]:border border-gray-200 min-[769px]:border-black/[0.07] min-[769px]:rounded-3xl min-[769px]:shadow-xs min-[769px]:overflow-hidden flex flex-col min-[769px]:w-auto min-[769px]:col-span-4 min-[769px]:max-h-[calc(100vh-7.5rem)] min-[769px]:sticky min-[769px]:top-20 shrink-0">
          <div className="p-3.5 min-[769px]:px-5 min-[769px]:py-4 border-b border-gray-200 min-[769px]:border-black/[0.06] bg-white flex justify-between items-center">
            <h3 className="font-bold text-gray-800 text-sm min-[769px]:text-base">
              댓글 ({safeComments.length})
            </h3>
          </div>

          <div className="min-[769px]:flex-1 min-[769px]:overflow-y-auto overscroll-contain p-3.5 space-y-3">
            {safeComments.length === 0 ? (
              <div className="text-center text-gray-400 py-8 text-xs min-[769px]:text-sm">
                첫 번째 댓글을 남겨보세요!
              </div>
            ) : (
              safeComments.map((comment, cIdx) => {
                const cAuthor =
                  typeof comment?.author === 'string' && comment.author.trim()
                    ? comment.author
                    : '회원';
                const cDate = typeof comment?.date === 'string' ? comment.date : '';
                const cContent = typeof comment?.content === 'string' ? comment.content : '';
                return (
                  <div
                    key={String(comment?.id ?? `comment-${cIdx}`)}
                    className={`p-2.5 rounded-lg shadow-sm border ${
                      comment?.isAdmin
                        ? 'bg-[#0A7E54]/5 border-[#0A7E54]/20'
                        : 'bg-white border-gray-100'
                    }`}
                  >
                    <div className="flex justify-between items-center mb-0.5">
                      <span
                        className={`font-bold text-[11px] min-[769px]:text-xs ${
                          comment?.isAdmin ? 'text-[#0A7E54]' : 'text-gray-600'
                        }`}
                      >
                        {comment?.isAdmin && '👑 '}
                        {cAuthor}
                      </span>
                      <span className="text-[10px] min-[769px]:text-xs text-gray-400 tabular-nums">
                        {cDate}
                      </span>
                    </div>
                    <p className="text-[11px] min-[769px]:text-sm text-gray-700 leading-relaxed">
                      {cContent}
                    </p>
                  </div>
                );
              })
            )}
          </div>

          <div
            className="p-3 bg-white border-t border-gray-200"
            style={{ paddingBottom: 'max(env(safe-area-inset-bottom, 0px), 0.75rem)' }}
          >
            <div className="relative">
              <input
                className="w-full bg-gray-100 border-0 rounded-full py-2 min-[769px]:py-2.5 pl-3.5 pr-10 focus:ring-2 focus:ring-[#0A7E54]/40 outline-none text-xs min-[769px]:text-sm"
                placeholder="댓글을 입력하세요..."
                value={commentInput}
                onChange={(e) => setCommentInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void handleCommentSubmit();
                  }
                }}
              />
              <button
                type="button"
                onClick={() => void handleCommentSubmit()}
                aria-label="댓글 등록"
                className="absolute right-1.5 top-1 p-1.5 bg-[#0A7E54] text-white rounded-full hover:bg-[#086945] transition cursor-pointer"
              >
                <svg
                  className="w-3 h-3 transform rotate-90"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"
                  />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(modalContent, document.body);
  }
  return modalContent;
};

export default HomePostDetailModal;
