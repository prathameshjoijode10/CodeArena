const express = require("express");
const mongoose = require("mongoose");
const { userAuth, optionalUserAuth } = require("../middleware/adminAuth");
const { Discussion, DISCUSSION_CATEGORIES } = require("../models/discussion");
const Comment = require("../models/comment");

const router = express.Router();

function normalizeTags(tagsRaw) {
  if (Array.isArray(tagsRaw)) {
    return tagsRaw
      .map((t) => (typeof t === "string" ? t.trim() : ""))
      .filter(Boolean)
      .slice(0, 10);
  }

  if (typeof tagsRaw === "string") {
    return tagsRaw
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 10);
  }

  return [];
}

function parseLimit(value, fallback) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(Math.max(Math.floor(n), 1), 50);
}

function parseSkip(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.max(Math.floor(n), 0);
}

// GET /discussions?category=...&sort=newest|votes&search=...
router.get("/", optionalUserAuth, async (req, res) => {
  try {
    const category = typeof req.query.category === "string" ? req.query.category : "";
    const sort = String(req.query.sort || "newest").toLowerCase();
    const search = typeof req.query.search === "string" ? req.query.search.trim() : "";

    const limit = parseLimit(req.query.limit, 20);
    const skip = parseSkip(req.query.skip);

    const match = {};
    if (category && DISCUSSION_CATEGORIES.includes(category)) {
      match.category = category;
    }

    if (search) {
      match.$text = { $search: search };
    }

    const userId = req.user?._id ? new mongoose.Types.ObjectId(req.user._id) : null;

    const pipeline = [
      { $match: match },
      {
        $addFields: {
          upvoteCount: { $size: "$upvotes" },
          upvotedByMe: userId ? { $in: [userId, "$upvotes"] } : false,
        },
      },
      {
        $sort:
          sort === "votes" || sort === "mostvoted" || sort === "most-voted"
            ? { upvoteCount: -1, createdAt: -1 }
            : { createdAt: -1 },
      },
      { $skip: skip },
      { $limit: limit },
      {
        $lookup: {
          from: "users",
          localField: "author",
          foreignField: "_id",
          as: "author",
        },
      },
      { $unwind: "$author" },
      {
        $project: {
          title: 1,
          content: 1,
          category: 1,
          tags: 1,
          createdAt: 1,
          upvoteCount: 1,
          upvotedByMe: 1,
          author: {
            _id: 1,
            firstName: 1,
            lastName: 1,
            photoUrl: 1,
            role: 1,
          },
        },
      },
    ];

    const discussions = await Discussion.aggregate(pipeline);

    return res.json({
      success: true,
      count: discussions.length,
      data: discussions,
    });
  } catch (err) {
    console.error("Error fetching discussions:", err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
});

// GET /discussions/:id
router.get("/:id", optionalUserAuth, async (req, res) => {
  try {
    const id = req.params.id;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: "Invalid discussion id" });
    }

    const discussion = await Discussion.findById(id)
      .populate("author", "firstName lastName photoUrl role")
      .lean();

    if (!discussion) {
      return res.status(404).json({ success: false, message: "Discussion not found" });
    }

    const userId = req.user?._id ? String(req.user._id) : null;

    return res.json({
      success: true,
      data: {
        ...discussion,
        upvoteCount: discussion.upvotes?.length || 0,
        upvotedByMe: userId ? discussion.upvotes?.some((u) => String(u) === userId) : false,
      },
    });
  } catch (err) {
    console.error("Error fetching discussion:", err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
});

// POST /discussions (auth required)
router.post("/", userAuth, async (req, res) => {
  try {
    const title = typeof req.body?.title === "string" ? req.body.title.trim() : "";
    const content = typeof req.body?.content === "string" ? req.body.content : "";
    const category = typeof req.body?.category === "string" ? req.body.category : "General";
    const tags = normalizeTags(req.body?.tags);

    if (!title) {
      return res.status(400).json({ success: false, message: "title is required" });
    }
    if (!content || !content.trim()) {
      return res.status(400).json({ success: false, message: "content is required" });
    }

    const safeCategory = DISCUSSION_CATEGORIES.includes(category) ? category : "General";

    const discussion = await Discussion.create({
      title,
      content,
      author: req.user._id,
      category: safeCategory,
      tags,
      upvotes: [],
    });

    const populated = await Discussion.findById(discussion._id)
      .populate("author", "firstName lastName photoUrl role")
      .lean();

    return res.status(201).json({ success: true, data: populated });
  } catch (err) {
    console.error("Error creating discussion:", err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
});

// PATCH /discussions/:id/vote (auth required) — toggles user's ID in upvotes
router.patch("/:id/vote", userAuth, async (req, res) => {
  try {
    const id = req.params.id;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: "Invalid discussion id" });
    }

    const userId = req.user._id;

    const alreadyUpvoted = await Discussion.exists({ _id: id, upvotes: userId });

    if (alreadyUpvoted) {
      await Discussion.updateOne({ _id: id }, { $pull: { upvotes: userId } });
    } else {
      await Discussion.updateOne({ _id: id }, { $addToSet: { upvotes: userId } });
    }

    const updated = await Discussion.findById(id).select("upvotes").lean();
    if (!updated) {
      return res.status(404).json({ success: false, message: "Discussion not found" });
    }

    return res.json({
      success: true,
      data: {
        upvoteCount: updated.upvotes?.length || 0,
        upvotedByMe: !alreadyUpvoted,
      },
    });
  } catch (err) {
    console.error("Error toggling vote:", err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
});

// POST /discussions/:id/comments (auth required)
router.post("/:id/comments", userAuth, async (req, res) => {
  try {
    const discussionId = req.params.id;
    if (!mongoose.Types.ObjectId.isValid(discussionId)) {
      return res.status(400).json({ success: false, message: "Invalid discussion id" });
    }

    const content = typeof req.body?.content === "string" ? req.body.content : "";
    const parentIdRaw = req.body?.parentId;
    const parentId =
      parentIdRaw && mongoose.Types.ObjectId.isValid(parentIdRaw)
        ? new mongoose.Types.ObjectId(parentIdRaw)
        : null;

    if (!content || !content.trim()) {
      return res.status(400).json({ success: false, message: "content is required" });
    }

    const exists = await Discussion.exists({ _id: discussionId });
    if (!exists) {
      return res.status(404).json({ success: false, message: "Discussion not found" });
    }

    if (parentId) {
      const parent = await Comment.findOne({ _id: parentId, discussionId }).select("parentId");
      if (!parent) {
        return res.status(400).json({ success: false, message: "Invalid parentId" });
      }
      // Enforce max depth = 2 levels (root -> reply). No replies to replies.
      if (parent.parentId) {
        return res.status(400).json({
          success: false,
          message: "Nested replies are limited to 2 levels",
        });
      }
    }

    const comment = await Comment.create({
      content,
      author: req.user._id,
      discussionId,
      parentId,
      upvotes: [],
    });

    const populated = await Comment.findById(comment._id)
      .populate("author", "firstName lastName photoUrl role")
      .lean();

    return res.status(201).json({ success: true, data: populated });
  } catch (err) {
    console.error("Error creating comment:", err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
});

// GET /discussions/:id/comments — returns nested (2 levels max)
router.get("/:id/comments", optionalUserAuth, async (req, res) => {
  try {
    const discussionId = req.params.id;
    if (!mongoose.Types.ObjectId.isValid(discussionId)) {
      return res.status(400).json({ success: false, message: "Invalid discussion id" });
    }

    const exists = await Discussion.exists({ _id: discussionId });
    if (!exists) {
      return res.status(404).json({ success: false, message: "Discussion not found" });
    }

    const comments = await Comment.find({ discussionId })
      .sort({ createdAt: 1 })
      .populate("author", "firstName lastName photoUrl role")
      .lean();

    const userId = req.user?._id ? String(req.user._id) : null;

    const byId = new Map();
    for (const c of comments) {
      byId.set(String(c._id), {
        ...c,
        upvoteCount: c.upvotes?.length || 0,
        upvotedByMe: userId ? c.upvotes?.some((u) => String(u) === userId) : false,
        replies: [],
      });
    }

    const roots = [];
    for (const c of comments) {
      const node = byId.get(String(c._id));
      if (!c.parentId) {
        roots.push(node);
        continue;
      }
      const parent = byId.get(String(c.parentId));
      if (parent) {
        parent.replies.push(node);
      }
    }

    return res.json({ success: true, count: roots.length, data: roots });
  } catch (err) {
    console.error("Error fetching comments:", err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
});

module.exports = router;
