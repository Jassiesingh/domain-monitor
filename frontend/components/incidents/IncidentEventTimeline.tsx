"use client";

import { useRef, useState } from "react";
import {
  ApiError,
  createIncidentComment,
  type FullIncident,
  type IncidentComment,
} from "@/lib/api";
import { formatIncidentReason, formatTimestamp } from "./incidentUtils";

type SystemEvent = { kind: "start" | "recovery"; ts: string; label: string };
type CommentEvent = { kind: "comment"; comment: IncidentComment };
type TimelineItem = SystemEvent | CommentEvent;

function buildTimeline(
  incident: FullIncident,
  comments: IncidentComment[],
): TimelineItem[] {
  const items: TimelineItem[] = [];

  if (incident.resolvedAt) {
    items.push({ kind: "recovery", ts: incident.resolvedAt, label: "Monitor recovered" });
  }

  const sorted = [...comments].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
  for (const c of sorted) {
    items.push({ kind: "comment", comment: c });
  }

  const reason = formatIncidentReason(incident);
  items.push({
    kind: "start",
    ts: incident.startedAt,
    label: reason !== "—" ? `Incident started · ${reason}` : "Incident started",
  });

  return items;
}

type Props = {
  incident: FullIncident;
  comments: IncidentComment[];
  onCommentAdded: (c: IncidentComment) => void;
};

export default function IncidentEventTimeline({ incident, comments, onCommentAdded }: Props) {
  const [text, setText] = useState("");
  const [isPosting, setIsPosting] = useState(false);
  const [postError, setPostError] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handlePost = async () => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setIsPosting(true);
    setPostError(null);
    try {
      const { comment } = await createIncidentComment(incident.id, trimmed);
      onCommentAdded(comment);
      setText("");
    } catch (err) {
      setPostError(err instanceof ApiError ? err.message : "Failed to post note.");
    } finally {
      setIsPosting(false);
      textareaRef.current?.focus();
    }
  };

  const timeline = buildTimeline(incident, comments);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-gray-800 dark:bg-[#131313]">
      <h2 className="mb-5 text-base font-semibold text-slate-950 dark:text-white">
        Event timeline
      </h2>

      {/* Comment input */}
      <div className="mb-7">
        <textarea
          ref={textareaRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Add a note about what happened or what you did to fix it..."
          rows={3}
          className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-800 placeholder-slate-400 transition focus:border-[var(--accent)] focus:outline-none dark:border-white/8 dark:bg-white/5 dark:text-gray-100 dark:placeholder-gray-500"
        />
        {postError && (
          <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">{postError}</p>
        )}
        <div className="mt-2 flex justify-end">
          <button
            onClick={handlePost}
            disabled={isPosting || !text.trim()}
            className="rounded-xl bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[var(--accent-strong)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isPosting ? "Posting…" : "Post note"}
          </button>
        </div>
      </div>

      {/* Timeline */}
      {timeline.length === 0 ? (
        <p className="text-center text-sm text-slate-400 dark:text-gray-500">
          No notes yet. Add one above to track what happened or how it was resolved.
        </p>
      ) : (
        <div className="space-y-0">
          {timeline.map((item, i) => {
            const isLast = i === timeline.length - 1;

            if (item.kind === "comment") {
              const { comment } = item;
              return (
                <div key={comment.id} className="relative flex gap-4 pb-6">
                  <div className="flex flex-col items-center">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-200 text-xs font-bold text-slate-600 dark:bg-white/10 dark:text-gray-300">
                      {comment.authorInitials}
                    </div>
                    {!isLast && (
                      <div className="mt-1 w-px flex-1 bg-slate-200 dark:bg-white/8" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1 pt-1">
                    <div className="flex flex-wrap items-baseline gap-2">
                      <span className="text-sm font-semibold text-slate-800 dark:text-gray-100">
                        You
                      </span>
                      <span className="text-xs text-slate-400 dark:text-gray-500">
                        {formatTimestamp(comment.createdAt)}
                      </span>
                    </div>
                    <p className="mt-1.5 rounded-xl border border-slate-100 bg-slate-50 px-4 py-3 text-sm text-slate-700 dark:border-white/6 dark:bg-white/4 dark:text-gray-300">
                      {comment.content}
                    </p>
                  </div>
                </div>
              );
            }

            const isStart = item.kind === "start";
            return (
              <div key={`${item.kind}-${item.ts}`} className="relative flex gap-4 pb-6">
                <div className="flex flex-col items-center">
                  <div
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                      isStart
                        ? "bg-rose-100 dark:bg-rose-950/60"
                        : "bg-emerald-100 dark:bg-emerald-950/60"
                    }`}
                  >
                    <span
                      className={`h-3 w-3 rounded-full ${
                        isStart ? "bg-rose-500" : "bg-emerald-500"
                      }`}
                    />
                  </div>
                  {!isLast && (
                    <div className="mt-1 w-px flex-1 bg-slate-200 dark:bg-white/8" />
                  )}
                </div>
                <div className="min-w-0 flex-1 pt-1">
                  <p
                    className={`text-sm font-semibold ${
                      isStart
                        ? "text-rose-700 dark:text-rose-400"
                        : "text-emerald-700 dark:text-emerald-400"
                    }`}
                  >
                    {item.label}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-400 dark:text-gray-500">
                    {formatTimestamp(item.ts)}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
