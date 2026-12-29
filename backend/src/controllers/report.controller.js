import ScanResult from '../models/ScanResult.js';
import { ApiError } from '../utils/ApiError.js';
import { buildCsvReport, reportFileName, streamPdfReport } from '../services/report.service.js';
import { findAccessibleWebsite } from './website.controller.js';

const loadReportData = async (req, limit) => {
  const website = await findAccessibleWebsite(req, req.params.websiteId);
  const scans = await ScanResult.find({ websiteId: website._id }).sort({ scanDate: -1 }).limit(limit).lean();
  if (scans.length === 0) throw ApiError.notFound('This website has not been scanned yet. Run a scan first.');
  return { website, scans };
};

export const downloadPdf = async (req, res) => {
  const { website, scans } = await loadReportData(req, 1);
  streamPdfReport(website, scans[0], res);
};

export const downloadCsv = async (req, res) => {
  const { website, scans } = await loadReportData(req, 50);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${reportFileName(website, 'csv')}"`);
  res.send(buildCsvReport(website, scans));
};
