"use client";
import { ModalBody, ModalFooter } from "@/components/form/modal-form-layout";

import {
  Access,
  AttendanceFragment,
  AttendanceQuery,
  AttendanceQueryVariables,
  ElearningProvisioningStatus,
  FormFragment,
  Status,
} from "@/lib/graphql/generated/graphql";
import { formatDatetimeLocal } from "@/lib/utilsClient";
import { cn } from "@/lib/utils";
import { useParams } from "next/navigation";
import { useTranslation } from "@/hooks/use-translation";
import ModalTrigger from "@/components/modal-trigger";
import Modal from "@/components/modal";
import {
  changeCourseAttendeeStatus,
  getCourseAttendance,
  syncCourseElearningAccess,
} from "../actions";
import { Connection, InfiniteScroll } from "@/components/with-infinite-scroll";
import {
  Children,
  cloneElement,
  createContext,
  isValidElement,
  useEffect,
  useContext,
  useRef,
  useState,
} from "react";
import { Button } from "@/components/ui/button";
import Icon from "@/components/icon";
import ChangeStatusForm from "../../../../internships/[internshipId]/applications/[internId]/_components/change-status-form";
import ConfirmDeleteForm from "@/components/form/confirm-delete-form";
import { deleteCourseAttendee, deleteCourseSession } from "../../actions";
import CourseSessionForm from "../../_components/course-session-form";
import useUser from "@/hooks/use-user";
import HoursAttended from "./hours-attended";
import OnlineSwitch from "./online-switch";
import AttendeeApplicationView from "./attendee-application-view";
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from "@/components/ui/tooltip";
import { useMessageStore } from "@/stores/messageStore";

interface ScrollState {
  vertical: boolean;
  horizontal: boolean;
}

interface AttendanceTableContextValue {
  sessions: AttendanceQuery["course"]["attendance"]["sessions"];
  registrationForm: FormFragment;
}

const AttendanceTableContext =
  createContext<AttendanceTableContextValue | null>(null);

function useAttendanceTableContext() {
  const context = useContext(AttendanceTableContext);

  if (!context) {
    throw new Error("Attendance table components require their context");
  }

  return context;
}

function AttendanceTableContainer({ children }: { children: React.ReactNode }) {
  const { sessions } = useAttendanceTableContext();
  const { lng } = useParams<{ lng: string }>();
  const { t } = useTranslation(lng, "common");
  const scrollRef = useRef<HTMLDivElement>(null);

  const [scrollState, setScrollState] = useState<ScrollState>({
    vertical: false,
    horizontal: false,
  });

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    const handler = () => {
      const { scrollTop, scrollLeft } = el;

      setScrollState({
        vertical: scrollTop > 0,
        horizontal: scrollLeft > 0,
      });
    };

    handler();
    el.addEventListener("scroll", handler);
    return () => el.removeEventListener("scroll", handler);
  }, []);

  const user = useUser();
  const isAdmin = user?.access.includes(Access.Admin);

  return (
    <div
      ref={scrollRef}
      className={cn(
        "overflow-auto max-h-[70vh] border dark:border-border rounded-lg text-sm w-fit max-w-full",
      )}
    >
      {/* This lets the inner table grow to content width */}
      <div className="inline-block min-w-max">
        {/* Header row */}
        <div
          className={cn(
            "sticky top-0 z-19 grid grid-cols-[150px_auto] bg-muted dark:bg-card",
            scrollState.vertical && "shadow-bottom",
          )}
        >
          {/* Sticky left header cell */}
          <div
            className={cn(
              "p-2 w-[150px] min-w-[150px] max-w-[150px] inline-flex items-center justify-center",
              "sticky left-0 z-19 text-nowrap bg-muted dark:bg-card border-b border-r dark:border-border dark:text-foreground",
              scrollState.horizontal &&
                "shadow-[6px_0_8px_-4px_rgba(0,0,0,0.15)]",
            )}
          >
            Attendee / Session
          </div>

          {/* Session header cells (scroll horizontally with table) */}
          <div className="flex divide-x">
            {sessions
              .filter((session) => session !== null)
              .map((s) => (
                <div
                  key={s?.id}
                  className={cn([
                    "w-[120px] min-w-[120px] max-w-[120px] p-2 text-nowrap text-sm font-medium text-muted-foreground bg-muted border-b border-border inline-flex items-center gap-2",
                    "dark:bg-card dark:border-border dark:text-foreground",
                  ])}
                >
                  <ModalTrigger
                    dialogId={`session:${s?.id}`}
                    unstyled
                    className="w-full cursor-pointer text-center"
                  >
                    <span className="hover:underline">
                      {formatDatetimeLocal(s?.start, false)}
                    </span>
                  </ModalTrigger>
                  {isAdmin && (
                    <ModalTrigger
                      dialogId={`session:${s?.id}-delete`}
                      size="icon"
                      variant="destructive"
                      className="h-fit w-fit p-2"
                    >
                      <Icon name="trash" className="size-3" />
                    </ModalTrigger>
                  )}
                  <Modal
                    dialogId={`session:${s?.id}`}
                    title={`${s?.name}, ${formatDatetimeLocal(s?.start, false)}`}
                  >
                    <ModalBody className="space-y-4">
                      {" "}
                      <p>Zaciatok: {formatDatetimeLocal(s?.start, true)}</p>
                      <p>Koniec: {formatDatetimeLocal(s?.end, true)}</p>
                      {s?.description && (
                        <div
                          className="prose"
                          dangerouslySetInnerHTML={{ __html: s.description }}
                        />
                      )}
                    </ModalBody>
                    <ModalFooter>
                      {isAdmin && (
                        <ModalTrigger
                          dialogId={`session:${s?.id}-edit`}
                          variant="outline"
                        >
                          {t("update")}
                        </ModalTrigger>
                      )}
                    </ModalFooter>
                    {isAdmin && (
                      <Modal
                        dialogId={`session:${s?.id}-edit`}
                        title="Upravit termin"
                      >
                        <CourseSessionForm
                          dialogId={`session:${s?.id}-edit`}
                          courseSession={s!}
                        />
                      </Modal>
                    )}
                  </Modal>
                  <Modal
                    dialogId={`session:${s?.id}-delete`}
                    title="Zmazat termin"
                  >
                    <ConfirmDeleteForm
                      dialogId={`session:${s?.id}-delete`}
                      text={`Naozaj chcete zmazat termin ${formatDatetimeLocal(
                        s?.start,
                        false,
                      )}`}
                      action={async () =>
                        await deleteCourseSession({ id: s?.id })
                      }
                    />
                  </Modal>
                </div>
              ))}
          </div>
        </div>

        {/* Body rows */}
        {Children.map(children, (child) => {
          if (!isValidElement<{ scrollState?: ScrollState }>(child)) {
            return child;
          }

          return cloneElement(child, { scrollState });
        })}
      </div>
    </div>
  );
}

