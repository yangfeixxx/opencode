import { useQuery } from "@tanstack/solid-query"
import { createMemo, For, onCleanup, Show } from "solid-js"
import { createStore } from "solid-js/store"
import { Icon } from "@opencode-ai/ui/icon"
import { Icon as IconV2 } from "@opencode-ai/ui/v2/icon"
import { IconButtonV2 } from "@opencode-ai/ui/v2/icon-button-v2"
import { Spinner } from "@opencode-ai/ui/spinner"
import { useDirectoryPicker } from "@/components/directory-picker"
import { useSettingsDialog } from "@/components/settings-dialog"
import {
  loadHomeSessionIndex,
  retainHomeSessions,
  type HomeSessionEvents,
} from "@/context/global-sync/home-session-index"
import { useLanguage } from "@/context/language"
import { useLayout, type LocalProject } from "@/context/layout"
import { useNotification } from "@/context/notification"
import { usePlatform } from "@/context/platform"
import { useServer } from "@/context/server"
import { useServerSDK } from "@/context/server-sdk"
import { useServerSync } from "@/context/server-sync"
import { useTabs } from "@/context/tabs"
import { sessionTitle } from "@/utils/session-title"
import {
  sidebarHistoryGroups,
  sidebarHistoryRecords,
  type SidebarHistoryGroup,
  type SidebarHistoryRecord,
} from "./sidebar-history-data"

const SIDEBAR_SESSION_LIMIT = 20
const SIDEBAR_SESSION_RETAIN_LIMIT = 64

