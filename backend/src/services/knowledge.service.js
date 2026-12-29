import KnowledgeItem from '../models/KnowledgeItem.js';
import { knowledgeBase } from '../seed/knowledgeBase.js';
import { logger } from '../config/logger.js';

/** Inserts or refreshes the built-in Knowledge Center articles without touching anything else. */
export const syncKnowledgeBase = async () => {
  if (knowledgeBase.length === 0) return;
  const result = await KnowledgeItem.bulkWrite(
    knowledgeBase.map((item) => ({
      updateOne: { filter: { topicId: item.topicId }, update: { $set: item }, upsert: true },
    }))
  );
  logger.debug({ upserted: result.upsertedCount, modified: result.modifiedCount }, 'Knowledge base synchronised');
};