function AttendanceRow({
  data,
  scrollState,
  sessions,
  registrationForm,
}: {
  data?: AttendanceFragment;
  scrollState?: ScrollState;
  sessions: AttendanceQuery["course"]["attendance"]["sessions"];
  registrationForm: FormFragment;
}) {
  const isAccepted = data?.attendee.status === Status.Accepted;
  const enableDelete = data?.attendee.status === Status.Rejected;

  const user = useUser();
  const setMessage = useMessageStore((state) => state.setMessage);
  const [syncingElearning, setSyncingElearning] = useState(false);

  if (!data) return null;

  return (
    <>
      <div
        className={cn([
          "grid grid-cols-[150px_auto] relative border-b border-border",
          "dark:border-border",
        ])}
      >
        {/* Sticky attendee column */}
        <div
          className={cn([
            "dark:bg-card dark:border-border dark:text-foreground",
            "w-[150px] min-w-[150px] max-w-[150px] sticky left-0 z-10 bg-card p-2 truncate border-r flex items-center justify-center",
            scrollState?.horizontal &&
              "shadow-[6px_0_8px_-4px_rgba(0,0,0,0.15)]",
          ])}
        >
          {user?.access.includes(Access.Admin) ? (
            <div className="flex w-full items-center gap-1">
              <ModalTrigger
                dialogId={`attendee:${data?.attendee.id}`}
                unstyled
                className="min-w-0 flex-1 cursor-pointer truncate text-center"
              >
                <span className="hover:underline">
                  {data?.attendee.user.name}
                </span>
              </ModalTrigger>
              {data?.attendee.elearningStatus ===
                ElearningProvisioningStatus.SyncFailed && (
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <Button
                        size="icon"
                        variant="ghost"
                        className="size-7 shrink-0"
                        disabled={syncingElearning}
                        onClick={async () => {
                          setSyncingElearning(true);
                          const result = await syncCourseElearningAccess({
                            attendeeId: data.attendee.id,
                          });
                          setMessage(result.message, result.success);
                          setSyncingElearning(false);
                        }}
                      >
                        <Icon
                          name="arrow-path"
                          className={cn([
                            "size-4",
                            syncingElearning && "animate-spin",
                          ])}
                        />
                      </Button>
                    }
                  />
                  <TooltipContent
                    side="bottom"
                    className="max-w-xs text-pretty"
                  >{`Znova synchronizovať prístup k Reach 360${
                    data.attendee.elearningErrorCode
                      ? ` (${data.attendee.elearningErrorCode})`
                      : ""
                  }`}</TooltipContent>
                </Tooltip>
              )}
            </div>
          ) : (
            <span>{data?.attendee.user.name}</span>
          )}
        </div>

        {/* Second column: either session cells or sticky "Change status!" */}
        <div className="relative">
          {isAccepted ? (
            <div className="flex divide-x dark:divide-border">
              {data?.attendanceRecords.map((r, i) => {
                return (
                  <div
                    key={i}
                    className={cn([
                      "p-2 text-center w-[120px] min-w-[120px] max-w-[120px] flex justify-center items-center",
                      "dark:bg-card dark:text-foreground",
                    ])}
                  >
                    <Tooltip>
                      <TooltipTrigger render={<span className="inline-flex" />}>
                        <OnlineSwitch
                          id={r!.id}
                          online={r?.online ?? false}
                          disabled={
                            !sessions[i] ||
                            new Date(sessions[i].start) < new Date()
                          }
                        />
                      </TooltipTrigger>
                      <TooltipContent
                        side="bottom"
                        className="max-w-xs text-pretty"
                      >
                        {r?.online
                          ? "Online forma účasti"
                          : "Prezenčná forma účasti"}
                      </TooltipContent>
                    </Tooltip>

                    <HoursAttended
                      id={r!.id}
                      hoursAttended={r!.hoursAttended}
                    />
                  </div>
                );
              })}
            </div>
          ) : (
            // This stays stuck immediately to the right of the name
            <div
              className={cn([
                "sticky left-[150px] w-full p-2 inline-flex items-center gap-2 text-muted-foreground bg-card z-10",
                "dark:bg-card dark:text-foreground",
              ])}
            >
              <ModalTrigger
                dialogId={`accept-dialog:${data?.attendee.id}`}
                size="icon"
                variant="positive"
                className="h-fit w-fit p-2"
              >
                <Icon name="check" className="size-3" />
              </ModalTrigger>

              {enableDelete ? (
                <ModalTrigger
                  dialogId={`delete-attendee:${data.attendee.id}`}
                  size="icon"
                  variant="destructive"
                  className="h-fit w-fit p-2"
                >
                  <Icon name="trash" className="size-3" />
                </ModalTrigger>
              ) : (
                <ModalTrigger
                  dialogId={`reject-dialog:${data?.attendee.id}`}
                  size="icon"
                  variant="destructive"
                  className="h-fit w-fit p-2"
                >
                  <Icon name="x-mark" className="size-3" />
                </ModalTrigger>
              )}
            </div>
          )}
        </div>
      </div>

      <Modal
        dialogId={`attendee:${data?.attendee.id}`}
        title={data?.attendee.user.name}
      >
        {data?.attendee && (
          <AttendeeApplicationView
            attendee={data.attendee}
            registrationForm={registrationForm}
            dialogId={`attendee:${data.attendee.id}`}
          />
        )}
      </Modal>
      <Modal dialogId={`accept-dialog:${data?.attendee.id}`}>
        <ChangeStatusForm
          dialogId={`accept-dialog:${data?.attendee.id}`}
          status={Status.Accepted}
          action={async () =>
            changeCourseAttendeeStatus({
              id: data?.attendee.id,
              status: Status.Accepted,
            })
          }
        />
      </Modal>
      <Modal dialogId={`reject-dialog:${data?.attendee.id}`}>
        <ChangeStatusForm
          dialogId={`reject-dialog:${data?.attendee.id}`}
          status={Status.Rejected}
          action={async () =>
            changeCourseAttendeeStatus({
              id: data?.attendee.id,
              status: Status.Rejected,
            })
          }
        />
      </Modal>
      <Modal dialogId={`delete-attendee:${data?.attendee.id}`}>
        <ConfirmDeleteForm
          text={`Naozaj chcete zmazat ucastnika ${data?.attendee.user.name} ?`}
          dialogId={`delete-attendee:${data?.attendee.id}`}
          action={async () =>
            deleteCourseAttendee({
              id: data?.attendee.id,
            })
          }
        />
      </Modal>
    </>
  );
}

