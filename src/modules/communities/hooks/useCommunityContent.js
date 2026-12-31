/** Mural e conversas da comunidade. */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import * as content from '@/modules/communities/services/communityContentService';

const POSTS = 'community-posts';
const LIKED = 'my-liked-community-posts';
const COMMENTS = 'community-post-comments';
const THREADS = 'community-threads';
const REPLIES = 'community-replies';
const VOTES = 'community-poll-votes';

/** `mutationFn(vars, user, userProfile)`; depois, relê as listas de `keys`. */
function useContentAction(mutationFn, keys) {
  const qc = useQueryClient();
  const { user, userProfile } = useAuth();
  return useMutation({
    mutationFn: (vars) => mutationFn(vars, user, userProfile),
    onSuccess: () => Promise.all(keys.map((key) => qc.invalidateQueries({ queryKey: [key] }))),
  });
}

/* ── Mural ── */

export const useCommunityPosts = (communityId) => useQuery({
  queryKey: [POSTS, communityId], queryFn: () => content.listCommunityPosts(communityId), enabled: Boolean(communityId),
});

/** As mais novas de todas as comunidades. */
export const useLatestCommunityPosts = () => useQuery({ queryKey: [POSTS, 'latest'], queryFn: () => content.listLatestCommunityPosts() });

export function useMyLikedCommunityPosts() {
  const { user } = useAuth();
  return useQuery({ queryKey: [LIKED, user?.uid], queryFn: () => content.listMyLikedPostIds(user.uid), enabled: Boolean(user?.uid) });
}

export const usePostComments = (postId) => useQuery({ queryKey: [COMMENTS, postId], queryFn: () => content.listPostComments(postId) });

export const useSavePost = (communityId) => useContentAction((data, user, profile) => content.savePost(communityId, data, user, profile), [POSTS]);
export const useDeletePost = () => useContentAction(content.deletePost, [POSTS]);
export const useTogglePostLike = () => useContentAction((postId, user) => content.togglePostLike(postId, user.uid), [POSTS, LIKED]);
export const useAddPostComment = (postId) => useContentAction(
  (text, user, profile) => content.addPostComment(postId, text, user, profile), [COMMENTS, POSTS],
);
export const useDeletePostComment = (postId) => useContentAction((id) => content.deletePostComment(postId, id), [COMMENTS, POSTS]);

/* ── Conversas ── */

export const useThreads = (communityId) => useQuery({ queryKey: [THREADS, communityId], queryFn: () => content.listThreads(communityId) });
export const useThread = (threadId) => useQuery({ queryKey: [THREADS, 'one', threadId], queryFn: () => content.getThread(threadId) });
export const useReplies = (threadId) => useQuery({ queryKey: [REPLIES, threadId], queryFn: () => content.listReplies(threadId) });

export const useCreateThread = (communityId) => useContentAction(
  (data, user, profile) => content.createThread(communityId, data, user, profile), [THREADS],
);
export const useDeleteThread = () => useContentAction((id) => content.deleteThread(id), [THREADS]);
export const useAddReply = (threadId) => useContentAction((data, user, profile) => content.addReply(threadId, data, user, profile), [REPLIES, THREADS]);
export const useDeleteReply = (threadId) => useContentAction((id) => content.deleteReply(threadId, id), [REPLIES, THREADS]);

export const usePollVotes = (threadId) => useQuery({ queryKey: [VOTES, threadId], queryFn: () => content.listPollVotes(threadId) });
export const useVotePoll = (threadId) => useContentAction((option, user) => content.votePoll(threadId, option, user.uid), [VOTES]);
