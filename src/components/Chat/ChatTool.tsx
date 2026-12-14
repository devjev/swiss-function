import type { HTMLAttributes, ReactNode, Ref } from "react";
import { forwardRef, useContext, useLayoutEffect, useMemo, useState } from "react";
import { cx } from "../../lib/cx";
import { Glyph } from "../../lib/icons";
import { Check, X } from "../Icon";
import { Spinner } from "../Spinner";
import { ChatExpandContext, ChatVariantContext } from "./ChatExpand";
import styles from "./ChatTool.module.css";

export type ChatToolStatus = "running" | "done" | "error";

export interface ChatToolProps extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  /** The call's name, printed bold: `read`, `grep`, `$` for a shell command. */
  name: ReactNode;
  /** The rest of the call line: a path, a command, the arguments. */
  args?: ReactNode;
  /** `running` shows the spinner, `error` the failure mark. Default `"done"`. */
  status?: ChatToolStatus;
  /** The tool's text output. Cut to `lines` while collapsed. */
  output?: string;
  /** Which end of a long output stays in view while collapsed: `"tail"` (the
   *  last lines, as for a command's log; the default) or `"head"`. */
  truncate?: "tail" | "head";
  /** Lines shown while collapsed. Default 5 for a tail, 10 for a head. In a
   *  chat's log view a collapsed output is always one line. */
  lines?: number;
  /** A closing line under the output: `Took 2.9s`, `exit 1`. */
  note?: ReactNode;
  /** The failure message, printed as `Error: …` in the danger colour. */
  error?: ReactNode;
  /** Start expanded. Inside a `Chat`, Ctrl+O then drives every block. */
  defaultExpanded?: boolean;
  /** Collapse the entire tool call (args, output, error, body) down to a single
   *  clickable line until expanded by click or Ctrl+O. Default `false`. */
  compact?: boolean;
  /** A body of the host's own under the output (a diff, a table). */
  children?: ReactNode;
}

const plural = (n: number) => (n === 1 ? "line" : "lines");

/** A tool call in a chat transcript, as a terminal agent prints one: a band
 *  with the call on its first line, the output under it cut to its last lines,
 *  and a closing note. The band is neutral; only a failure takes a colour (a
 *  leading rule and the message in the danger tone). A long output expands on
 *  its marker line, and inside a `Chat` Ctrl+O expands every block at once. */
