import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { motion } from "framer-motion";

export default function MarkdownEditor({
  value,
  onChange,
  placeholder,
  rows = 10,
}) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <textarea
        className="textarea textarea-bordered w-full bg-base-100 text-base-content"
        rows={rows}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange?.(e.target.value)}
      />

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.2, ease: "easeOut" }}
        className="rounded-lg border border-base-200 bg-base-100 p-4 overflow-auto"
      >
        {value?.trim() ? (
          <article className="prose max-w-none">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{value}</ReactMarkdown>
          </article>
        ) : (
          <p className="text-sm text-base-content/60">Markdown preview…</p>
        )}
      </motion.div>
    </div>
  );
}
