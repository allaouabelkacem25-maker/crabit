import { supabase } from '../supabase/client.js';
import { appState } from '../state/appState.js';

const REPORT_SELECT = `
  id,
  farm_id,
  created_by,
  type,
  date_from,
  date_to,
  file_url,
  status,
  created_at,
  creator:users!created_by ( id, full_name, avatar_url )
`;

export async function getReports({ type, status, limit } = {}) {
  let query = supabase
    .from('reports')
    .select(REPORT_SELECT)
    .eq('farm_id', appState.currentFarmId)
    .order('created_at', { ascending: false });

  if (type   && type   !== 'all') query = query.eq('type', type);
  if (status && status !== 'all') query = query.eq('status', status);
  if (limit) query = query.limit(limit);

  const { data, error } = await query;
  if (error) throw error;
  return data ?? [];
}

export async function getReport(id) {
  const { data, error } = await supabase
    .from('reports')
    .select(REPORT_SELECT)
    .eq('id', id)
    .eq('farm_id', appState.currentFarmId)
    .single();

  if (error) throw error;
  return data;
}

export async function createReport({ type, dateFrom, dateTo }) {
  const { data, error } = await supabase
    .from('reports')
    .insert({
      farm_id:    appState.currentFarmId,
      created_by: appState.user.id,
      type,
      date_from:  dateFrom || null,
      date_to:    dateTo   || null,
      status:     'generating',
    })
    .select(REPORT_SELECT)
    .single();

  if (error) throw error;
  return data;
}

export async function deleteReport(id) {
  const report = await getReport(id);

  if (report?.file_url) {
    const path = extractStoragePath(report.file_url);
    if (path) {
      await supabase.storage.from('report-files').remove([path]);
    }
  }

  const { error } = await supabase
    .from('reports')
    .delete()
    .eq('id', id)
    .eq('farm_id', appState.currentFarmId);

  if (error) throw error;
}

export async function getReportDownloadUrl(fileUrl) {
  const path = extractStoragePath(fileUrl);
  if (!path) return null;

  const { data, error } = await supabase.storage
    .from('report-files')
    .createSignedUrl(path, 60 * 30);

  if (error) throw error;
  return data.signedUrl;
}

function extractStoragePath(fileUrl) {
  if (!fileUrl) return null;
  try {
    const url      = new URL(fileUrl);
    const parts    = url.pathname.split('/report-files/');
    return parts[1] ?? null;
  } catch {
    return null;
  }
}

export const REPORT_TYPE_LABELS = {
  health_summary:  'Health Summary',
  breeding_report: 'Breeding Report',
  finance_report:  'Finance Report',
  custom:          'Custom Report',
};

export const REPORT_STATUS_LABELS = {
  generating: 'Generating',
  ready:      'Ready',
  failed:     'Failed',
};

export const REPORT_STATUS_VARIANT = {
  generating: 'warning',
  ready:      'accent',
  failed:     'danger',
};
