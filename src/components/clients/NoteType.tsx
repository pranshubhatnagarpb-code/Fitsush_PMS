import { StickyNote, Utensils } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { NOTE_TYPE_LABEL, NoteType } from '@/hooks/useClientNotes';

const ICON = { note: StickyNote, diet_feedback: Utensils };

export const NoteTypeBadge = ({ type }: { type: NoteType }) => {
  const Icon = ICON[type];
  return (
    <Badge
      variant="outline"
      className={cn(
        'gap-1 whitespace-nowrap px-1.5 py-0 text-[10px]',
        type === 'diet_feedback' ? 'border-primary/30 bg-primary/10 text-primary' : 'text-muted-foreground',
      )}
    >
      <Icon className="h-2.5 w-2.5" />
      {NOTE_TYPE_LABEL[type]}
    </Badge>
  );
};

/** Note / Diet feedback choice, for writing or editing an entry. */
export const NoteTypePicker = ({ value, onChange }: { value: NoteType; onChange: (type: NoteType) => void }) => (
  <div className="inline-flex rounded-md border p-0.5" role="radiogroup" aria-label="Type">
    {(Object.keys(NOTE_TYPE_LABEL) as NoteType[]).map((type) => {
      const Icon = ICON[type];
      return (
        <button
          key={type}
          type="button"
          role="radio"
          aria-checked={value === type}
          onClick={() => onChange(type)}
          className={cn(
            'inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium transition-colors',
            value === type ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
          )}
        >
          <Icon className="h-3.5 w-3.5" />
          {NOTE_TYPE_LABEL[type]}
        </button>
      );
    })}
  </div>
);
