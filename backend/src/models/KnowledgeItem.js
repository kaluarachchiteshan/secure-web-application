import mongoose from 'mongoose';
import { KNOWLEDGE_CATEGORIES } from '../utils/constants.js';

const knowledgeItemSchema = new mongoose.Schema(
  {
    topicId: { type: String, required: true, unique: true, trim: true },
    title: { type: String, required: true },
    category: { type: String, required: true, enum: KNOWLEDGE_CATEGORIES },
    description: { type: String, required: true },
    severity: { type: String, enum: ['Informational', 'Medium', 'High', 'Critical'], default: 'High' },
    vulnerableSnippet: { type: String, default: '' },
    secureSnippet: { type: String, default: '' },
    preventionSteps: [{ type: String }],
    references: [{ type: String }],
  },
  { timestamps: true, toJSON: { versionKey: false } }
);

knowledgeItemSchema.index({ title: 'text', description: 'text' });

const KnowledgeItem = mongoose.models.KnowledgeItem || mongoose.model('KnowledgeItem', knowledgeItemSchema);
export default KnowledgeItem;
