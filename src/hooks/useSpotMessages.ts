import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLanguage } from '../i18n/LanguageContext';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { SpotMessage } from '../types/parking';
import { getFriendlyErrorMessage, toFriendlyError } from '../utils/networkError';
import { addMyMessageId, readMyMessageIds } from '../utils/session';

const LOCAL_MESSAGES_KEY = 'parkingsabac_local_spot_messages_v1';

interface SupabaseMessageRow {
  id: string | number;
  spot_id: string | number;
  sender_nickname: string;
  message_text: string;
  owner_reply: string | null;
  replied_at: string | null;
  created_at: string;
}

function mapRow(row: SupabaseMessageRow): SpotMessage {
  return {
    id: String(row.id),
    spot_id: String(row.spot_id),
    sender_nickname: row.sender_nickname,
    message_text: row.message_text,
    owner_reply: row.owner_reply ?? null,
    replied_at: row.replied_at ?? null,
    created_at: row.created_at || new Date().toISOString(),
  };
}

function isMissingMessagesTableError(
  err: { code?: string; message?: string } | null | undefined
): boolean {
  if (!err) return false;
  if (err.code === '42P01' || err.code === 'PGRST205' || err.code === '42501') {
    return true;
  }
  const msg = (err.message || '').toLowerCase();
  return (
    msg.includes('spot_messages') ||
    msg.includes('does not exist') ||
    msg.includes('schema cache') ||
    msg.includes('permission denied')
  );
}

function readLocalMessages(): SpotMessage[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_MESSAGES_KEY);
    return raw ? (JSON.parse(raw) as SpotMessage[]) : [];
  } catch {
    return [];
  }
}

function writeLocalMessages(messages: SpotMessage[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOCAL_MESSAGES_KEY, JSON.stringify(messages.slice(0, 200)));
  } catch {
    // Ignore storage quota errors
  }
}