export const ChatTool = forwardRef<HTMLDivElement, ChatToolProps>(function ChatTool(
  {
    name,
    args,
    status = "done",
    output,
    truncate = "tail",
    lines,
    note,
    error,
    defaultExpanded = false,
    compact = false,
    children,
    className,
    ...rest
  },
  ref,
) {
  const shared = useContext(ChatExpandContext);
  const log = useContext(ChatVariantContext) === "log";
  const version = shared?.version ?? 0;
  // A press on this block's own marker, valid until the transcript-wide key is
  // used again.
  const [own, setOwn] = useState<{ version: number; open: boolean } | null>(null);
  const open =
    own && own.version === version
      ? own.open
      : version > 0 && shared
        ? shared.expanded
        : defaultExpanded;

  // The call line is cut to one line while folded. Measure it there: when the
  // arguments run past the edge, the line becomes a toggle of its own. Unfolded
  // the line is whole and cannot be measured, so the last reading stands.
  const [callEl, setCallEl] = useState<HTMLElement | null>(null);
  const [argsClipped, setArgsClipped] = useState(false);
  // biome-ignore lint/correctness/useExhaustiveDependencies: new arguments change the text, not the box, so the observer alone would miss them
  useLayoutEffect(() => {
    if (!callEl || open) return;
    const measure = () => setArgsClipped(callEl.scrollWidth > callEl.clientWidth + 1);
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(callEl);
    return () => ro.disconnect();
  }, [callEl, open, args]);
  const toggle = () => setOwn({ version, open: !open });

  const limit = log ? 1 : Math.max(1, lines ?? (truncate === "tail" ? 5 : 10));
  const all = useMemo(() => (output ? output.replace(/\n+$/, "").split("\n") : []), [output]);
  const hidden = Math.max(0, all.length - limit);
  const shown =
    open || hidden === 0 ? all : truncate === "tail" ? all.slice(-limit) : all.slice(0, limit);

  if (compact) {
    const statusCluster = (
      <span className={styles.logStatus}>
        {status === "running" ? (
          <Spinner variant="braille" label="Running" className={styles.spinner} />
        ) : (
          <span className={styles.logMark} data-mark={status} aria-hidden="true">
            {status === "error" ? (
              <Glyph slot="fail" fallback={X} size="0.85em" />
            ) : (
              <Glyph slot="check" fallback={Check} size="0.85em" />
            )}
          </span>
        )}
        {note != null && note !== "" ? <span className={styles.note}>{note}</span> : null}
      </span>
    );
    return (
      <div
        ref={ref}
        {...rest}
        className={cx(log ? styles.log : styles.root, className)}
        data-status={status}
        data-compact=""
        data-expanded={open}
      >
        <button type="button" className={styles.compactRow} aria-expanded={open} onClick={toggle}>
          <span className={styles.compactLead}>
            <span className={styles.compactCue} aria-hidden="true">
              {open ? "▾" : "▸"}
            </span>
            <span className={styles.name}>{name}</span>
            {open && args != null && args !== "" ? (
              <span className={styles.args}> {args}</span>
            ) : null}
          </span>
          {statusCluster}
        </button>
        {open ? (
          <>
            {all.length > 0 ? (
              log ? (
                <div className={styles.logOutput}>
                  <span className={styles.elbow} aria-hidden="true">
                    └
                  </span>
                  <pre className={styles.logLines}>{all.join("\n")}</pre>
                </div>
              ) : (
                <pre className={styles.output}>{all.join("\n")}</pre>
              )
            ) : null}
            {error != null && error !== "" ? (
              log ? (
                <div className={styles.logOutput}>
                  <span className={styles.elbow} aria-hidden="true">
                    └
                  </span>
                  <span className={styles.error}>Error: {error}</span>
                </div>
              ) : (
                <div className={styles.error}>Error: {error}</div>
              )
            ) : null}
            {children != null ? (
              log ? (
                <div className={styles.logBody}>{children}</div>
              ) : (
                children
              )
            ) : null}
          </>
        ) : null}
      </div>
    );
  }

  if (log) {
    // The log view: the call on one line with its status at the end, the
    // output folded to one line under an elbow, expanding in place.
    const keyHint = shared ? <span className={styles.keyHint}> · ctrl+o</span> : null;
    return (
      <div
        ref={ref}
        {...rest}
        className={cx(styles.log, className)}
        data-status={status}
        data-expanded={hidden > 0 ? open : undefined}
      >
        <div className={styles.logCall}>
          <CallLine
            ref={setCallEl}
            clipped={argsClipped}
            open={open}
            onToggle={toggle}
            name={name}
            args={args}
          />
          <span className={styles.logStatus}>
            {status === "running" ? (
              <Spinner variant="braille" label="Running" className={styles.spinner} />
            ) : (
              <span className={styles.logMark} data-mark={status} aria-hidden="true">
                {status === "error" ? (
                  <Glyph slot="fail" fallback={X} size="0.85em" />
                ) : (
                  <Glyph slot="check" fallback={Check} size="0.85em" />
                )}
              </span>
            )}
            {note != null && note !== "" ? <span className={styles.note}>{note}</span> : null}
          </span>
        </div>
        {shown.length > 0 ? (
          <div className={styles.logOutput}>
            <span className={styles.elbow} aria-hidden="true">
              └
            </span>
            <pre className={styles.logLines} data-folded={hidden > 0 && !open ? "" : undefined}>
              {/* Folded, the one line stands alone: its indent in the source
                  would only push it off the elbow. */}
              {hidden > 0 && !open ? (shown[0] ?? "").trim() : shown.join("\n")}
            </pre>
            {hidden > 0 ? (
              <button
                type="button"
                className={styles.more}
                aria-expanded={open}
                aria-label={open ? "Fold the output" : `Show ${hidden} more ${plural(hidden)}`}
                onClick={() => setOwn({ version, open: !open })}
              >
                {open ? "fold" : `+${hidden} ${plural(hidden)}`}
                {keyHint}
              </button>
            ) : null}
          </div>
        ) : null}
        {error != null && error !== "" ? (
          <div className={styles.logOutput}>
            <span className={styles.elbow} aria-hidden="true">
              └
            </span>
            <span className={styles.error}>Error: {error}</span>
          </div>
        ) : null}
        {children != null ? <div className={styles.logBody}>{children}</div> : null}
      </div>
    );
  }

  const marker =
    hidden > 0 ? (
      <button
        type="button"
        className={styles.more}
        aria-expanded={open}
        onClick={() => setOwn({ version, open: !open })}
      >
        {open
          ? `... (${all.length} ${plural(all.length)}`
          : `... (${hidden} ${truncate === "tail" ? "earlier" : "more"} ${plural(hidden)}`}
        {/* The key belongs to the transcript, and to a keyboard. */}
        {shared ? (
          <span className={styles.keyHint}>, ctrl+o to {open ? "collapse" : "expand"}</span>
        ) : null}
        {")"}
      </button>
    ) : null;

  return (
    <div
      ref={ref}
      {...rest}
      className={cx(styles.root, className)}
      data-status={status}
      data-expanded={hidden > 0 ? open : undefined}
    >
      <CallLine
        ref={setCallEl}
        clipped={argsClipped}
        open={open}
        onToggle={toggle}
        name={name}
        args={args}
        spinner={
          status === "running" ? (
            <Spinner variant="braille" label="Running" className={styles.spinner} />
          ) : null
        }
      />
      {truncate === "tail" ? marker : null}
      {shown.length > 0 ? <pre className={styles.output}>{shown.join("\n")}</pre> : null}
      {truncate === "head" ? marker : null}
      {children}
      {error != null && error !== "" ? <div className={styles.error}>Error: {error}</div> : null}
      {note != null && note !== "" ? <div className={styles.note}>{note}</div> : null}
    </div>
  );
});

