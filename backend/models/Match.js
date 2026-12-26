import mongoose from 'mongoose';

const matchSchema = new mongoose.Schema(
  {
    matchId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    title: {
      type: String,
      trim: true,
      default: '',
    },
    venue: {
      type: String,
      trim: true,
      default: '',
    },
    teamA: {
      type: String,
      required: true,
      trim: true,
    },
    teamB: {
      type: String,
      required: true,
      trim: true,
    },
    totalOvers: {
      type: Number,
      default: 20,
      min: 1,
    },
    status: {
      type: String,
      enum: ['scheduled', 'live', 'innings_break', 'completed'],
      default: 'live',
    },
    currentInnings: {
      type: Number,
      enum: [1, 2],
      default: 1,
    },
    currentOver: {
      type: Number,
      default: 1,
      min: 1,
    },
    totalRuns: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalWickets: {
      type: Number,
      default: 0,
      min: 0,
      max: 10,
    },
    legalBalls: {
      type: Number,
      default: 0,
      min: 0,
    },
    runRate: {
      type: Number,
      default: 0,
      min: 0,
    },
    target: {
      type: Number,
      default: null,
    },
    innings1Score: {
      runs: { type: Number, default: null },
      wickets: { type: Number, default: null },
      legalBalls: { type: Number, default: null },
    },
    lastSeq: {
      type: Number,
      default: 0,
      min: 0,
    },
    cycle: {
      type: Number,
      default: 1,
      min: 1,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret) => {
        const oversCompleted = Math.floor((ret.legalBalls || 0) / 6);
        const ballsInOver = (ret.legalBalls || 0) % 6;
        ret.id = ret.matchId;
        ret.overs = `${oversCompleted}.${ballsInOver}`;
        ret.battingTeam = ret.currentInnings === 2 ? ret.teamB : ret.teamA;
        ret.bowlingTeam = ret.currentInnings === 2 ? ret.teamA : ret.teamB;
        ret.score = {
          runs: ret.totalRuns,
          wickets: ret.totalWickets,
          overs: ret.overs,
        };
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

export const Match = mongoose.models.Match || mongoose.model('Match', matchSchema);
