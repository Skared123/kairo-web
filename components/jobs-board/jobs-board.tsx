"use client";

import { Accessibility } from "@dnd-kit/dom";
import {
  DragDropProvider,
  KeyboardSensor,
  useDraggable,
  useDroppable,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/react";
import { ChevronLeft, ChevronRight, EllipsisVertical, GripVertical } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useId, useMemo, useOptimistic, useRef, useState, useTransition, type ComponentProps } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { FieldError } from "@/components/ui/field";
import { Link, useRouter } from "@/i18n/navigation";
import { browserApi } from "@/lib/api/browser";
import { JOB_STATUSES, type Job, type JobStatus } from "@/lib/api/types";
import { formatDay } from "@/lib/format-day";
import { boardColumns, moveJob, type BoardColumn } from "@/lib/jobs-board";
import { cn } from "@/lib/utils";

/** Moves a job to another stage; every card gets it. */
type Move = (job: Job, status: JobStatus) => void;

/** What a dragged card carries: its job, so the drop and the announcements know what moved. */
type CardData = { job: Job };

type Plugins = NonNullable<ComponentProps<typeof DragDropProvider>["plugins"]>;
type Sensors = NonNullable<ComponentProps<typeof DragDropProvider>["sensors"]>;

const cardName = (job: Job) => `${job.company} · ${job.title}`;
const isStage = (id: unknown): id is JobStatus => JOB_STATUSES.includes(id as JobStatus);

/** With the keyboard, each arrow press moves a card about one column across, or one card's height down. */
const SENSORS: Sensors = (defaults) =>
  defaults.map((sensor) =>
    sensor === KeyboardSensor ? KeyboardSensor.configure({ offset: { x: 200, y: 40 } }) : sensor,
  );

/**
 * The jobs as a board (API decisions 074 to 076): the open stages as columns, then the closed ones folded, each with
 * its count. On a wide screen the columns share the width, so the whole board fits; on a phone they scroll sideways
 * inside the board, about one a screen, snapping to each.
 *
 * A card moves at once, dragged by its handle or sent with its menu (decision 073): the board shows the move while the
 * API saves it, then refreshes from the API. A move the API refuses goes back, with a message; every move is announced
 * to screen readers, and dragging is too, in the page's language.
 */