interface CallLineProps {
  name: ReactNode;
  args: ReactNode;
  spinner?: ReactNode;
  /** The arguments run past the edge while folded. */
  clipped: boolean;
  open: boolean;
  onToggle: () => void;
}

/** The call's line: the name and the arguments, cut to one line while folded.
 *  When the cut hides something, the line is a button that shows it whole. */
const CallLine = forwardRef<HTMLElement, CallLineProps>(function CallLine(
  { name, args, spinner, clipped, open, onToggle },
  ref,
) {
  const body = (
    <>
      {spinner}
      <span className={styles.name}>{name}</span>
      {args != null && args !== "" ? <span className={styles.args}> {args}</span> : null}
    </>
  );
  const folded = open ? undefined : "";
  if (clipped) {
    return (
      <button
        ref={ref as Ref<HTMLButtonElement>}
        type="button"
        className={cx(styles.call, styles.callToggle)}
        data-folded={folded}
        aria-expanded={open}
        onClick={onToggle}
      >
        {body}
      </button>
    );
  }
  return (
    <div ref={ref as Ref<HTMLDivElement>} className={styles.call} data-folded={folded}>
      {body}
    </div>
  );
});

export interface ChatToolGroupProps extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  /** The calls of the run, in order. Each needs a `key`. */
  calls: (ChatToolProps & { key: string })[];
  /** Start with every call listed. Inside a `Chat`, Ctrl+O then drives it. */
  defaultExpanded?: boolean;
  /** Collapse the whole run (including the latest call) to one clickable line
   *  until expanded by click or Ctrl+O. Default `false`. */
  compact?: boolean;
}

/** A run of tool calls folded into one block: a line that names the tools and
 *  counts the calls (`notes_delete ×28`), the run's status at its end, and
 *  under it the latest call only. A press on the count, or Ctrl+O inside a
 *  `Chat`, lists every call. The run is running while any call runs and
 *  failed while any call failed; the line says how many failed. */