function generateLocalId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `local-msg-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
}

export function useSpotMessages(spotId: string, enabled: boolean) {
  const { t } = useLanguage();
  const tRef = useRef(t);
  tRef.current = t;

  const [messages, setMessages] = useState<SpotMessage[]>([]);
  const [myMessageIds, setMyMessageIds] = useState<string[]>(() => readMyMessageIds());
  const [isLoading, setIsLoading] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [messageError, setMessageError] = useState<string | null>(null);

  const upsertMessage = useCallback((incoming: SpotMessage) => {
    setMessages((prev) => {
      const idx = prev.findIndex((m) => m.id === incoming.id);
      if (idx === -1) {
        return [incoming, ...prev];
      }
      const next = [...prev];
      next[idx] = incoming;
      return next;
    });
  }, []);

  const fetchMessages = useCallback(async () => {
    if (!enabled) return;
    setIsLoading(true);
    setMessageError(null);
    setMyMessageIds(readMyMessageIds());

    const client = supabase;
    if (!isSupabaseConfigured || !client) {
      const localForSpot = readLocalMessages()
        .filter((m) => m.spot_id === spotId)
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      setMessages(localForSpot);
      setIsLoading(false);
      return;
    }

    try {
      const { data, error } = await client
        .from('spot_messages')
        .select('id, spot_id, sender_nickname, message_text, owner_reply, replied_at, created_at')
        .eq('spot_id', spotId)
        .order('created_at', { ascending: false })
        .limit(100);

      if (error) {
        if (isMissingMessagesTableError(error)) {
          const localForSpot = readLocalMessages()
            .filter((m) => m.spot_id === spotId)
            .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
          setMessages(localForSpot);
          return;
        }
        throw toFriendlyError(
          error,
          tRef.current.hooks.networkError,
          tRef.current.hooks.msgLoadFailed
        );
      }

      const remoteMapped = ((data ?? []) as SupabaseMessageRow[]).map(mapRow);
      const localForSpot = readLocalMessages().filter((m) => m.spot_id === spotId);
      const mergedMap = new Map<string, SpotMessage>();
      for (const m of localForSpot) mergedMap.set(m.id, m);
      for (const m of remoteMapped) mergedMap.set(m.id, m);
      const merged = [...mergedMap.values()].sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
      setMessages(merged);
    } catch (err: unknown) {
      setMessageError(
        getFriendlyErrorMessage(
          err,
          tRef.current.hooks.networkError,
          tRef.current.hooks.msgLoadFailed
        )
      );
    } finally {
      setIsLoading(false);
    }
  }, [enabled, spotId]);

  useEffect(() => {
    if (!enabled) return;
    void fetchMessages();
  }, [enabled, fetchMessages]);

  useEffect(() => {
    const client = supabase;
    if (!enabled || !isSupabaseConfigured || !client) return;

    const channel = client
      .channel(`spot_messages_${spotId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'spot_messages',
          filter: `spot_id=eq.${spotId}`,
        },
        (payload) => {
          if (payload.eventType === 'DELETE') {
            const deletedId = (payload.old as { id?: string | number } | null)?.id;
            if (deletedId !== undefined && deletedId !== null) {
              setMessages((prev) => prev.filter((m) => m.id !== String(deletedId)));
            }
            return;
          }
          if (payload.new && typeof payload.new === 'object') {
            upsertMessage(mapRow(payload.new as SupabaseMessageRow));
          }
        }
      )
      .subscribe();

    return () => {
      void client.removeChannel(channel).catch(() => {});
    };
  }, [enabled, spotId, upsertMessage]);

  const sendMessage = useCallback(
    async (senderNickname: string, messageText: string): Promise<SpotMessage> => {
      const cleanNick = senderNickname.trim().slice(0, 80);
      const cleanText = messageText.trim().slice(0, 500);
      if (!cleanNick || !cleanText) {
        throw new Error(tRef.current.hooks.msgValidation);
      }

      setIsSending(true);
      setMessageError(null);
      const nowIso = new Date().toISOString();

      try {
        const client = supabase;
        let savedMsg: SpotMessage | null = null;

        if (isSupabaseConfigured && client) {
          const { data, error } = await client
            .from('spot_messages')
            .insert({
              spot_id: spotId,
              sender_nickname: cleanNick,
              message_text: cleanText,
              created_at: nowIso,
            })
            .select('id, spot_id, sender_nickname, message_text, owner_reply, replied_at, created_at')
            .single();

          if (error) {
            if (!isMissingMessagesTableError(error)) {
              throw toFriendlyError(
                error,
                tRef.current.hooks.networkError,
                tRef.current.hooks.msgSendFailed
              );
            }
          } else if (data) {
            savedMsg = mapRow(data as SupabaseMessageRow);
          }
        }

        if (!savedMsg) {
          savedMsg = {
            id: generateLocalId(),
            spot_id: spotId,
            sender_nickname: cleanNick,
            message_text: cleanText,
            owner_reply: null,
            replied_at: null,
            created_at: nowIso,
          };
          writeLocalMessages([savedMsg, ...readLocalMessages()]);
        }

        const updatedIds = addMyMessageId(savedMsg.id);
        setMyMessageIds(updatedIds);
        upsertMessage(savedMsg);
        return savedMsg;
      } catch (err: unknown) {
        const friendlyErr = toFriendlyError(
          err,
          tRef.current.hooks.networkError,
          tRef.current.hooks.msgSendFailed
        );
        setMessageError(friendlyErr.message);
        throw friendlyErr;
      } finally {
        setIsSending(false);
      }
    },
    [spotId, upsertMessage]
  );

  const replyToMessage = useCallback(
    async (messageId: string, ownerReply: string): Promise<SpotMessage> => {
      const cleanReply = ownerReply.trim().slice(0, 500);
      if (!cleanReply) {
        throw new Error(tRef.current.hooks.replyValidation);
      }

      setIsSending(true);
      setMessageError(null);
      const nowIso = new Date().toISOString();

      try {
        const client = supabase;
        let updatedMsg: SpotMessage | null = null;

        if (isSupabaseConfigured && client) {
          const { data, error } = await client
            .from('spot_messages')
            .update({
              owner_reply: cleanReply,
              replied_at: nowIso,
            })
            .eq('id', messageId)
            .select('id, spot_id, sender_nickname, message_text, owner_reply, replied_at, created_at')
            .single();

          if (error) {
            if (!isMissingMessagesTableError(error)) {
              throw toFriendlyError(
                error,
                tRef.current.hooks.networkError,
                tRef.current.hooks.replyFailed
              );
            }
          } else if (data) {
            updatedMsg = mapRow(data as SupabaseMessageRow);
          }
        }

        if (!updatedMsg) {
          const localAll = readLocalMessages();
          const idx = localAll.findIndex((m) => m.id === messageId);
          const existing = idx !== -1 ? localAll[idx] : messages.find((m) => m.id === messageId);
          if (!existing) {
            throw new Error(tRef.current.hooks.replyNotFound);
          }
          updatedMsg = {
            ...existing,
            owner_reply: cleanReply,
            replied_at: nowIso,
          };
          if (idx !== -1) {
            localAll[idx] = updatedMsg;
          } else {
            localAll.unshift(updatedMsg);
          }
          writeLocalMessages(localAll);
        }

        upsertMessage(updatedMsg);
        return updatedMsg;
      } catch (err: unknown) {
        const friendlyErr = toFriendlyError(
          err,
          tRef.current.hooks.networkError,
          tRef.current.hooks.replyFailed
        );
        setMessageError(friendlyErr.message);
        throw friendlyErr;
      } finally {
        setIsSending(false);
      }
    },
    [messages, upsertMessage]
  );

  const myMessages = useMemo(
    () => messages.filter((m) => myMessageIds.includes(m.id)),
    [messages, myMessageIds]
  );

  return {
    allMessages: messages,
    myMessages,
    isLoading,
    isSending,
    messageError,
    refreshMessages: fetchMessages,
    sendMessage,
    replyToMessage,
  };
}
