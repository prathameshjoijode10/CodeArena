const mongoose = require("mongoose");

const solutionUnlockSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    problemId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Problem",
      required: true,
      index: true,
    },
    costPoints: {
      type: Number,
      default: 50,
      min: 0,
    },
  },
  { timestamps: true },
);

solutionUnlockSchema.index({ userId: 1, problemId: 1 }, { unique: true });

module.exports = mongoose.model("SolutionUnlock", solutionUnlockSchema);
