import { useEffect, useMemo, useState } from "react";
import axios from "axios";
import DiscussionCard from "../components/DiscussionCard.jsx";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";

const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:7777";

const CATEGORIES = [
  "All",
  "Interview Experience",
  "Compensation",
  "Career",
  "Feedback",
  "Contest",
  "General",
];

export default function Discuss() {
  const [category, setCategory] = useState("All");
  const [sort, setSort] = useState("newest");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [feed, setFeed] = useState([]);
  const [trending, setTrending] = useState([]);

  const params = useMemo(() => {
    const p = { sort };
    if (category && category !== "All") p.category = category;
    if (query.trim()) p.search = query.trim();
    return p;
  }, [category, sort, query]);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError("");
      try {
        const res = await axios.get(`${API_BASE}/discussions`, {
          params,
          withCredentials: true,
        });
        if (cancelled) return;
        setFeed(res.data?.data || []);
      } catch (err) {
        if (cancelled) return;
        setError(err?.response?.data?.message || "Failed to load discussions");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [params]);

  useEffect(() => {
    let cancelled = false;

    async function loadTrending() {
      try {
        const res = await axios.get(`${API_BASE}/discussions`, {
          params: { sort: "votes", limit: 6 },
          withCredentials: true,
        });
        if (cancelled) return;
        setTrending(res.data?.data || []);
      } catch {
        if (!cancelled) setTrending([]);
      }
    }

    loadTrending();
    return () => {
      cancelled = true;
    };
  }, []);

  const toggleUpvote = async (id) => {
    setFeed((prev) =>
      prev.map((d) => {
        if (d._id !== id) return d;
        const upvotedByMe = !d.upvotedByMe;
        const upvoteCount = Math.max(0, (d.upvoteCount || 0) + (upvotedByMe ? 1 : -1));
        return { ...d, upvotedByMe, upvoteCount };
      }),
    );

    try {
      const res = await axios.patch(`${API_BASE}/discussions/${id}/vote`, null, {
        withCredentials: true,
      });
      const data = res.data?.data;
      if (data) {
        setFeed((prev) =>
          prev.map((d) =>
            d._id === id ? { ...d, upvotedByMe: data.upvotedByMe, upvoteCount: data.upvoteCount } : d,
          ),
        );
      }
    } catch (err) {
      // revert by reloading minimal state
      try {
        const refetch = await axios.get(`${API_BASE}/discussions`, {
          params,
          withCredentials: true,
        });
        setFeed(refetch.data?.data || []);
      } catch {
        setError(err?.response?.data?.message || "Vote failed");
      }
    }
  };

  const onSubmitSearch = (e) => {
    e.preventDefault();
    setQuery(search);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: "easeOut" }}
      className="pt-24"
    >
      <div className="container mx-auto px-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left sidebar */}
          <aside className="hidden lg:block lg:col-span-2">
            <div className="sticky top-20">
              <div className="card bg-base-100 border border-base-200">
                <div className="card-body p-4">
                  <h2 className="font-semibold">Categories</h2>
                  <div className="mt-3 flex flex-col gap-1">
                    {CATEGORIES.map((c) => (
                      <button
                        key={c}
                        type="button"
                        className={`btn btn-sm justify-start ${
                          c === category ? "btn-primary" : "btn-ghost"
                        }`}
                        onClick={() => setCategory(c)}
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </aside>

          {/* Main feed */}
          <main className="lg:col-span-7">
            <div className="flex flex-col gap-4">
              <div className="flex items-center justify-between gap-3">
                <h1 className="text-2xl font-bold">Discuss</h1>
                <Link to="/discuss/new" className="btn btn-primary btn-sm">
                  Create
                </Link>
              </div>

              <form onSubmit={onSubmitSearch} className="flex gap-2">
                <input
                  className="input input-bordered w-full bg-base-100 text-base-content"
                  placeholder="Search discussions"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
                <button className="btn btn-outline" type="submit">
                  Search
                </button>
              </form>

              <div className="tabs tabs-boxed">
                <button
                  type="button"
                  className={`tab ${sort === "newest" ? "tab-active" : ""}`}
                  onClick={() => setSort("newest")}
                >
                  Newest
                </button>
                <button
                  type="button"
                  className={`tab ${sort === "votes" ? "tab-active" : ""}`}
                  onClick={() => setSort("votes")}
                >
                  Most Voted
                </button>
              </div>

              {error && <div className="alert alert-error">{error}</div>}

              {loading ? (
                <div className="py-10 text-center text-base-content/70">Loading…</div>
              ) : feed.length === 0 ? (
                <div className="py-10 text-center text-base-content/70">No discussions found.</div>
              ) : (
                <motion.div
                  layout
                  className="flex flex-col gap-3"
                  initial="hidden"
                  animate="show"
                  variants={{
                    hidden: {},
                    show: { transition: { staggerChildren: 0.04 } },
                  }}
                >
                  {feed.map((d) => (
                    <DiscussionCard key={d._id} discussion={d} onToggleUpvote={toggleUpvote} />
                  ))}
                </motion.div>
              )}
            </div>
          </main>

          {/* Right sidebar */}
          <aside className="hidden lg:block lg:col-span-3">
            <div className="sticky top-20 flex flex-col gap-4">
              <div className="card bg-base-100 border border-base-200">
                <div className="card-body p-4">
                  <h2 className="font-semibold">Explore / Trending</h2>
                  <div className="mt-3 flex flex-col gap-2">
                    {trending.length === 0 ? (
                      <p className="text-sm text-base-content/60">No trending posts yet.</p>
                    ) : (
                      trending.map((t) => (
                        <Link
                          key={t._id}
                          to={`/discuss/${t._id}`}
                          className="link link-hover text-sm line-clamp-2"
                        >
                          {t.title}
                        </Link>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </motion.div>
  );
}
