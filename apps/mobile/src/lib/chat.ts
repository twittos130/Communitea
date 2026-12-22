/**
 * Groupe de la table : ouvert la veille (avec la révélation des prénoms), jusqu'à 2 jours après.
 * Les messages arrivent en temps réel (Supabase Realtime, filtré par la RLS).
 */
import { useEffect } from 'react';

import { supabase } from '@/lib/supabase';

const GENERIC_ERROR = 'Une erreur est survenue. Vérifiez votre connexion et réessayez.';

function check(error: { code?: string; message: string } | null): void {
  if (!error) return;
  if (__DEV__) console.warn(`[supabase] ${error.code ?? '?'} ${error.message}`);
  throw new Error(GENERIC_ERROR);
}

export type TableChat = { tableId: string; readable: boolean; writable: boolean; startsAt: Date };

export async function getTableChat(eventId: string): Promise<TableChat | null> {
  const { data, error } = await supabase.rpc('my_table_chat', { p_event: eventId });
  check(error);
  const row = (data as { table_id: string; readable: boolean; writable: boolean; starts_at: string }[] | null)?.[0];
  return row ? { tableId: row.table_id, readable: row.readable, writable: row.writable, startsAt: new Date(row.starts_at) } : null;
}

export type ChatMessage = { id: string; firstName: string; isMe: boolean; body: string; createdAt: Date };

export async function getMessages(eventId: string): Promise<ChatMessage[]> {
  const { data, error } = await supabase.rpc('table_chat_messages', { p_event: eventId });
  check(error);
  return ((data ?? []) as { id: string; first_name: string; is_me: boolean; body: string; created_at: string }[]).map((m) => ({
    id: m.id,
    firstName: m.first_name,
    isMe: m.is_me,
    body: m.body,
    createdAt: new Date(m.created_at),
  }));
}

export async function sendMessage(eventId: string, body: string): Promise<void> {
  const { error } = await supabase.rpc('send_table_message', { p_event: eventId, p_body: body });
  check(error);
}

/** Appelle `onChange` à chaque nouveau message de la table. */
export function useTableMessages(tableId: string | null, onChange: () => void): void {
  useEffect(() => {
    if (!tableId) return;
    const channel = supabase
      .channel(`groupe-${tableId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'table_messages', filter: `table_id=eq.${tableId}` }, () =>
        onChange(),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [tableId, onChange]);
}