export function JobsBoard({ jobs }: { jobs: Job[] }) {
  const t = useTranslations("Jobs.board");
  const stages = useTranslations("JobStatus");
  const router = useRouter();
  const [, startTransition] = useTransition();
  // Held until the refresh that follows the move brings the API's own jobs, or dropped when the API refuses it.
  const [shown, showMove] = useOptimistic(jobs, moveJob);
  const [announcement, setAnnouncement] = useState("");
  const [failure, setFailure] = useState<string | null>(null);

  // Whether the dragged card has left its own column yet: until it has, "picked up" stays the last word.
  const leftItsColumn = useRef(false);
  // dnd-kit's own announcements, in the page's language and naming the card and the column, not their ids.
  const plugins = useMemo<Plugins>(
    () => (defaults) => [
      ...defaults.filter((plugin) => plugin !== Accessibility),
      {
        plugin: Accessibility,
        options: {
          screenReaderInstructions: { draggable: t("drag.instructions") },
          announcements: {
            dragstart: ({ operation: { source } }: DragStartEvent) => {
              const job = (source?.data as CardData | undefined)?.job;
              leftItsColumn.current = false;
              return job && t("drag.picked", { card: cardName(job) });
            },
            dragover: ({ operation: { source, target } }: DragOverEvent) => {
              const job = (source?.data as CardData | undefined)?.job;
              if (!job || !isStage(target?.id) || (target.id === job.status && !leftItsColumn.current)) return;
              leftItsColumn.current = true;
              return t("drag.over", { card: cardName(job), stage: stages(target.id) });
            },
            dragend: ({ operation: { source, target }, canceled }: DragEndEvent) => {
              const job = (source?.data as CardData | undefined)?.job;
              if (!job) return;
              if (canceled || !isStage(target?.id)) return t("drag.canceled", { card: cardName(job) });
              // A drop on another column is announced with the move itself, once the API has saved it.
              return target.id === job.status
                ? t("drag.stayed", { card: cardName(job), stage: stages(job.status) })
                : "";
            },
          },
        },
      },
    ],
    [t, stages],
  );

  const move: Move = (job, status) => {
    const card = cardName(job);
    setFailure(null);
    startTransition(async () => {
      showMove({ id: job.id, status });
      let saved = false;
      try {
        const { response } = await browserApi.POST("/jobs/{id}/status", {
          params: { path: { id: job.id } },
          body: { status },
        });
        saved = response.ok;
      } catch {
        saved = false;
      }
      if (saved) {
        setAnnouncement(t("moved", { card, stage: stages(status) }));
      } else {
        setFailure(t("moveFailed", { card }));
        setAnnouncement(t("moveFailed", { card }));
      }
      router.refresh();
    });
  };

  return (
    <div className="flex flex-col gap-2">
      {failure && <FieldError>{failure}</FieldError>}
      <p role="status" className="sr-only">
        {announcement}
      </p>
      <DragDropProvider
        plugins={plugins}
        sensors={SENSORS}
        onDragEnd={({ operation: { source, target }, canceled }) => {
          const job = (source?.data as CardData | undefined)?.job;
          if (!canceled && job && isStage(target?.id) && target.id !== job.status) {
            move(job, target.id);
          }
        }}
      >
        <div className="-mx-6 overflow-x-auto px-6 pb-2">
          <div className="flex items-start gap-3 max-md:snap-x max-md:snap-mandatory">
            {boardColumns(shown).map((column) =>
              column.closed ? (
                <FoldedColumn key={column.status} column={column} onMove={move} />
              ) : (
                <Column key={column.status} column={column} onMove={move} />
              ),
            )}
          </div>
        </div>
      </DragDropProvider>
    </div>
  );
}

