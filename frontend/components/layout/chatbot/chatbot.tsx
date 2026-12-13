"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { WHATSAPP_URL } from "@/components/layout/whatsappIcon";
import { START_TOPICS, findTopic, matchTopic, type ChatTopic } from "@/data/chatbot";
import { isInitiativePath, isOriginalsPath } from "@/utils/sitePath";
import S from "./chatbot.module.css";

/**
 * The site-wide help chat. A guided assistant: quick replies and simple
 * keyword matching over data/chatbot.ts, with WhatsApp as the human fallback.
 * Lives in the public layouts, so it is on every public page but not admin.
 */

type Msg =
  | { id: number; from: "user"; text: string }
  | { id: number; from: "bot"; topic?: ChatTopic; text?: string[]; fallback?: boolean };

let seq = 0;
const nextId = () => ++seq;

function greeting(section: keyof typeof START_TOPICS): string[] {
  if (section === "originals")
    return ["Hi! 👋 I'm the Koje assistant.", "Need help ordering a bespoke outfit, measuring yourself, or anything else?"];
  if (section === "initiative") return ["Hi! 👋 I'm the Koje assistant.", "Ask me about our programmes, events, or how to get involved."];
  return ["Hi! 👋 I'm the Koje assistant.", "How can I help you today?"];
}

export default function Chatbot() {
  const pathname = usePathname();
  const section: keyof typeof START_TOPICS = isOriginalsPath(pathname)
    ? "originals"
    : isInitiativePath(pathname)
      ? "initiative"
      : "group";

  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [typing, setTyping] = useState(false);
  const [input, setInput] = useState("");
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Keep the newest message in view.
  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, typing]);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  function start() {
    setMessages([{ id: nextId(), from: "bot", text: greeting(section) }]);
    setSuggestions([...START_TOPICS[section]]);
  }

  function toggle() {
    if (!open && messages.length === 0) start();
    setOpen((o) => !o);
    if (!open) setTimeout(() => inputRef.current?.focus(), 250);
  }

  /** Show the visitor's message, then the bot's reply after a short "typing" pause. */
  function ask(userText: string, topic: ChatTopic | undefined) {
    setMessages((m) => [...m, { id: nextId(), from: "user", text: userText }]);
    setSuggestions([]);
    setTyping(true);
    timer.current = setTimeout(() => {
      setTyping(false);
      if (topic) {
        setMessages((m) => [...m, { id: nextId(), from: "bot", topic }]);
        setSuggestions(topic.next ?? [...START_TOPICS[section]]);
      } else {
        setMessages((m) => [
          ...m,
          {
            id: nextId(),
            from: "bot",
            fallback: true,
            text: ["Sorry, I'm not sure about that one. Try one of these, or chat with our team on WhatsApp."],
          },
        ]);
        setSuggestions([...START_TOPICS[section]]);
      }
    }, 550);
  }

  function pick(id: string) {
    const t = findTopic(id);
    if (t) ask(t.label, t);
  }

  function send(e: React.FormEvent) {
    e.preventDefault();
    const text = input.trim();
    if (!text || typing) return;
    setInput("");
    ask(text, matchTopic(text));
  }

  function restart() {
    if (timer.current) clearTimeout(timer.current);
    setTyping(false);
    start();
  }

  return (
    <div className={`koje-chat ${S.root}`}>
      {open && (
        <section className={S.panel} role="dialog" aria-label="Koje assistant">
          <header className={S.head}>
            <span className={S.avatar} aria-hidden>
              K
            </span>
            <div className={S.headTxt}>
              <b>Koje Assistant</b>
              <span>
                <i className={S.dot} /> Here to help
              </span>
            </div>
            <button type="button" className={S.headBtn} onClick={restart} aria-label="Start over" title="Start over">
              <i className="bi bi-arrow-counterclockwise" />
            </button>
            <button type="button" className={S.headBtn} onClick={() => setOpen(false)} aria-label="Close chat">
              <i className="bi bi-x-lg" />
            </button>
          </header>

          <div className={S.list} ref={listRef} aria-live="polite">
            {messages.map((m) =>
              m.from === "user" ? (
                <div key={m.id} className={`${S.msg} ${S.user}`}>
                  {m.text}
                </div>
              ) : (
                <div key={m.id} className={`${S.msg} ${S.bot}`}>
                  {(m.topic?.answer ?? m.text ?? []).map((p, i) => (
                    <p key={i}>{p}</p>
                  ))}
                  {m.topic?.bullets && (
                    <ul>
                      {m.topic.bullets.map((b) => (
                        <li key={b}>{b}</li>
                      ))}
                    </ul>
                  )}
                  {(m.topic?.links?.length || m.topic?.id === "contact" || m.fallback) && (
                    <div className={S.links}>
                      {m.topic?.links?.map((l) => (
                        <Link key={l.href + l.label} href={l.href} className={S.link} onClick={() => setOpen(false)}>
                          {l.label} <i className="bi bi-arrow-right" />
                        </Link>
                      ))}
                      {(m.topic?.id === "contact" || m.fallback) && (
                        <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className={`${S.link} ${S.wa}`}>
                          <i className="bi bi-whatsapp" /> Chat on WhatsApp
                        </a>
                      )}
                    </div>
                  )}
                </div>
              )
            )}

            {typing && (
              <div className={`${S.msg} ${S.bot} ${S.typing}`} aria-label="Typing">
                <span />
                <span />
                <span />
              </div>
            )}

            {!typing && suggestions.length > 0 && (
              <div className={S.chips}>
                {suggestions.map((id) => {
                  const t = findTopic(id);
                  return t ? (
                    <button key={id} type="button" className={S.chip} onClick={() => pick(id)}>
                      {t.label}
                    </button>
                  ) : null;
                })}
              </div>
            )}
          </div>

          <form className={S.form} onSubmit={send}>
            <input
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Type your question…"
              aria-label="Type your question"
            />
            <button type="submit" aria-label="Send" disabled={!input.trim() || typing}>
              <i className="bi bi-send-fill" />
            </button>
          </form>
        </section>
      )}

      <button
        type="button"
        className={`${S.launcher} ${open ? S.launcherOpen : ""}`}
        onClick={toggle}
        aria-label={open ? "Close chat" : "Open chat"}
        aria-expanded={open}
      >
        <i className={`bi ${open ? "bi-x-lg" : "bi-chat-dots-fill"}`} />
        {!open && <span className={S.launcherLabel}>Need help?</span>}
      </button>
    </div>
  );
}
