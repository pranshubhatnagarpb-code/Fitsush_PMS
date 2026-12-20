import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { format, parseISO } from 'date-fns';

// note_date is a plain YYYY-MM-DD; parseISO reads it as a local date (no timezone shift).
export const formatNoteDate = (date: string) => {
  try { return format(parseISO(date), 'dd MMM yyyy'); } catch { return date; }
};

export type NoteType = 'note' | 'diet_feedback';

export const NOTE_TYPE_LABEL: Record<NoteType, string> = { note: 'Note', diet_feedback: 'Diet feedback' };

export interface ClientNote {
  id: string;
  client_id: string;
  note_date: string;
  note_text: string;
  note_type?: string | null; // missing until _db/client-notes-type-column.sql is run
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface ClientNoteInput {
  client_id: string;
  note_date: string;
  note_text: string;
  // Leave out for a plain note (the column's default).
  note_type?: NoteType;
  created_by?: string | null;
}

export const noteTypeOf = (note: ClientNote): NoteType => (note.note_type === 'diet_feedback' ? 'diet_feedback' : 'note');

const saveErrorText = (message: string) =>
  message.includes('note_type')
    ? 'Diet feedback needs a database update first: run _db/client-notes-type-column.sql in Supabase.'
    : message;

export const useClientNotes = (clientId: string) => {
  return useQuery({
    queryKey: ['client-notes', clientId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('client_notes')
        .select('*')
        .eq('client_id', clientId)
        .order('note_date', { ascending: false })
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data as ClientNote[];
    },
    enabled: !!clientId,
    retry: false,
  });
};

// Number of notes per client (client_id → count), for the Clients list's notes
// button. Paged, since PostgREST returns at most 1000 rows per request.
export const useClientNoteCounts = () => {
  return useQuery({
    queryKey: ['client-note-counts'],
    queryFn: async () => {
      const counts: Record<string, number> = {};
      const batch = 1000;
      for (let from = 0; ; from += batch) {
        const { data, error } = await supabase
          .from('client_notes')
          .select('client_id')
          .range(from, from + batch - 1);
        if (error) throw error;
        (data ?? []).forEach((r) => { counts[r.client_id] = (counts[r.client_id] ?? 0) + 1; });
        if (!data || data.length < batch) return counts;
      }
    },
    retry: false,
  });
};

export const useCreateClientNote = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (note: ClientNoteInput) => {
      const { data, error } = await supabase
        .from('client_notes')
        .insert(note)
        .select()
        .single();

      if (error) throw error;
      return data as ClientNote;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['client-notes', variables.client_id] });
      queryClient.invalidateQueries({ queryKey: ['client-note-counts'] });
    },
    onError: (error) => {
      toast.error('Failed to save note', { description: saveErrorText(error.message) });
    },
  });
};

export const useUpdateClientNote = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, client_id, ...note }: Partial<ClientNoteInput> & { id: string; client_id: string }) => {
      const { data, error } = await supabase
        .from('client_notes')
        .update(note)
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      return data as ClientNote;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['client-notes', variables.client_id] });
      queryClient.invalidateQueries({ queryKey: ['client-note-counts'] });
    },
    onError: (error) => {
      toast.error('Failed to update note', { description: saveErrorText(error.message) });
    },
  });
};

export const useDeleteClientNote = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id }: { id: string; client_id: string }) => {
      const { error } = await supabase
        .from('client_notes')
        .delete()
        .eq('id', id);

      if (error) throw error;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['client-notes', variables.client_id] });
      queryClient.invalidateQueries({ queryKey: ['client-note-counts'] });
    },
    onError: (error) => {
      toast.error('Failed to delete note', { description: error.message });
    },
  });
};
