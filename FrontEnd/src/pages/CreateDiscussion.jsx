import { useMemo, useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import MarkdownEditor from "../components/MarkdownEditor.jsx";
import { motion } from "framer-motion";

const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:7777";

const CATEGORIES = [
  "Interview Experience",
  "Compensation",
  "Career",
  "Feedback",
  "Contest",
  "General",
];

export default function CreateDiscussion() {
  const navigate = useNavigate();
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("General");
  const [tagsText, setTagsText] = useState("");
  const [content, setContent] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const tags = useMemo(() => {
    return tagsText
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 10);
  }, [tagsText]);

  const onSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!title.trim()) {
      setError("Title is required");
      return;
    }
    if (!content.trim()) {
      setError("Content is required");
      return;
    }

    setLoading(true);
    try {
      const res = await axios.post(
        `${API_BASE}/discussions`,
        { title: title.trim(), content, category, tags },
        { withCredentials: true, headers: { "Content-Type": "application/json" } },
      );
      const id = res.data?.data?._id;
      if (id) navigate(`/discuss/${id}`);
      else navigate("/discuss");
    } catch (err) {
      setError(err?.response?.data?.message || "Failed to create discussion");
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: "easeOut" }}
      className="pt-24"
    >
      <div className="container mx-auto px-4 max-w-4xl">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-2xl font-bold">Create Discussion</h1>
          <button className="btn btn-ghost" type="button" onClick={() => navigate(-1)}>
            Back
          </button>
        </div>

        <div className="mt-4 card bg-base-100 border border-base-200">
          <div className="card-body">
            <form onSubmit={onSubmit} className="flex flex-col gap-4">
              <input
                className="input input-bordered bg-base-100 text-base-content"
                placeholder="Title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <select
                  className="select select-bordered bg-base-100 text-base-content"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>

                <input
                  className="input input-bordered bg-base-100 text-base-content"
                  placeholder="Tags (comma separated)"
                  value={tagsText}
                  onChange={(e) => setTagsText(e.target.value)}
                />
              </div>

              <MarkdownEditor
                value={content}
                onChange={setContent}
                placeholder="Write in Markdown…"
                rows={12}
              />

              {error && <div className="alert alert-error">{error}</div>}

              <div className="flex justify-end">
                <button className="btn btn-primary" type="submit" disabled={loading}>
                  {loading ? "Posting…" : "Post"}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