/** An open stage: its name, its count and its cards. */
function Column({ column, onMove, onFold }: { column: BoardColumn; onMove: Move; onFold?: () => void }) {
  const t = useTranslations("Jobs.board");
  const stages = useTranslations("JobStatus");
  // The column is named by its stage alone, not by its count or its fold button.
  const nameId = useId();
  const name = stages(column.status);
  // Every column takes a dropped card, its stage as its id.
  const { ref, isDropTarget } = useDroppable({ id: column.status });
  return (
    <section
      ref={ref}
      aria-labelledby={nameId}
      className={cn(
        "flex w-[min(80vw,15rem)] shrink-0 snap-start flex-col gap-2 rounded-lg bg-muted/50 p-2 transition-colors",
        "md:w-auto md:min-w-44 md:flex-1",
        isDropTarget && "bg-muted ring-2 ring-ring",
      )}
    >
      <h2 className="flex items-center justify-between gap-2 px-1 text-sm font-medium">
        {onFold ? (
          <button
            type="button"
            onClick={onFold}
            aria-expanded
            className="flex items-center gap-1 rounded hover:underline"
            aria-label={t("fold", { stage: name })}
          >
            <ChevronLeft className="size-4" aria-hidden />
            <span id={nameId}>{name}</span>
          </button>
        ) : (
          <span id={nameId}>{name}</span>
        )}
        <span className="text-xs font-normal tabular-nums text-muted-foreground">{column.jobs.length}</span>
      </h2>
      {column.jobs.length === 0 ? (
        <p className="rounded-md border border-dashed px-2 py-4 text-center text-xs text-muted-foreground">
          {t("empty")}
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {column.jobs.map((job) => (
            <li key={job.id}>
              <Card job={job} onMove={onMove} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** A closed stage, folded to its name and count until opened (decision 075). */
function FoldedColumn({ column, onMove }: { column: BoardColumn; onMove: Move }) {
  const [open, setOpen] = useState(false);
  return open ? (
    <Column column={column} onMove={onMove} onFold={() => setOpen(false)} />
  ) : (
    <Folded column={column} onOpen={() => setOpen(true)} />
  );
}

/** The folded column itself, which takes a dropped card as an open one does. */
function Folded({ column, onOpen }: { column: BoardColumn; onOpen: () => void }) {
  const t = useTranslations("Jobs.board");
  const stages = useTranslations("JobStatus");
  const { ref, isDropTarget } = useDroppable({ id: column.status });
  const name = stages(column.status);
  return (
    <section ref={ref} className="shrink-0 snap-start">
      <h2>
        <button
          type="button"
          onClick={onOpen}
          aria-expanded={false}
          aria-label={t("unfold", { stage: name, count: column.jobs.length })}
          className={cn(
            "flex w-11 flex-col items-center gap-2 rounded-lg bg-muted/50 px-2 py-3 text-sm font-medium",
            "text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
            isDropTarget && "bg-muted text-foreground ring-2 ring-ring",
          )}
        >
          <ChevronRight className="size-4" aria-hidden />
          <span className="tabular-nums">{column.jobs.length}</span>
          <span className="[writing-mode:vertical-rl]">{name}</span>
        </button>
      </h2>
    </section>
  );
}

/**
 * A job on the board: what it is, when to follow up, the way to it, its handle and its Move to menu. The card is
 * dragged by its handle, a button of its own, so its link and its menu stay plain controls and a swipe elsewhere still
 * scrolls.
 */
function Card({ job, onMove }: { job: Job; onMove: Move }) {
  const t = useTranslations("Jobs.board");
  const locale = useLocale();
  const { ref, handleRef, isDragging } = useDraggable<CardData>({ id: job.id, data: { job } });
  return (
    <article
      ref={ref}
      className={cn(
        "flex flex-col gap-1 rounded-md border bg-background p-3 text-sm shadow-xs",
        isDragging && "shadow-lg ring-2 ring-ring",
      )}
    >
      <div className="flex items-start gap-1">
        <button
          ref={handleRef}
          type="button"
          aria-label={t("drag.handle", { card: cardName(job) })}
          className={cn(
            "-ml-1.5 -mt-0.5 shrink-0 cursor-grab touch-none rounded p-0.5 text-muted-foreground",
            "hover:bg-muted hover:text-foreground active:cursor-grabbing",
          )}
        >
          <GripVertical className="size-4" aria-hidden />
        </button>
        <p className="flex-1 font-medium">{job.company}</p>
        <MoveMenu job={job} onMove={onMove} />
      </div>
      <Link href={`/jobs/${job.id}`} className="text-muted-foreground hover:text-foreground hover:underline">
        {job.title}
      </Link>
      {job.nextFollowUpOn && (
        <p className="text-xs text-muted-foreground" title={job.nextFollowUpNote ?? undefined}>
          {t("followUp", { day: formatDay(job.nextFollowUpOn, locale) })}
        </p>
      )}
    </article>
  );
}

/**
 * The other stages, one click each (decision 073): for the keyboard, screen readers and anyone who would rather not
 * drag.
 */
function MoveMenu({ job, onMove }: { job: Job; onMove: Move }) {
  const t = useTranslations("Jobs.board");
  const stages = useTranslations("JobStatus");
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon-xs"
          className="-mr-1 -mt-1 shrink-0"
          aria-label={t("moveMenu", { card: cardName(job) })}
        >
          <EllipsisVertical aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>{t("moveTo")}</DropdownMenuLabel>
        {JOB_STATUSES.filter((status) => status !== job.status).map((status) => (
          <DropdownMenuItem key={status} onSelect={() => onMove(job, status)}>
            {stages(status)}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
