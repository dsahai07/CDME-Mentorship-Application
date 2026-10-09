"use client";
import { useState, useTransition } from "react";
import { MessageSquare, LockKeyhole, Send } from "lucide-react";
import { toast } from "sonner";
import { addComment, editComment } from "@/modules/comments/actions";
import { dateLabel } from "@/lib/dates";
export type DiscussionComment = {
  id: string;
  authorId: string;
  body: string;
  parentId: string | null;
  visibility: string;
  createdAt: Date;
  author: { name: string };
};
export function Discussion({
  reflectionId,
  promptId = null,
  comments,
  actorId,
  canPrivate,
  canComment = true,
}: {
  reflectionId: string;
  promptId?: string | null;
  comments: DiscussionComment[];
  actorId: string;
  canPrivate: boolean;
  canComment?: boolean;
}) {
  const [body, setBody] = useState("");
  const [visibility, setVisibility] = useState("SHARED");
  const [reply, setReply] = useState<DiscussionComment | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [open, setOpen] = useState(promptId === null || comments.length > 0);
  const [pending, start] = useTransition();
  const send = () =>
    start(async () => {
      const result = editing
        ? await editComment({ id: editing, body })
        : await addComment({
            reflectionId,
            promptId,
            parentId: reply?.id || null,
            body,
            visibility: reply?.visibility || visibility,
          });
      if (!result.ok) toast.error(result.error);
      else {
        setBody("");
        setReply(null);
        setEditing(null);
        toast.success(editing ? "Comment updated" : "Comment added");
      }
    });
  return (
    <div className={promptId ? "quadrant-discussion" : "discussion card"}>
      <button
        className="discussion-toggle"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
      >
        <MessageSquare size={16} />
        {promptId
          ? `Discussion${comments.length ? ` (${comments.length})` : ""}`
          : "The conversation"}
        <span>{open ? "−" : "+"}</span>
      </button>
      {open && (
        <>
          <div className="comments">
            {comments.map((c) => (
              <article
                className={`comment ${c.parentId ? "reply" : ""}`}
                key={c.id}
              >
                <div className="comment-heading">
                  <strong>{c.author.name}</strong>
                  <time className="small muted">
                    {dateLabel(c.createdAt, "MMM d, h:mm a")}
                  </time>
                  {c.visibility === "MANAGER_ONLY" && (
                    <span className="private-label">
                      <LockKeyhole size={11} />
                      Mentors only
                    </span>
                  )}
                </div>
                <p>{c.body}</p>
                <div className="comment-actions">
                  {canComment && !c.parentId && (
                    <button
                      onClick={() => {
                        setReply(c);
                        setEditing(null);
                        setBody("");
                      }}
                    >
                      Reply
                    </button>
                  )}
                  {c.authorId === actorId && (
                    <>
                      <button
                        onClick={() => {
                          setEditing(c.id);
                          setBody(c.body);
                          setReply(null);
                        }}
                      >
                        Edit
                      </button>
                      <button
                        disabled={pending}
                        onClick={() =>
                          start(async () => {
                            const r = await editComment({
                              id: c.id,
                              body: null,
                            });
                            if (!r.ok) toast.error(r.error);
                          })
                        }
                      >
                        Delete
                      </button>
                    </>
                  )}
                </div>
              </article>
            ))}
          </div>
          {canComment && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                send();
              }}
            >
              {(reply || editing) && (
                <div className="small muted">
                  {reply
                    ? `Replying to ${reply.author.name}`
                    : "Editing your comment"}{" "}
                  <button
                    type="button"
                    className="text-link"
                    onClick={() => {
                      setReply(null);
                      setEditing(null);
                      setBody("");
                    }}
                  >
                    Cancel
                  </button>
                </div>
              )}
              <label
                className="sr-only"
                htmlFor={`comment-${promptId || "all"}`}
              >
                Comment {promptId ? "on this question" : "on reflection"}
              </label>
              <textarea
                id={`comment-${promptId || "all"}`}
                rows={3}
                maxLength={5000}
                placeholder="Share encouragement, ask a question, or plan your next conversation…"
                value={body}
                onChange={(e) => setBody(e.target.value)}
              />
              <div className="comment-form-footer">
                {canPrivate && !reply && !editing ? (
                  <select
                    aria-label="Comment visibility"
                    value={visibility}
                    onChange={(e) => setVisibility(e.target.value)}
                  >
                    <option value="SHARED">Shared with student</option>
                    <option value="MANAGER_ONLY">Managers only</option>
                  </select>
                ) : (
                  <span className="small muted">
                    {reply?.visibility === "MANAGER_ONLY"
                      ? "Managers only"
                      : "Shared conversation"}
                  </span>
                )}
                <button
                  className="button small-button"
                  disabled={pending || !body.trim()}
                >
                  <Send size={14} />
                  {editing ? "Save comment" : "Post comment"}
                </button>
              </div>
            </form>
          )}
        </>
      )}
    </div>
  );
}
