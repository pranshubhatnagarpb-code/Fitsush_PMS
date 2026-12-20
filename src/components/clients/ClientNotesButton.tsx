import { useState } from 'react';
import { StickyNote } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/components/ui/hover-card';
import { useClientNotes, formatNoteDate, noteTypeOf } from '@/hooks/useClientNotes';
import { ClientNotesDialog } from './ClientNotesDialog';
import { NoteTypeBadge } from './NoteType';

const PREVIEW_COUNT = 5;

// Latest notes, shown while hovering the notes button. Only mounted while the
// hover card is open, so notes are fetched on first hover, not for every row.
const NotesPreview = ({ clientId, clientName }: { clientId: string; clientName: string }) => {
  const { data: notes = [], isLoading, error } = useClientNotes(clientId);

  return (
    <div className="space-y-2">
      <p className="text-sm font-semibold text-foreground">Notes & diet feedback — {clientName}</p>
      {isLoading ? (
        <p className="text-xs text-muted-foreground">Loading…</p>
      ) : error ? (
        <p className="text-xs text-destructive">Couldn't load notes: {(error as Error).message}</p>
      ) : notes.length === 0 ? (
        <p className="text-xs text-muted-foreground">No notes yet. Click to add one.</p>
      ) : (
        <>
          <div className="max-h-72 space-y-2 overflow-y-auto">
            {notes.slice(0, PREVIEW_COUNT).map((note) => (
              <div key={note.id} className="border-l-2 border-primary/60 pl-2">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-medium text-muted-foreground">{formatNoteDate(note.note_date)}</span>
                  <NoteTypeBadge type={noteTypeOf(note)} />
                </div>
                <p className="line-clamp-4 whitespace-pre-wrap text-xs text-foreground">{note.note_text}</p>
              </div>
            ))}
          </div>
          <p className="text-[11px] text-muted-foreground">
            {notes.length > PREVIEW_COUNT ? `+${notes.length - PREVIEW_COUNT} more · ` : ''}Click to see all or add a note
          </p>
        </>
      )}
    </div>
  );
};

interface Props {
  clientId: string;
  clientName: string;
  /** Number of notes, shown as a small badge on the button. */
  count?: number;
  /** "icon" for table rows, "button" for a labelled button, "link" for a small inline link next to a field label. */
  variant?: 'icon' | 'button' | 'link';
}

// Notes button: hover shows the latest dated notes, click opens the full
// notes dialog (add / edit / delete).
export const ClientNotesButton = ({ clientId, clientName, count, variant = 'icon' }: Props) => {
  const [open, setOpen] = useState(false);
  // Labelled variants show how many notes there are; one client's notes are a small query.
  const { data: notes } = useClientNotes(variant === 'icon' ? '' : clientId);
  const shownCount = count ?? notes?.length;

  return (
    <>
      <HoverCard openDelay={150} closeDelay={100}>
        <HoverCardTrigger asChild>
          {variant === 'icon' ? (
            <Button variant="ghost" size="icon" className="relative" aria-label="Notes" onClick={() => setOpen(true)}>
              <StickyNote className={`h-4 w-4 ${count ? 'text-primary' : ''}`} />
              {!!count && (
                <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold leading-none text-primary-foreground">
                  {count > 99 ? '99+' : count}
                </span>
              )}
            </Button>
          ) : variant === 'link' ? (
            <button type="button" className="inline-flex items-center text-xs font-medium text-primary hover:underline" onClick={() => setOpen(true)}>
              <StickyNote className="h-3.5 w-3.5 mr-1" />
              Client notes{shownCount ? ` (${shownCount})` : ''}
            </button>
          ) : (
            <Button variant="outline" onClick={() => setOpen(true)}>
              <StickyNote className="h-4 w-4 mr-2" />
              Notes{shownCount ? ` (${shownCount})` : ''}
            </Button>
          )}
        </HoverCardTrigger>
        <HoverCardContent align="end" className="w-80">
          <NotesPreview clientId={clientId} clientName={clientName} />
        </HoverCardContent>
      </HoverCard>
      {open && (
        <ClientNotesDialog open={open} onOpenChange={setOpen} clientId={clientId} clientName={clientName} />
      )}
    </>
  );
};
