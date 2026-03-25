const mongoose = require("mongoose");

const DISCUSSION_CATEGORIES = [
  "Interview Experience",
  "Compensation",
  "Career",
  "Feedback",
  "Contest",
  "General",
];

const discussionSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    content: {
      // Markdown supported; stored as plain string
      type: String,
      required: true,
    },
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    category: {
      type: String,
      enum: DISCUSSION_CATEGORIES,
      default: "General",
      index: true,
    },
    tags: {
      type: [String],
      default: [],
      index: true,
    },
    upvotes: {
      type: [
        {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
        },
      ],
      default: [],
    },
  },
  { timestamps: true },
);

// Basic text search across title/content/tags.
discussionSchema.index({ title: "text", content: "text", tags: "text" });

module.exports = {
  Discussion: mongoose.model("Discussion", discussionSchema),
  DISCUSSION_CATEGORIES,
};
