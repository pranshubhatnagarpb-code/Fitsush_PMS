import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { BloodMarkerKey } from '@/lib/bloodMarkers';
import { analyzeBloodValues, clientMarkerProfile } from '@/lib/bloodReportAnalysis';

export type BloodReportValues = Partial<Record<BloodMarkerKey, number | null>> & {
  notes?: string | null;
};

export interface BloodReport {
  id: string;
  client_id: string;
  report_date: string;
  lab_name: string | null;
  source_file_name: string | null;
  notes: string | null;
  analysis?: string | null; // written by staff, shown to the client on the portal
  created_at: string;
  updated_at: string;
  values?: BloodReportValues | null;
}

export interface BloodReportClient { name: string; gender: string | null; date_of_birth: string | null; age: number | null }

export interface BloodReportWithClient extends BloodReport {
  client_name: string;
  client?: BloodReportClient | null;
}

export interface BloodReportInput {
  client_id: string;
  report_date: string;
  lab_name?: string | null;
  source_file_name?: string | null;
  notes?: string | null;
  // Only sent when it changed, so reports still save if the column is missing.
  analysis?: string | null;
  values: BloodReportValues;
}

const saveErrorText = (message: string) =>
  /analysis/.test(message) && /column/.test(message)
    ? 'The written analysis needs a database update first: run _db/blood-reports-analysis-column.sql in Supabase.'
    : message;

const REPORTS_TABLE = 'blood_reports';
const VALUES_TABLE = 'blood_report_values';
const reportsTable = () => (supabase as any).from(REPORTS_TABLE);
const valuesTable = () => (supabase as any).from(VALUES_TABLE);

export const useBloodReports = (clientId?: string) => {
  return useQuery({
    queryKey: ['blood-reports', clientId ?? 'all'],
    queryFn: async () => {
      let query = reportsTable()
        .select('*, clients(name, gender, date_of_birth, age), blood_report_values(*)')
        .order('report_date', { ascending: false })
        .order('created_at', { ascending: false });

      if (clientId) query = query.eq('client_id', clientId);

      const { data, error } = await query;
      if (error) throw error;

      return (data || []).map((row: any) => ({
        ...row,
        client_name: row.clients?.name || 'Unknown',
        client: row.clients ?? null,
        values: Array.isArray(row.blood_report_values) ? row.blood_report_values[0] || null : row.blood_report_values || null,
      })) as BloodReportWithClient[];
    },
  });
};

export interface LatestBloodReport extends BloodReport {
  client: BloodReportClient | null;
}

// A client's most recent blood report (by report date) with its values and the
// client's sex/age, for the blood report analysis in the diet planners.
export const useLatestBloodReport = (clientId?: string | null) => {
  return useQuery({
    queryKey: ['blood-reports', 'latest', clientId],
    queryFn: async () => {
      const { data, error } = await reportsTable()
        .select('*, clients(name, gender, date_of_birth, age), blood_report_values(*)')
        .eq('client_id', clientId)
        .order('report_date', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(1);
      if (error) throw error;
      const row = (data || [])[0];
      if (!row) return null;
      return {
        ...row,
        client: row.clients ?? null,
        values: Array.isArray(row.blood_report_values) ? row.blood_report_values[0] || null : row.blood_report_values || null,
      } as LatestBloodReport;
    },
    enabled: !!clientId,
  });
};

// The clinic's analysis (lib/bloodReportAnalysis.ts) of a client's latest blood report.
export const useLatestBloodAnalysis = (clientId?: string | null) => {
  const query = useLatestBloodReport(clientId);
  const report = query.data ?? null;
  const analysis = useMemo(
    () => (report ? analyzeBloodValues(report.values, clientMarkerProfile(report.client)) : null),
    [report],
  );
  return { ...query, report, analysis };
};

export const useCreateBloodReport = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: BloodReportInput) => {
      const { values, ...reportFields } = input;
      const { data: report, error: reportErr } = await reportsTable()
        .insert(reportFields as any)
        .select()
        .single();
      if (reportErr) throw reportErr;

      const { error: valuesErr } = await valuesTable().insert({
        report_id: report.id,
        ...values,
      } as any);
      if (valuesErr) throw valuesErr;

      return report as BloodReport;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['blood-reports'] });
      queryClient.invalidateQueries({ queryKey: ['blood-reports', variables.client_id] });
    },
    onError: (error: any) => {
      toast.error('Failed to save blood report', { description: saveErrorText(error.message) });
    },
  });
};

export const useUpdateBloodReport = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, client_id, values, ...reportFields }: BloodReportInput & { id: string }) => {
      const { error: reportErr } = await reportsTable()
        .update({ ...reportFields, client_id } as any)
        .eq('id', id);
      if (reportErr) throw reportErr;

      // upsert values row by report_id
      const { data: existing } = await valuesTable().select('id').eq('report_id', id).maybeSingle();
      if (existing?.id) {
        const { error: valErr } = await valuesTable().update(values as any).eq('id', existing.id);
        if (valErr) throw valErr;
      } else {
        const { error: valErr } = await valuesTable().insert({ report_id: id, ...values } as any);
        if (valErr) throw valErr;
      }

      return id;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['blood-reports'] });
      queryClient.invalidateQueries({ queryKey: ['blood-reports', variables.client_id] });
    },
    onError: (error: any) => {
      toast.error('Failed to update blood report', { description: saveErrorText(error.message) });
    },
  });
};

// Saves (or clears, with null) the nutritionist's written analysis of one report.
export const useSaveWrittenAnalysis = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, analysis }: { id: string; analysis: string | null }) => {
      const { error } = await reportsTable().update({ analysis }).eq('id', id).select('id').single();
      if (error) throw error;
      return analysis;
    },
    onSuccess: (analysis) => {
      queryClient.invalidateQueries({ queryKey: ['blood-reports'] });
      toast.success(analysis ? 'Analysis saved. The client can see it in their app.' : 'Analysis removed.');
    },
    onError: (error: Error) => {
      toast.error('Failed to save analysis', { description: saveErrorText(error.message) });
    },
  });
};

export const useDeleteBloodReport = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, clientId }: { id: string; clientId: string }) => {
      const { error } = await reportsTable().delete().eq('id', id);
      if (error) throw error;
      return clientId;
    },
    onSuccess: (clientId) => {
      queryClient.invalidateQueries({ queryKey: ['blood-reports'] });
      queryClient.invalidateQueries({ queryKey: ['blood-reports', clientId] });
    },
    onError: (error: any) => {
      toast.error('Failed to delete blood report', { description: error.message });
    },
  });
};
