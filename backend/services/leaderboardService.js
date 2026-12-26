import { Match } from '../models/Match.js';
import { Prediction } from '../models/Prediction.js';
import { ApiError } from '../utils/ApiError.js';

export async function getLeaderboard(matchId) {
  const match = await Match.exists({ matchId });
  if (!match) {
    throw ApiError.notFound(`Match "${matchId}" not found.`);
  }

  const rows = await Prediction.aggregate([
    {
      $match: {
        matchId,
        points: { $ne: null },
      },
    },
    {
      $group: {
        _id: '$userId',
        totalPoints: { $sum: '$points' },
        totalPredictions: { $sum: 1 },
        correctPredictions: {
          $sum: {
            $cond: [{ $eq: ['$status', 'exact'] }, 1, 0],
          },
        },
        adjacentPredictions: {
          $sum: {
            $cond: [{ $eq: ['$status', 'adjacent'] }, 1, 0],
          },
        },
      },
    },
    {
      $lookup: {
        from: 'users',
        localField: '_id',
        foreignField: '_id',
        as: 'user',
      },
    },
    {
      $unwind: {
        path: '$user',
        preserveNullAndEmptyArrays: true,
      },
    },
    {
      $project: {
        _id: 0,
        userId: { $toString: '$_id' },
        name: { $ifNull: ['$user.name', 'Fan'] },
        points: '$totalPoints',
        totalPoints: '$totalPoints',
        totalPredictions: '$totalPredictions',
        correctPredictions: '$correctPredictions',
        adjacentPredictions: '$adjacentPredictions',
      },
    },
    {
      $sort: {
        totalPoints: -1,
        correctPredictions: -1,
        name: 1,
      },
    },
  ]);

  return rows.map((row, idx) => ({
    rank: idx + 1,
    ...row,
  }));
}
