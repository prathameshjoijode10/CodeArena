import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import axios from "axios";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import MarkdownEditor from "../components/MarkdownEditor.jsx";
import { motion } from "framer-motion";

const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:7777";

function CommentItem({ comment, onReply }) {
  const author = comment?.author;

  return (
    <div className="border border-base-200 rounded-lg p-4 bg-base-100">
      <div className="flex items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {author && (
            <span className="badge badge-outline">
              {author.firstName} {author.lastName}
            </span>
          )}
          <span className="text-xs text-base-content/60">
            {comment?.createdAt ? new Date(comment.createdAt).toLocaleString() : ""}
          </span>
        </div>
      </div>

      <article className="prose max-w-none mt-3">
        <ReactMarkdown remarkPlugins={[remarkGfm]}>{comment.content}</ReactMarkdown>
      </article>

      {comment?.parentId ? null : (
        <div className="mt-3">
          <button className="btn btn-ghost btn-xs" type="button" onClick={() => onReply?.(comment)}>
            Reply
          </button>
        </div>
      )}

      {(comment.replies || []).length > 0 && (
        <div className="mt-4 pl-4 border-l border-base-200 flex flex-col gap-3">
          {comment.replies.map((r) => (
            <CommentItem key={r._id} comment={r} onReply={null} />
          ))}
        </div>
      )}
    </div>
  );
}

export default function DiscussionDetail() {
  const { id } = useParams();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [discussion, setDiscussion] = useState(null);
  const [comments, setComments] = useState([]);

  const [commentText, setCommentText] = useState("");
  const [replyingTo, setReplyingTo] = useState(null);
  const [posting, setPosting] = useState(false);

  const upvoteLabel = useMemo(() => {
    if (!discussion) return "▲ 0";
    return `▲ ${discussion.upvoteCount ?? discussion.upvotes?.length ?? 0}`;
  }, [discussion]);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError("");
      try {
        const [dRes, cRes] = await Promise.all([
          axios.get(`${API_BASE}/discussions/${id}`, { withCredentials: true }),
          axios.get(`${API_BASE}/discussions/${id}/comments`, { withCredentials: true }),
        ]);
        if (cancelled) return;
        setDiscussion(dRes.data?.data || null);
        setComments(cRes.data?.data || []);
      } catch (err) {
        if (cancelled) return;
        setError(err?.response?.data?.message || "Failed to load discussion");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [id]);

  const toggleUpvote = async () => {
    if (!discussion) return;

    setDiscussion((prev) => {
      if (!prev) return prev;
      const upvotedByMe = !prev.upvotedByMe;
      const upvoteCount = Math.max(0, (prev.upvoteCount || prev.upvotes?.length || 0) + (upvotedByMe ? 1 : -1));
      return { ...prev, upvotedByMe, upvoteCount };
    });

    try {
      const res = await axios.patch(`${API_BASE}/discussions/${id}/vote`, null, {
        withCredentials: true,
      });
      const data = res.data?.data;
      if (data) {
        setDiscussion((prev) => (prev ? { ...prev, ...data } : prev));
      }
    } catch (err) {
      setError(err?.response?.data?.message || "Vote failed");
      // refetch discussion to revert safely
      try {
        const dRes = await axios.get(`${API_BASE}/discussions/${id}`, { withCredentials: true });
        setDiscussion(dRes.data?.data || null);
      } catch {
        // ignore
      }
    }
  };

  const onReply = (comment) => {
    setReplyingTo(comment);
    setCommentText("");
    const el = document.getElementById("comment-editor");
    if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const postComment = async (e) => {
    e.preventDefault();
    setError("");

    if (!commentText.trim()) {
      setError("Comment content is required");
      return;
    }

    setPosting(true);
    try {
      await axios.post(
        `${API_BASE}/discussions/${id}/comments`,
        { content: commentText, parentId: replyingTo?._id || null },
        { withCredentials: true, headers: { "Content-Type": "application/json" } },
      );

      setCommentText("");
      setReplyingTo(null);

      const cRes = await axios.get(`${API_BASE}/discussions/${id}/comments`, { withCredentials: true });
      setComments(cRes.data?.data || []);
    } catch (err) {
      setError(err?.response?.data?.message || "Failed to post comment");
    } finally {
      setPosting(false);
    }
  };

  if (loading) {
    return <div className="pt-24 text-center text-base-content/70">Loading…</div>;
  }

  if (error && !discussion) {
    return (
      <div className="pt-24 container mx-auto px-4">
        <div className="alert alert-error">{error}</div>
        <div className="mt-4">
          <Link className="btn btn-ghost" to="/discuss">
            Back to Discuss
          </Link>
        </div>
      </div>
    );
  }

  const author = discussion?.author;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: "easeOut" }}
      className="pt-24"
    >
      <div className="container mx-auto px-4 max-w-4xl">
        <div className="flex items-center justify-between gap-3">
          <Link className="btn btn-ghost" to="/discuss">
            ← Back
          </Link>
          <button
            type="button"
            className={`btn btn-sm ${discussion?.upvotedByMe ? "btn-primary" : "btn-outline"}`}
            onClick={toggleUpvote}
          >
            {upvoteLabel}
          </button>
        </div>

        <div className="mt-4 card bg-base-100 border border-base-200">
          <div className="card-body">
            <h1 className="text-2xl font-bold">{discussion?.title}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {author && (
                <span className="badge badge-outline">
                  {author.firstName} {author.lastName}
                </span>
              )}
              {discussion?.category && (
                <span className="badge badge-ghost">{discussion.category}</span>
              )}
              {(discussion?.tags || []).map((t) => (
                <span key={t} className="badge badge-neutral badge-outline">
                  {t}
                </span>
              ))}
              <span className="text-xs text-base-content/60 ml-auto">
                {discussion?.createdAt ? new Date(discussion.createdAt).toLocaleString() : ""}
              </span>
            </div>

            <article className="prose max-w-none mt-4">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{discussion?.content || ""}</ReactMarkdown>
            </article>
          </div>
        </div>

        <div className="mt-6">
          <h2 className="text-lg font-semibold">Comments</h2>
          <div className="mt-3 flex flex-col gap-3">
            {comments.length === 0 ? (
              <div className="text-sm text-base-content/60">No comments yet.</div>
            ) : (
              comments.map((c) => (
                <motion.div
                  key={c._id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.18, ease: "easeOut" }}
                >
                  <CommentItem comment={c} onReply={onReply} />
                </motion.div>
              ))
            )}
          </div>
        </div>

        <div id="comment-editor" className="mt-8 card bg-base-100 border border-base-200">
          <div className="card-body">
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-semibold">{replyingTo ? "Reply" : "Add a comment"}</h3>
              {replyingTo && (
                <button className="btn btn-ghost btn-sm" type="button" onClick={() => setReplyingTo(null)}>
                  Cancel reply
                </button>
              )}
            </div>

            {replyingTo && (
              <div className="text-xs text-base-content/60">
                Replying to: {replyingTo.author?.firstName} {replyingTo.author?.lastName}
              </div>
            )}

            <form onSubmit={postComment} className="mt-3 flex flex-col gap-4">
              <MarkdownEditor
                value={commentText}
                onChange={setCommentText}
                placeholder="Write your comment in Markdown…"
                rows={6}
              />

              {error && <div className="alert alert-error">{error}</div>}

              <div className="flex justify-end">
                <button className="btn btn-primary" type="submit" disabled={posting}>
                  {posting ? "Posting…" : "Post Comment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
