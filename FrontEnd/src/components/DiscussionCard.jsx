import { Link } from "react-router-dom";
import { motion } from "framer-motion";

function snippetFromMarkdown(md, maxLen = 160) {
  const text = String(md || "")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`[^`]*`/g, " ")
    .replace(/#+\s?/g, "")
    .replace(/\*\*|\*|__|_/g, "")
    .replace(/>\s?/g, "")
    .replace(/\[(.*?)\]\((.*?)\)/g, "$1")
    .replace(/\s+/g, " ")
    .trim();

  if (text.length <= maxLen) return text;
  return text.slice(0, maxLen - 1) + "…";
}

export default function DiscussionCard({ discussion, onToggleUpvote }) {
  const author = discussion?.author;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -2 }}
      transition={{ duration: 0.18, ease: "easeOut" }}
      className="card bg-base-100 border border-base-200"
    >
      <div className="card-body p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <Link
              to={`/discuss/${discussion._id}`}
              className="text-lg font-semibold text-base-content hover:underline line-clamp-2"
            >
              {discussion.title}
            </Link>
            <p className="mt-2 text-sm text-base-content/70 line-clamp-3">
              {snippetFromMarkdown(discussion.content)}
            </p>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              {author && (
                <span className="badge badge-outline">
                  {author.firstName} {author.lastName}
                </span>
              )}
              {discussion.category && (
                <span className="badge badge-ghost">{discussion.category}</span>
              )}
              {(discussion.tags || []).slice(0, 4).map((t) => (
                <span key={t} className="badge badge-neutral badge-outline">
                  {t}
                </span>
              ))}
            </div>
          </div>

          <button
            type="button"
            className={`btn btn-sm ${discussion.upvotedByMe ? "btn-primary" : "btn-outline"}`}
            onClick={() => onToggleUpvote?.(discussion._id)}
          >
            ▲ {discussion.upvoteCount ?? 0}
          </button>
        </div>
      </div>
    </motion.div>
  );
}
