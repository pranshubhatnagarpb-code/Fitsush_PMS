import { useMemo, useState } from 'react';
import { format, parseISO } from 'date-fns';
import { FlaskConical } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/components/ui/hover-card';
import { useLatestBloodAnalysis, BloodReportValues } from '@/hooks/useBloodReports';
import { analyzeBloodValues, BloodAnalysis, findingSentence } from '@/lib/bloodReportAnalysis';
import type { MarkerProfile } from '@/lib/bloodMarkers';

const PREVIEW_COUNT = 4;

const formatReportDate = (date?: string | null) => {
  if (!date) return '';
  try { return format(parseISO(date), 'dd MMM yyyy'); } catch { return date; }
};

const StatusTag = ({ status }: { status: 'low' | 'high' }) => (
  <Badge
    variant="outline"
    className={status === 'high'
      ? 'border-destructive/30 bg-destructive/15 text-destructive'
      : 'border-warning/30 bg-warning/15 text-warning'}
  >
    {status === 'high' ? 'High' : 'Low'}
  </Badge>
);

/** Full analysis: one card per out-of-range marker. */
export const BloodAnalysisList = ({ analysis }: { analysis: BloodAnalysis }) => {
  if (analysis.findings.length === 0) {
    return <p className="py-4 text-center text-sm text-muted-foreground">All recorded markers are within range.</p>;
  }
  return (
    <div className="space-y-2">
      {analysis.findings.map((f) => (
        <div key={f.keys.join('-')} className="rounded-lg border bg-card p-3 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-semibold text-foreground">{f.label}</span>
            <StatusTag status={f.status} />
          </div>
          <p className="text-sm text-foreground">{findingSentence(f)}</p>
        </div>
      ))}
      <p className="text-xs text-muted-foreground">
        {analysis.inRange} other marker{analysis.inRange === 1 ? '' : 's'} within range
        {analysis.unjudged ? ` · ${analysis.unjudged} with no range for this client` : ''}.
      </p>
    </div>
  );
};

interface DialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clientName: string;
  reportDate?: string | null;
  labName?: string | null;
  values: BloodReportValues | null | undefined;
  profile: MarkerProfile;
}

/** Analysis of one specific report (Blood Reports page). */
export const BloodAnalysisDialog = ({ open, onOpenChange, clientName, reportDate, labName, values, profile }: DialogProps) => {
  const analysis = useMemo(() => analyzeBloodValues(values, profile), [values, profile]);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Blood Report Analysis — {clientName}</DialogTitle>
          {(reportDate || labName) && (
            <p className="text-sm text-muted-foreground">
              {formatReportDate(reportDate)}{labName ? ` · ${labName}` : ''}
            </p>
          )}
        </DialogHeader>
        <BloodAnalysisList analysis={analysis} />
      </DialogContent>
    </Dialog>
  );
};

interface ButtonProps {
  clientId: string;
  clientName: string;
  variant?: 'button' | 'link';
}

/**
 * Analysis of the client's latest blood report: hover for the flagged
 * markers, click for the full analysis. Used in both diet planners.
 */
export const BloodAnalysisButton = ({ clientId, clientName, variant = 'button' }: ButtonProps) => {
  const [open, setOpen] = useState(false);
  const { report, analysis, isLoading, error } = useLatestBloodAnalysis(clientId);
  const count = analysis?.findings.length;

  const label = `Blood analysis${count ? ` (${count})` : ''}`;
  const trigger = variant === 'link' ? (
    <button type="button" className="inline-flex items-center text-xs font-medium text-primary hover:underline" onClick={() => setOpen(true)}>
      <FlaskConical className="h-3.5 w-3.5 mr-1" />{label}
    </button>
  ) : (
    <Button variant="outline" onClick={() => setOpen(true)}>
      <FlaskConical className="h-4 w-4 mr-2" />{label}
    </Button>
  );

  const status = isLoading
    ? <p className="text-xs text-muted-foreground">Loading…</p>
    : error
      ? <p className="text-xs text-destructive">Couldn't load blood reports: {(error as Error).message}</p>
      : !report || !analysis
        ? <p className="text-xs text-muted-foreground">No blood report on file for this client.</p>
        : null;

  return (
    <>
      <HoverCard openDelay={150} closeDelay={100}>
        <HoverCardTrigger asChild>{trigger}</HoverCardTrigger>
        <HoverCardContent align="end" className="w-96">
          <div className="space-y-2">
            <p className="text-sm font-semibold text-foreground">
              Blood analysis — {clientName}
              {report && <span className="ml-1 font-normal text-muted-foreground">({formatReportDate(report.report_date)})</span>}
            </p>
            {status ?? (analysis!.findings.length === 0 ? (
              <p className="text-xs text-muted-foreground">All recorded markers are within range.</p>
            ) : (
              <>
                <div className="max-h-72 space-y-2 overflow-y-auto">
                  {analysis!.findings.slice(0, PREVIEW_COUNT).map((f) => (
                    <div key={f.keys.join('-')} className={`border-l-2 pl-2 ${f.status === 'high' ? 'border-destructive/70' : 'border-warning/70'}`}>
                      <p className="text-[11px] font-medium text-muted-foreground">{f.label} · {f.status === 'high' ? 'High' : 'Low'}</p>
                      <p className="line-clamp-3 text-xs text-foreground">{findingSentence(f)}</p>
                    </div>
                  ))}
                </div>
                <p className="text-[11px] text-muted-foreground">
                  {analysis!.findings.length > PREVIEW_COUNT ? `+${analysis!.findings.length - PREVIEW_COUNT} more · ` : ''}Click for the full analysis
                </p>
              </>
            ))}
          </div>
        </HoverCardContent>
      </HoverCard>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Blood Report Analysis — {clientName}</DialogTitle>
            {report && (
              <p className="text-sm text-muted-foreground">
                Latest report: {formatReportDate(report.report_date)}{report.lab_name ? ` · ${report.lab_name}` : ''}
              </p>
            )}
          </DialogHeader>
          {status ?? <BloodAnalysisList analysis={analysis!} />}
        </DialogContent>
      </Dialog>
    </>
  );
};
