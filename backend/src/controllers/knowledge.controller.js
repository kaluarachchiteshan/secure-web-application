import KnowledgeItem from '../models/KnowledgeItem.js';
import { ApiError } from '../utils/ApiError.js';
import { escapeRegex } from '../utils/helpers.js';

export const listKnowledge = async (req, res) => {
  const { category, search } = req.query;
  const filter = {};
  if (category) filter.category = String(category);
  if (search) {
    const pattern = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ title: pattern }, { description: pattern }];
  }
  const items = await KnowledgeItem.find(filter).sort({ category: 1, title: 1 });
  res.json({ success: true, count: items.length, items });
};

export const getKnowledgeItem = async (req, res) => {
  const item = await KnowledgeItem.findOne({ topicId: req.params.topicId });
  if (!item) throw ApiError.notFound('Knowledge article not found');
  res.json({ success: true, item });
};
