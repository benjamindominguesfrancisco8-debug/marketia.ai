"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";

type Specialist = { id: string; name: string };
type Message = {
  id: string;
  sender_role: "user" | "assistant";
  content: string;
  specialists?: string[];
  created_at?: string;
};
type Conversation = { id: string; title: string; created_at: string; updated_at: string };

export default function AssistantChat({ organizationId }: { organizationId: string }) {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [error, setError] = useState("");
  const [activeSpecialists, setActiveSpecialists] = useState<Specialist[]>([]);
  const bottomRef = useRef<HTMLDivElement>(null);

  const loadConversations = useCallback(async () => {
    setLoadingHistory(true);
    try {
      const response = await fetch(`/api/ai/chat?organizationId=${encodeURIComponent(organizationId)}`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Não foi possível carregar o histórico.");
      setConversations(data.conversations || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao carregar histórico.");
    } finally {
      setLoadingHistory(false);
    }
  }, [organizationId]);

  useEffect(() => { void loadConversations(); }, [loadConversations]);
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [messages, loading]);

  const openConversation = async (id: string) => {
    if (loading) return;
    setError("");
    setLoadingHistory(true);
    try {
      const response = await fetch(`/api/ai/chat?organizationId=${encodeURIComponent(organizationId)}&conversationId=${encodeURIComponent(id)}`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Não foi possível abrir a conversa.");
      setConversationId(id);
      setMessages(data.messages || []);
      setActiveSpecialists([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao abrir conversa.");
    } finally {
      setLoadingHistory(false);
    }
  };

  const startNewConversation = () => {
    if (loading) return;
    setConversationId(null);
    setMessages([]);
    setActiveSpecialists([]);
    setDraft("");
    setError("");
  };

  const sendMessage = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const message = draft.trim();
    if (!message || loading) return;
    setDraft("");
    setError("");
    setLoading(true);
    const temporaryId = `local-${Date.now()}`;
    setMessages((current) => [...current, { id: temporaryId, sender_role: "user", content: message }]);
    try {
      const response = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ organizationId, conversationId, message }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "A solicitação não foi concluída.");
      setConversationId(data.conversationId);
      setActiveSpecialists(data.specialists || []);
      setMessages((current) => [...current, {
        id: `answer-${Date.now()}`,
        sender_role: "assistant",
        content: data.answer,
        specialists: (data.specialists || []).map((item: Specialist) => item.name),
      }]);
      await loadConversations();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível consultar a inteligência central.");
      setMessages((current) => current.filter((item) => item.id !== temporaryId));
      setDraft(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="assistant-layout" aria-label="Conversa com a inteligência central">
      <aside className="assistant-history">
        <div className="assistant-history-head"><h2>Suas conversas</h2><span className="subtle-label">{conversations.length}/30</span></div>
        <button type="button" className="new-chat-button" onClick={startNewConversation}>＋ Nova conversa</button>
        <div className="history-list">
          {loadingHistory && conversations.length === 0 ? <p className="history-empty">Carregando histórico…</p> : null}
          {!loadingHistory && conversations.length === 0 ? <p className="history-empty">Suas conversas aparecerão aqui depois da primeira mensagem.</p> : null}
          {conversations.map((item) => (
            <button type="button" key={item.id} className={`history-item ${conversationId === item.id ? "selected" : ""}`} onClick={() => void openConversation(item.id)}>
              {item.title}
            </button>
          ))}
        </div>
      </aside>

      <div className="assistant-main">
        <header className="assistant-main-head">
          <div><h1>MARKETIA Intelligence</h1><p>Orquestrador central · especialistas sob demanda</p></div>
          <span className="ai-status">● IA central</span>
        </header>

        {error ? <div className="chat-error" role="alert">{error}</div> : null}

        <div className="chat-messages" aria-live="polite">
          {messages.length === 0 ? (
            <div className="chat-welcome">
              <div className="chat-welcome-mark">M✳</div>
              <h2>O que vamos desenvolver hoje?</h2>
              <p>Peça uma estratégia, um roteiro, uma análise, um plano de vendas ou ajuda para organizar seu marketing. A central selecionará os especialistas adequados.</p>
            </div>
          ) : messages.map((message) => (
            <article className={`chat-message ${message.sender_role}`} key={message.id}>
              <span className="chat-message-label">{message.sender_role === "user" ? "Você" : "MARKETIA Intelligence"}</span>
              <div className="chat-bubble">{message.content}</div>
              {message.specialists?.length ? <div className="chat-specialists">{message.specialists.map((name) => <span key={name}>{name}</span>)}</div> : null}
            </article>
          ))}
          {loading ? <div className="chat-loading">A inteligência central está analisando sua solicitação…</div> : null}
          <div ref={bottomRef} />
        </div>

        <div className="chat-composer">
          <form onSubmit={sendMessage}>
            <textarea value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Descreva o que sua empresa precisa…" maxLength={6000} rows={2} disabled={loading} aria-label="Mensagem para a inteligência central" />
            <button type="submit" disabled={loading || !draft.trim()}>{loading ? "Enviando…" : "Enviar ↗"}</button>
          </form>
          <p className="chat-hint">Até 6.000 caracteres. Confira informações importantes antes de tomar decisões de negócio.</p>
        </div>
      </div>
    </section>
  );
}