export function SidebarHistory() {
  const language = useLanguage()
  const layout = useLayout()
  const server = useServer()
  const serverSDK = useServerSDK()
  const serverSync = useServerSync()
  const tabs = useTabs()
  const platform = usePlatform()
  const pickDirectory = useDirectoryPicker()
  const openSettings = useSettingsDialog()
  const [store, setStore] = createStore({ query: "", search: false, now: Date.now() })
  const cache = () => serverSync().homeSessions
  const events = useQuery(() => ({
    queryKey: cache().eventsKey,
    queryFn: async (): Promise<HomeSessionEvents> => ({ sequence: 0, entries: [] }),
    initialData: { sequence: 0, entries: [] } satisfies HomeSessionEvents,
    enabled: false,
  }))
  const sessions = useQuery(() => ({
    queryKey: cache().indexKey,
    enabled: layout.sidebar.opened() && !!server.current,
    queryFn: async ({ signal }) => {
      const eventSequence = cache().eventSequence()
      const index = await loadHomeSessionIndex(
        (input, options) => serverSDK().client.v2.session.list(input, options),
        eventSequence,
        signal,
      )
      cache().complete(eventSequence)
      return index
    },
    retry: false,
    staleTime: 30_000,
    refetchOnMount: true,
    refetchOnReconnect: true,
  }))
  const records = createMemo(() =>
    sidebarHistoryRecords(
      retainHomeSessions(cache().sessions(sessions.data, events.data), SIDEBAR_SESSION_RETAIN_LIMIT, store.now),
      layout.projects.list(),
      SIDEBAR_SESSION_LIMIT,
    ),
  )
  const groups = createMemo(() => sidebarHistoryGroups(records(), layout.projects.list(), store.query))
  const activeSession = createMemo(() => {
    const route = layout.route()
    return route.type === "session" ? route.sessionId : undefined
  })
  const clock = window.setInterval(() => setStore("now", Date.now()), 60_000)
  onCleanup(() => window.clearInterval(clock))

  const openSession = (record: SidebarHistoryRecord) => {
    server.projects.open(record.project.worktree)
    server.projects.touch(record.project.worktree)
    const tab = tabs.addSessionTab({ server: server.key, sessionId: record.session.id })
    tabs.select(tab)
  }

  const addProject = (startSession = false) => {
    const current = server.current
    if (!current) return
    pickDirectory({
      server: current,
      title: language.t("command.project.open"),
      multiple: true,
      onSelect: (result) => {
        if (!result) return
        const directories = Array.isArray(result) ? result : [result]
        directories.forEach((directory) => layout.projects.open(directory))
        const directory = directories[0]
        if (!startSession || !directory) return
        server.projects.touch(directory)
        void tabs.newDraft({ server: server.key, directory })
      },
    })
  }

  const newSession = (target?: LocalProject) => {
    const list = layout.projects.list()
    const project = target ?? list.find((item) => item.worktree === server.projects.last()) ?? list[0]
    if (!project) {
      addProject(true)
      return
    }
    server.projects.open(project.worktree)
    server.projects.touch(project.worktree)
    void tabs.newDraft({ server: server.key, directory: project.worktree })
  }

  return (
    <aside
      data-component="sidebar-history"
      class="absolute inset-y-0 start-0 z-30 hidden w-[275px] shrink-0 flex-col border-e border-v2-border-border-muted xl:flex"
      style={{
        background: "light-dark(#f9f9f9, var(--v2-background-bg-deep))",
      }}
      aria-label={language.t("sidebar.nav.projectsAndSessions")}
    >
      <div
        class="flex h-[46px] shrink-0 items-center px-2"
        style={{ "padding-inline-start": platform.platform === "desktop" && platform.os === "macos" ? "84px" : "8px" }}
      >
        <IconButtonV2
          type="button"
          variant="ghost-muted"
          size="small"
          icon={<Icon name="sidebar-active" size="small" />}
          aria-label={language.t("command.sidebar.toggle")}
          onClick={() => layout.sidebar.close()}
        />
      </div>

      <div class="shrink-0 px-2 pb-4 pt-2">
        <div class="mb-2 flex h-[30px] items-center justify-between px-2">
          <h1 class="truncate text-[14px] leading-5 text-v2-text-text-base [font-weight:530]">OpenCode</h1>
          <IconButtonV2
            type="button"
            variant="ghost-muted"
            size="small"
            icon={<IconV2 name="magnifying-glass" size="small" />}
            aria-label={language.t("home.sessions.search.placeholder")}
            onClick={() => setStore("search", (value) => !value)}
          />
        </div>
        <button
          type="button"
          data-action="sidebar-new-session"
          class="flex h-[30px] w-full items-center gap-2 rounded-full border-0 bg-transparent px-2 text-left text-[14px] leading-5 text-v2-text-text-base outline-none hover:bg-v2-overlay-simple-overlay-hover focus-visible:bg-v2-overlay-simple-overlay-hover"
          disabled={!server.current}
          onClick={() => newSession()}
        >
          <IconV2 name="edit" size="small" class="shrink-0 text-v2-icon-icon-muted" />
          <span>{language.t("command.session.new")}</span>
        </button>
        <Show when={store.search || store.query}>
          <label class="mt-1 flex h-[30px] items-center gap-2 rounded-full bg-v2-background-bg-layer-02 px-2 text-v2-icon-icon-muted">
            <IconV2 name="magnifying-glass" size="small" />
            <input
              autofocus
              value={store.query}
              onInput={(event) => setStore("query", event.currentTarget.value)}
              placeholder={language.t("home.sessions.search.placeholder")}
              aria-label={language.t("home.sessions.search.placeholder")}
              class="min-w-0 flex-1 border-0 bg-transparent text-[14px] leading-5 text-v2-text-text-base outline-none placeholder:text-v2-text-text-muted"
            />
            <IconButtonV2
              type="button"
              variant="ghost-muted"
              size="small"
              icon={<IconV2 name="close" size="small" />}
              aria-label={language.t("common.close")}
              onClick={() => setStore({ query: "", search: false })}
            />
          </label>
        </Show>
      </div>

      <div class="min-h-0 flex-1 overflow-y-auto px-2 pb-3 no-scrollbar">
        <div class="mb-1 flex h-[30px] items-center justify-between px-2">
          <h2 class="truncate text-[14px] leading-5 text-v2-text-text-faint">{language.t("home.projects")}</h2>
          <IconButtonV2
            type="button"
            variant="ghost-muted"
            size="small"
            icon={<IconV2 name="folder-add-left" size="small" />}
            aria-label={language.t("command.project.open")}
            disabled={!server.current}
            onClick={() => addProject()}
          />
        </div>
        <Show
          when={!sessions.isLoading}
          fallback={
            <div class="flex h-20 items-center justify-center" aria-label={language.t("common.loading")}>
              <Spinner class="size-4" />
            </div>
          }
        >
          <Show
            when={groups().length > 0}
            fallback={
              <p class="px-3 py-6 text-center text-[13px] leading-5 text-v2-text-text-muted">
                {language.t(layout.projects.list().length === 0 ? "sidebar.empty.title" : "home.sessions.empty")}
              </p>
            }
          >
            <nav class="flex flex-col gap-1" aria-label={language.t("home.projects")}>
              <For each={groups()}>
                {(group) => (
                  <SidebarProjectGroup
                    group={group}
                    activeSession={activeSession}
                    onToggle={() =>
                      group.project.expanded
                        ? layout.projects.collapse(group.project.worktree)
                        : layout.projects.expand(group.project.worktree)
                    }
                    onNew={() => newSession(group.project)}
                    onOpen={openSession}
                  />
                )}
              </For>
            </nav>
          </Show>
        </Show>
      </div>

      <div class="shrink-0 px-2 pb-2 pt-1">
        <button
          type="button"
          class="flex h-[30px] w-full items-center gap-2 rounded-full border-0 bg-transparent px-2 text-left text-[14px] leading-5 text-v2-text-text-base outline-none hover:bg-v2-overlay-simple-overlay-hover focus-visible:bg-v2-overlay-simple-overlay-hover"
          onClick={openSettings}
        >
          <IconV2 name="settings-gear" size="small" class="shrink-0 text-v2-icon-icon-muted" />
          <span>{language.t("sidebar.settings")}</span>
        </button>
      </div>
    </aside>
  )
}

