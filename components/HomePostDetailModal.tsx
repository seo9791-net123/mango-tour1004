import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { CommunityPost, Comment, User } from '../types';
import { getFreshImageUrl } from '../utils/imageUtils';
import { useBodyScrollLock } from '../utils/useBodyScrollLock';
import BackButton from './BackButton';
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
  const [imageBroken, setImageBroken] = useState(false);

  useBodyScrollLock(Boolean(post));

  useEffect(() => {
    setImageBroken(false);
    setCommentInput('');
  }, [post.id]);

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

  const metaText = [post.region, post.theme].filter(Boolean).join(' · ');

  const modalContent = (
    <div
      className="fixed inset-0 z-[10000] bg-black/55 min-[769px]:bg-[#F5F7F6] pt-safe min-[769px]:pt-0 flex items-end md:items-center min-[769px]:block justify-center p-0 md:p-4 min-[769px]:p-0 backdrop-blur-sm min-[769px]:backdrop-blur-none min-[769px]:overflow-y-auto animate-fade-in overscroll-contain"
      style={{ WebkitOverflowScrolling: 'touch' }}
      onClick={onClose}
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
              {post.title}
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
        className="bg-white w-full max-w-none md:max-w-4xl max-h-[92dvh] md:h-[82vh] rounded-t-3xl md:rounded-[22px] shadow-2xl overflow-hidden flex flex-col md:flex-row animate-ios-sheet-up min-[769px]:bg-transparent min-[769px]:max-w-7xl min-[769px]:mx-auto min-[769px]:max-h-none min-[769px]:h-auto min-[769px]:rounded-none min-[769px]:shadow-none min-[769px]:overflow-visible min-[769px]:grid min-[769px]:grid-cols-12 min-[769px]:gap-6 min-[769px]:px-6 min-[769px]:py-7 min-[769px]:pb-16 min-[769px]:items-start min-[769px]:animate-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Left/Top: Content & Image */}
        <div
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain bg-white px-5 py-5 sm:px-7 sm:py-6 md:px-9 md:py-8 scrollbar-hide min-[769px]:flex-none min-[769px]:overflow-visible min-[769px]:col-span-8 min-[769px]:rounded-3xl min-[769px]:border min-[769px]:border-black/[0.07] min-[769px]:shadow-xs min-[769px]:p-9"
          style={{ WebkitOverflowScrolling: 'touch' }}
        >
          <div className="w-10 h-1 bg-gray-300 rounded-full mx-auto mb-4 md:hidden" />

          <div className="flex justify-between items-start gap-3 mb-5 sm:mb-6">
            <div className="min-w-0 flex-1">
              {metaText && (
                <p className="text-xs font-bold text-[#0A7E54] mb-1.5">
                  {metaText}
                </p>
              )}
              <h2
                id="home-review-modal-title"
                className="text-lg sm:text-xl md:text-2xl font-extrabold text-gray-900 mb-3 leading-snug break-keep"
              >
                {post.title}
              </h2>
              <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 text-xs md:text-sm text-gray-500">
                <div className="flex items-center gap-1.5">
                  <div className="w-6 h-6 rounded-full bg-[#0A7E54] text-white flex items-center justify-center font-bold text-xs">
                    {post.author.slice(0, 1)}
                  </div>
                  <span className="font-semibold text-gray-800">{post.author}</span>
                </div>
                <span className="text-gray-300">·</span>
                <span className="font-normal text-gray-400 tabular-nums">{post.date}</span>
                <span className="text-gray-300">·</span>
                <span className="font-normal text-gray-400 tabular-nums">조회 {post.views}</span>
                <span className="text-gray-300">·</span>
                <button
                  type="button"
                  onClick={() => onToggleLike(post)}
                  className={`inline-flex items-center gap-1 font-semibold transition cursor-pointer ${
                    isLiked ? 'text-rose-600' : 'text-rose-500 hover:text-rose-600'
                  }`}
                >
                  <span>{isLiked ? '❤️' : '🤍'}</span>
                  <span className="tabular-nums">좋아요 {post.likes ?? 0}</span>
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="md:hidden w-8 h-8 rounded-full bg-[#F2F2F7] text-gray-500 hover:text-gray-800 flex items-center justify-center text-base shrink-0 cursor-pointer"
              aria-label="닫기"
            >
              ✕
            </button>
          </div>

          {post.image && !imageBroken && (
            <div className="mb-6 rounded-2xl overflow-hidden shadow-xs border border-gray-200 bg-gray-50">
              <img
                src={getFreshImageUrl(post.image)}
                alt={post.title}
                referrerPolicy="no-referrer"
                onError={() => setImageBroken(true)}
                className="w-full h-auto max-h-[420px] object-cover"
              />
            </div>
          )}

          <div className="prose max-w-none text-gray-800 whitespace-pre-wrap leading-relaxed sm:leading-7 text-sm sm:text-[15px] md:text-base font-normal break-keep">
            {post.content}
          </div>

          {post.adminReply && (
            <div className="mt-6 bg-emerald-50/70 border border-emerald-200/80 p-4 sm:p-5 rounded-2xl">
              <div className="flex items-center gap-2 mb-1.5">
                <span className="text-[#0A7E54] font-bold text-xs md:text-sm">👑 관리자 답변</span>
              </div>
              <p className="text-xs md:text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">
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

        {/* Right/Bottom: Comments */}
        <div className="w-full md:w-80 bg-gray-50 min-[769px]:bg-white border-t md:border-t-0 md:border-l min-[769px]:border border-gray-200 min-[769px]:border-black/[0.07] min-[769px]:rounded-3xl min-[769px]:shadow-xs min-[769px]:overflow-hidden flex flex-col h-[36vh] md:h-full min-[769px]:w-auto min-[769px]:col-span-4 min-[769px]:h-auto min-[769px]:max-h-[calc(100vh-7.5rem)] min-[769px]:sticky min-[769px]:top-20 shrink-0">
          <div className="p-3 min-[769px]:px-5 min-[769px]:py-4 border-b border-gray-200 min-[769px]:border-black/[0.06] bg-white flex justify-between items-center">
            <h3 className="font-bold text-gray-800 text-sm md:text-base">
              댓글 ({post.comments?.length ?? 0})
            </h3>
            <button
              type="button"
              onClick={onClose}
              aria-label="닫기"
              className="hidden md:block min-[769px]:hidden text-gray-400 hover:text-gray-600 text-lg cursor-pointer"
            >
              ✕
            </button>
          </div>

          <div className="flex-1 overflow-y-auto overscroll-contain p-3 space-y-3">
            {!post.comments || post.comments.length === 0 ? (
              <div className="text-center text-gray-400 py-8 text-xs md:text-sm">
                첫 번째 댓글을 남겨보세요!
              </div>
            ) : (
              post.comments.map((comment) => (
                <div
                  key={comment.id}
                  className={`p-2.5 rounded-lg shadow-sm border ${
                    comment.isAdmin
                      ? 'bg-[#0A7E54]/5 border-[#0A7E54]/20'
                      : 'bg-white border-gray-100'
                  }`}
                >
                  <div className="flex justify-between items-center mb-0.5">
                    <span
                      className={`font-bold text-[11px] md:text-xs ${
                        comment.isAdmin ? 'text-[#0A7E54]' : 'text-gray-600'
                      }`}
                    >
                      {comment.isAdmin && '👑 '}
                      {comment.author}
                    </span>
                    <span className="text-[10px] md:text-xs text-gray-400 tabular-nums">
                      {comment.date}
                    </span>
                  </div>
                  <p className="text-[11px] md:text-sm text-gray-700 leading-relaxed">
                    {comment.content}
                  </p>
                </div>
              ))
            )}
          </div>

          <div
            className="p-3 bg-white border-t border-gray-200"
            style={{ paddingBottom: 'max(env(safe-area-inset-bottom, 0px), 0.75rem)' }}
          >
            <div className="relative">
              <input
                className="w-full bg-gray-100 border-0 rounded-full py-2 md:py-2.5 pl-3.5 pr-10 focus:ring-2 focus:ring-[#0A7E54]/40 outline-none text-xs md:text-sm"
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