export const ChatToolGroup = forwardRef<HTMLDivElement, ChatToolGroupProps>(function ChatToolGroup(
  { calls, defaultExpanded = false, compact = false, className, ...rest },
  ref,
) {
  const shared = useContext(ChatExpandContext);
  const log = useContext(ChatVariantContext) === "log";
  const version = shared?.version ?? 0;
  const [own, setOwn] = useState<{ version: number; open: boolean } | null>(null);
  const open =
    own && own.version === version
      ? own.open
      : version > 0 && shared
        ? shared.expanded
        : defaultExpanded;

  // The tools by name, in the order they were first called.
  const counts = new Map<ReactNode, number>();
  for (const call of calls) counts.set(call.name, (counts.get(call.name) ?? 0) + 1);
  const failed = calls.filter((call) => call.status === "error").length;
  const status: ChatToolStatus = calls.some((call) => call.status === "running")
    ? "running"
    : failed > 0
      ? "error"
      : "done";
  const earlier = calls.length - 1;
  const shown = open ? calls : calls.slice(-1);

  const names = [...counts].map(([name, n], i) => (
    // biome-ignore lint/suspicious/noArrayIndexKey: the names never reorder
    <span key={i}>
      {i > 0 ? ", " : null}
      <span className={styles.name}>{name}</span>
      {n > 1 ? <span className={styles.args}> ×{n}</span> : null}
    </span>
  ));
  const failedNote = failed > 0 ? <span className={styles.error}>{failed} failed</span> : null;
  const toggle = (
    <button
      type="button"
      className={styles.more}
      aria-expanded={open}
      aria-label={open ? "Show the latest call only" : `Show ${earlier} earlier calls`}
      onClick={() => setOwn({ version, open: !open })}
    >
      {log
        ? open
          ? "fold"
          : `+${earlier} earlier`
        : open
          ? `... (${calls.length} calls`
          : `... (${earlier} earlier calls`}
      {shared ? (
        <span className={styles.keyHint}>
          {log ? " · ctrl+o" : `, ctrl+o to ${open ? "collapse" : "expand"}`}
        </span>
      ) : null}
      {log ? null : ")"}
    </button>
  );

  const list = shown.map(({ key, ...call }) => <ChatTool key={key} {...call} />);

  if (compact) {
    const statusCluster = (
      <span className={styles.logStatus}>
        {status === "running" ? (
          <Spinner variant="braille" label="Running" className={styles.spinner} />
        ) : (
          <span className={styles.logMark} data-mark={status} aria-hidden="true">
            {status === "error" ? (
              <Glyph slot="fail" fallback={X} size="0.85em" />
            ) : (
              <Glyph slot="check" fallback={Check} size="0.85em" />
            )}
          </span>
        )}
        {failedNote}
      </span>
    );
    const header = (
      <button
        type="button"
        className={styles.compactRow}
        aria-expanded={open}
        aria-label={open ? "Collapse tool calls" : `Expand ${calls.length} tool calls`}
        onClick={() => setOwn({ version, open: !open })}
      >
        <span className={styles.compactLead}>
          <span className={styles.compactCue} aria-hidden="true">
            {open ? "▾" : "▸"}
          </span>
          {names}
          {counts.size > 1 ? <span className={styles.compactCount}>({calls.length})</span> : null}
        </span>
        {statusCluster}
      </button>
    );
    if (log) {
      return (
        <div
          ref={ref}
          {...rest}
          className={cx(styles.log, styles.group, className)}
          data-status={status}
          data-compact=""
          data-expanded={open}
        >
          {header}
          {open ? <div className={styles.groupCalls}>{list}</div> : null}
        </div>
      );
    }
    return (
      <div
        ref={ref}
        {...rest}
        className={cx(styles.group, className)}
        data-status={status}
        data-compact=""
        data-expanded={open}
      >
        <div className={styles.root} data-status={status}>
          {header}
        </div>
        {open ? list : null}
      </div>
    );
  }

  if (log) {
    return (
      <div
        ref={ref}
        {...rest}
        className={cx(styles.log, styles.group, className)}
        data-status={status}
        data-expanded={open}
      >
        <div className={styles.groupCall}>
          <span className={styles.call}>{names}</span>
          {toggle}
          <span className={styles.logStatus}>
            {status === "running" ? (
              <Spinner variant="braille" label="Running" className={styles.spinner} />
            ) : (
              <span className={styles.logMark} data-mark={status} aria-hidden="true">
                {status === "error" ? (
                  <Glyph slot="fail" fallback={X} size="0.85em" />
                ) : (
                  <Glyph slot="check" fallback={Check} size="0.85em" />
                )}
              </span>
            )}
            {failedNote}
          </span>
        </div>
        <div className={styles.groupCalls}>{list}</div>
      </div>
    );
  }

  return (
    <div
      ref={ref}
      {...rest}
      className={cx(styles.group, className)}
      data-status={status}
      data-expanded={open}
    >
      <div className={styles.root} data-status={status}>
        <div className={styles.call}>
          {status === "running" ? (
            <Spinner variant="braille" label="Running" className={styles.spinner} />
          ) : null}
          {names}
          {failedNote ? <span className={styles.args}> · {failedNote}</span> : null}
        </div>
        {toggle}
      </div>
      {list}
    </div>
  );
});