function SidebarProjectGroup(props: {
  group: SidebarHistoryGroup
  activeSession: () => string | undefined
  onToggle: () => void
  onNew: () => void
  onOpen: (record: SidebarHistoryRecord) => void
}) {
  const language = useLanguage()
  const expanded = () => props.group.project.expanded

  return (
    <section data-component="sidebar-project-group" data-project-path={props.group.project.worktree}>
      <div class="group/project flex h-[30px] min-w-0 items-center rounded-full px-2 hover:bg-v2-overlay-simple-overlay-hover">
        <button
          type="button"
          class="flex min-w-0 flex-1 items-center gap-2 border-0 bg-transparent text-left outline-none"
          aria-label={props.group.projectName}
          aria-expanded={expanded()}
          onClick={props.onToggle}
        >
          <IconV2 name="folder" size="small" class="shrink-0 text-v2-icon-icon-muted" />
          <span class="min-w-0 flex-1 truncate text-[14px] leading-5 text-v2-text-text-base">
            {props.group.projectName}
          </span>
          <IconV2
            name="chevron-down"
            size="small"
            class="shrink-0 text-v2-icon-icon-muted opacity-60 transition-transform"
            style={{ transform: `rotate(${expanded() ? 0 : -90}deg)` }}
          />
        </button>
        <IconButtonV2
          type="button"
          variant="ghost-muted"
          size="small"
          class="opacity-0 group-hover/project:opacity-100 focus-visible:opacity-100"
          icon={<IconV2 name="edit" size="small" />}
          aria-label={language.t("command.session.new")}
          onClick={props.onNew}
        />
      </div>
      <Show when={expanded() && props.group.records.length > 0}>
        <div class="mt-px flex flex-col gap-px">
          <For each={props.group.records}>
            {(record) => (
              <SidebarHistoryRow
                record={record}
                active={() => props.activeSession() === record.session.id}
                onOpen={() => props.onOpen(record)}
              />
            )}
          </For>
        </div>
      </Show>
    </section>
  )
}

function SidebarHistoryRow(props: { record: SidebarHistoryRecord; active: () => boolean; onOpen: () => void }) {
  const notification = useNotification()
  const serverSync = useServerSync()
  const current = createMemo(() => serverSync().session.get(props.record.session.id) ?? props.record.session)
  const working = createMemo(() => serverSync().session.data.session_working(props.record.session.id))
  const unread = createMemo(() => notification.session.unseenCount(props.record.session.id) > 0)
  const failed = createMemo(() => notification.session.unseenHasError(props.record.session.id))

  return (
    <button
      type="button"
      data-component="sidebar-history-row"
      data-session-id={props.record.session.id}
      aria-current={props.active() ? "page" : undefined}
      class="group/session relative flex h-[30px] w-full min-w-0 cursor-default items-center rounded-full border-0 bg-transparent pe-2 ps-10 text-left transition-colors hover:bg-v2-overlay-simple-overlay-hover focus-visible:bg-v2-overlay-simple-overlay-hover focus-visible:outline-none"
      classList={{ "bg-v2-background-bg-layer-02": props.active() }}
      onClick={props.onOpen}
    >
      <Show when={working() || failed() || unread()}>
        <div class="absolute start-6 flex size-3 items-center justify-center" aria-hidden="true">
          <Show
            when={working()}
            fallback={
              <span
                class="size-1.5 rounded-full"
                classList={{
                  "bg-text-diff-delete-base": failed(),
                  "bg-v2-background-bg-accent": !failed() && unread(),
                }}
              />
            }
          >
            <Spinner class="size-3" />
          </Show>
        </div>
      </Show>
      <span class="min-w-0 flex-1 truncate text-[14px] leading-5 text-v2-text-text-base">
        {sessionTitle(current().title) || current().id}
      </span>
    </button>
  )
}
