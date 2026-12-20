import { useState } from 'react';
import { ChevronDown, ChevronUp, Plus, StickyNote } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { useSidebar } from '@/components/layout/DashboardLayout';
import { ClientNotesDialog } from '@/components/clients/ClientNotesDialog';
import { NoteTypeBadge } from '@/components/clients/NoteType';
import { formatNoteDate, NOTE_TYPE_LABEL, NoteType, noteTypeOf, useClientNotes } from '@/hooks/useClientNotes';

type Filter = 'all' | NoteType;

/**
 * The client's dated notes and diet feedback, kept on screen (sticky) while a
 * diet plan is being made. Used in both planners; collapses to one line.
 */
export const PlannerNotesPanel = ({ clientId, clientName }: { clientId: string; clientName: string }) => {
  const { isSidebarOpen } = useSidebar();
  const { data: notes = [], isLoading, error } = useClientNotes(clientId);
  const [expanded, setExpanded] = useState(true);
  const [filter, setFilter] = useState<Filter>('all');
  const [dialogOpen, setDialogOpen] = useState(false);

  const countOf = (f: Filter) => (f === 'all' ? notes.length : notes.filter((n) => noteTypeOf(n) === f).length);
  const shown = filter === 'all' ? notes : notes.filter((n) => noteTypeOf(n) === filter);
  const filters: { key: Filter; label: string }[] = [
    { key: 'all', label: 'All' },
    { key: 'diet_feedback', label: NOTE_TYPE_LABEL.diet_feedback },
    { key: 'note', label: 'Notes' },
  ];

  return (
    // top-16 clears the fixed menu button, which shows on mobile and when the sidebar is closed.
    <Card className={cn('sticky top-16 z-20 mb-6 border-primary/30 p-3 shadow-card', isSidebarOpen && 'lg:top-2')}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded((e) => !e)}
          className="inline-flex items-center gap-2 text-sm font-semibold text-foreground"
        >
          <StickyNote className="h-4 w-4 text-primary" />
          Notes & diet feedback — {clientName} ({notes.length})
          {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>
        <div className="flex flex-wrap items-center gap-1">
          {expanded && notes.length > 0 && filters.map((f) => (
            <button
              key={f.key}
              type="button"
              aria-pressed={filter === f.key}
              onClick={() => setFilter(f.key)}
              className={cn(
                'rounded-full px-2.5 py-1 text-xs font-medium',
                filter === f.key ? 'bg-primary/15 text-primary' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {f.label} ({countOf(f.key)})
            </button>
          ))}
          <Button type="button" variant="outline" size="sm" className="ml-1 h-7" onClick={() => setDialogOpen(true)}>
            <Plus className="mr-1 h-3.5 w-3.5" /> Add / edit
          </Button>
        </div>
      </div>

      {expanded && (
        <div className="mt-2 max-h-44 space-y-2 overflow-y-auto">
          {isLoading ? (
            <p className="text-xs text-muted-foreground">Loading…</p>
          ) : error ? (
            <p className="text-xs text-destructive">Couldn't load notes: {(error as Error).message}</p>
          ) : shown.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              {notes.length === 0 ? 'No notes or diet feedback for this client yet.' : 'Nothing of this type yet.'}
            </p>
          ) : (
            shown.map((note) => (
              <div
                key={note.id}
                className={cn('border-l-2 pl-2', noteTypeOf(note) === 'diet_feedback' ? 'border-primary' : 'border-border')}
              >
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-muted-foreground">{formatNoteDate(note.note_date)}</span>
                  <NoteTypeBadge type={noteTypeOf(note)} />
                </div>
                <p className="whitespace-pre-wrap text-sm text-foreground">{note.note_text}</p>
              </div>
            ))
          )}
        </div>
      )}

      {dialogOpen && (
        <ClientNotesDialog
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          clientId={clientId}
          clientName={clientName}
          defaultType="diet_feedback"
        />
      )}
    </Card>
  );
};
