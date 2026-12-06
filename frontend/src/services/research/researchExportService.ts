import { escapeCsvCell } from '../../lib/dataQualityEngine.ts';
import type { ResearchReport } from './types.ts';

export function buildResearchReportMarkdown(report: ResearchReport): string {
  const sectionLines: string[] = [];
  if (report.sections && report.sections.length > 0) {
    for (const sec of report.sections) {
      sectionLines.push(`## ${sec.title}`, ...sec.items.map((item) => `- ${item}`), '');
    }
  } else {
    sectionLines.push(
      '## Observed Results (Measured)',
      ...report.observedResults.map((r) => `- **${r.label}** (${r.source}): ${r.value}`),
      '',
      '## Educational Interpretation (Generated Commentary)',
      ...report.educationalInterpretation.map((line) => `- ${line}`),
      '',
      '## Limitations',
      ...report.limitations.map((lim) => `- ${lim}`),
      ''
    );
  }

  return [
    `# ${report.title}`,
    '',
    `- **Mode:** READ_ONLY_EDUCATIONAL`,
    `- **Report Version:** v${report.reportVersion || 1}`,
    `- **Dataset:** ${report.datasetName} (${report.datasetVersion})`,
    `- **Data Provenance:** ${report.provenance}`,
    `- **Date Range:** ${report.dateRange}`,
    `- **Methodology:** ${report.methodologyLabel}`,
    `- **Quality Score:** ${report.qualityScore}/100 (${report.qualityGrade})`,
    `- **Created At:** ${report.createdAtIso}`,
    '',
    ...sectionLines,
    '## Evidence-Referenced Metrics',
    ...report.observedResults.map(
      (r) =>
        `- **${r.label}** [${r.source}${r.datasetRef ? ` | ${r.datasetRef}` : ''}${
          r.calculationRef ? ` | ${r.calculationRef}` : ''
        }]: ${r.value}`
    ),
  ].join('\n');
}

export function buildResearchReportCsv(report: ResearchReport): string {
  const esc = escapeCsvCell;
  const header = [
    'report_id',
    'report_version',
    'title',
    'dataset_name',
    'dataset_version',
    'provenance',
    'date_range',
    'methodology',
    'metric_label',
    'metric_value',
    'metric_source',
    'dataset_ref',
    'calculation_ref',
    'created_at',
  ].join(',');

  const rows = report.observedResults.map((obs) =>
    [
      esc(report.id),
      esc(`v${report.reportVersion || 1}`),
      esc(report.title),
      esc(report.datasetName),
      esc(report.datasetVersion),
      esc(report.provenance),
      esc(report.dateRange),
      esc(report.methodologyLabel),
      esc(obs.label),
      esc(obs.value),
      esc(obs.source),
      esc(obs.datasetRef || report.datasetName),
      esc(obs.calculationRef || 'researchReportService'),
      esc(report.createdAtIso),
    ].join(',')
  );

  return [header, ...rows].join('\n');
}

export function buildResearchHistoryCsv(reports: ResearchReport[]): string {
  const esc = escapeCsvCell;
  const header = [
    'report_id',
    'report_version',
    'created_at',
    'title',
    'dataset_name',
    'dataset_version',
    'provenance',
    'date_range',
    'methodology',
    'quality_score',
    'quality_grade',
  ].join(',');

  const rows = reports.map((r) =>
    [
      esc(r.id),
      esc(`v${r.reportVersion || 1}`),
      esc(r.createdAtIso),
      esc(r.title),
      esc(r.datasetName),
      esc(r.datasetVersion),
      esc(r.provenance),
      esc(r.dateRange),
      esc(r.methodologyLabel),
      esc(r.qualityScore),
      esc(r.qualityGrade),
    ].join(',')
  );

  return [header, ...rows].join('\n');
}
