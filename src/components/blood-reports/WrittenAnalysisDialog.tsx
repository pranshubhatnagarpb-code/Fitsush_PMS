import { useState } from 'react';
import { format, parseISO } from 'date-fns';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { BloodReportWithClient, useSaveWrittenAnalysis } from '@/hooks/useBloodReports';

interface Props {
  report: BloodReportWithClient;
  onClose: () => void;
}

/** The nutritionist's own written analysis of one report; the client sees it on their portal. */
export const WrittenAnalysisDialog = ({ report, onClose }: Props) => {
  const saved = report.analysis ?? '';
  const [text, setText] = useState(saved);
  const save = useSaveWrittenAnalysis();
  const changed = text.trim() !== saved.trim();

  const handleSave = () =>
    save.mutate({ id: report.id, analysis: text.trim() || null }, { onSuccess: onClose });

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Blood Report Analysis — {report.client_name}</DialogTitle>
          <DialogDescription>
            Report of {format(parseISO(report.report_date), 'dd MMM yyyy')}. The client can read this in their app once you save it.
          </DialogDescription>
        </DialogHeader>
        <Textarea
          aria-label="Analysis"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="What this report shows, what it means for the client, and what to do next"
          rows={12}
        />
        <div className="flex items-center justify-end gap-2">
          {saved && !text.trim() && (
            <p className="mr-auto text-xs text-muted-foreground">Saving this empty removes the analysis from the client's app.</p>
          )}
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSave} disabled={!changed || save.isPending}>
            {save.isPending ? 'Saving…' : 'Save Analysis'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
