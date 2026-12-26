import mongoose from 'mongoose';

const ballSchema = new mongoose.Schema(
  {
    matchId: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    seq: {
      type: Number,
      required: true,
      min: 1,
    },
    innings: {
      type: Number,
      required: true,
      enum: [1, 2],
    },
    over: {
      type: Number,
      required: true,
      min: 1,
    },
    ball: {
      type: Number,
      required: true,
      min: 1,
    },
    cycle: {
      type: Number,
      default: 1,
      min: 1,
    },
    battingTeam: {
      type: String,
      trim: true,
      default: '',
    },
    bowlingTeam: {
      type: String,
      trim: true,
      default: '',
    },
    batsman: {
      type: String,
      trim: true,
      default: '',
    },
    bowler: {
      type: String,
      trim: true,
      default: '',
    },
    runs: {
      type: Number,
      default: 0,
      min: 0,
    },
    extras: {
      type: Number,
      default: 0,
      min: 0,
    },
    extraType: {
      type: String,
      enum: ['wide', 'noball', 'bye', 'legbye', null],
      default: null,
    },
    totalRuns: {
      type: Number,
      required: true,
      min: 0,
    },
    isLegal: {
      type: Boolean,
      required: true,
      default: true,
    },
    isWicket: {
      type: Boolean,
      default: false,
    },
    wicketType: {
      type: String,
      default: null,
    },
    commentary: {
      type: String,
      default: '',
      trim: true,
    },
    isAiCommentary: {
      type: Boolean,
      default: false,
    },
    scoreSnapshot: {
      runs: { type: Number, default: 0 },
      wickets: { type: Number, default: 0 },
      overs: { type: String, default: '0.0' },
      runRate: { type: Number, default: 0 },
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    toJSON: {
      transform: (_doc, ret) => {
        ret.id = String(ret._id);
        ret.type = 'ball';
        ret.score = ret.scoreSnapshot;
        ret.runRate = ret.scoreSnapshot?.runRate ?? 0;
        ret.wicket = ret.isWicket ? ret.wicketType || 'Wicket' : false;
        ret.aiCommentary = ret.commentary;
        delete ret._id;
        delete ret.__v;
        delete ret.scoreSnapshot;
        return ret;
      },
    },
  }
);

// Guarantees unique strictly-ordered sequence numbers per match.
ballSchema.index({ matchId: 1, seq: 1 }, { unique: true });
ballSchema.index({ matchId: 1, cycle: 1, innings: 1, over: 1 });

export const Ball = mongoose.models.Ball || mongoose.model('Ball', ballSchema);