function AttendanceListItem({ data }: { data?: AttendanceFragment }) {
  const { sessions, registrationForm } = useAttendanceTableContext();

  return (
    <AttendanceRow
      data={data}
      sessions={sessions}
      registrationForm={registrationForm}
    />
  );
}

const AttendancePlaceholder = ({
  cardRef,
}: {
  cardRef?: React.Ref<HTMLDivElement>;
}) => (
  <div
    ref={cardRef}
    className={cn([
      "grid grid-cols-[150px_auto] relative border-b border-border",
      "dark:border-border",
    ])}
  >
    <div className="animate-pulse">
      <div className="h-2 bg-muted dark:bg-muted rounded-sm w-1/3"></div>
    </div>
    <div className="animate-pulse">
      <div className="h-2 bg-muted dark:bg-muted rounded-sm w-1/3"></div>
    </div>
  </div>
);

export function AttendanceTable({
  initialData,
  vars,
  registrationForm,
}: {
  initialData: Connection<AttendanceFragment>;
  vars: AttendanceQueryVariables;
  registrationForm: FormFragment;
}) {
  return (
    <AttendanceTableContext.Provider
      value={{ sessions: initialData.sessions, registrationForm }}
    >
      <InfiniteScroll<AttendanceFragment, AttendanceQueryVariables>
        vars={vars}
        getData={getCourseAttendance}
        initialData={initialData}
        ListItem={AttendanceListItem}
        Container={AttendanceTableContainer}
        Placeholder={AttendancePlaceholder}
      />
    </AttendanceTableContext.Provider>
  );
}
