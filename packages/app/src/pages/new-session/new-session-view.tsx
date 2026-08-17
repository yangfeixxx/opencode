import { Tooltip } from "@opencode-ai/ui/tooltip"
import { Icon as IconV2 } from "@opencode-ai/ui/v2/icon"
import { Show, createMemo, type Accessor } from "solid-js"
import { Portal } from "solid-js/web"
import { PromptInputV2Composer } from "@/components/prompt-input-v2"
import { PromptGitStatus, PromptWorkspaceSelector } from "@/components/prompt-workspace-selector"
import {
  PromptProjectAddButton,
  PromptProjectSelector,
  type PromptProjectController,
} from "@/components/prompt-project-selector"
import { StatusPopoverV2 } from "@/components/status-popover"
import { useLanguage } from "@/context/language"
import { NEW_SESSION_CONTENT_WIDTH } from "@/pages/session/new-session-layout"
import { displayName } from "@/pages/layout/helpers"
import type { NewSessionDraftController } from "./new-session-draft-controller"
import type { NewSessionWorkspaceController } from "./new-session-workspace-controller"

export function NewSessionView(props: {
  input: NewSessionDraftController["input"]
  project: PromptProjectController
  workspace: NewSessionWorkspaceController
}) {
  const language = useLanguage()
  const selectedName = createMemo(() => {
    const project = props.project.selected()
    return project ? displayName(project) : ""
  })
  const suggestions = [
    { key: "prompt.example.2", icon: "magnifying-glass", color: "#4f8cff" },
    { key: "prompt.example.13", icon: "edit", color: "#9b63f3" },
    { key: "prompt.example.15", icon: "review", color: "#20a66a" },
    { key: "prompt.example.3", icon: "status", color: "#ef7d32" },
  ] as const
  const selectSuggestion = (key: (typeof suggestions)[number]["key"]) => {
    props.input.onInput(language.t(key))
    props.input.restoreFocus()
  }

  return (
    <div class="@container relative flex flex-col min-h-0 h-full flex-1">
      <div data-component="session-new-design" class="relative flex-1 min-h-0 overflow-hidden bg-v2-background-bg-base">
        <div class="absolute inset-0 flex flex-col items-center px-6 pb-8 pt-6">
          <Show when={props.project.selected()}>
            <div class="flex w-full max-w-[760px] flex-1 flex-col items-center justify-center pb-8">
              <h1 class="text-center text-[28px] leading-9 tracking-[-0.5px] text-v2-text-text-base [font-weight:530]">
                {language.t("session.new.prompt.title", { project: selectedName() })}
              </h1>
              <div class="mt-8 grid w-full grid-cols-2 gap-3 lg:grid-cols-4">
                {suggestions.map((suggestion) => (
                  <button
                    type="button"
                    class="flex min-h-28 flex-col justify-between rounded-2xl border border-v2-border-border-muted bg-v2-background-bg-base p-4 text-left text-[13px] leading-5 text-v2-text-text-base shadow-sm transition-[background-color,border-color,transform] hover:-translate-y-0.5 hover:bg-v2-background-bg-layer-01 focus-visible:-translate-y-0.5 focus-visible:bg-v2-background-bg-layer-01 focus-visible:outline-none motion-reduce:transform-none"
                    onClick={() => selectSuggestion(suggestion.key)}
                  >
                    <IconV2 name={suggestion.icon} size="small" style={{ color: suggestion.color }} />
                    <span>{language.t(suggestion.key)}</span>
                  </button>
                ))}
              </div>
            </div>
          </Show>

          <div class={`${NEW_SESSION_CONTENT_WIDTH} shrink-0`}>
            <Show when={props.project.selected()}>
              <div class="mb-2 flex min-h-9 min-w-0 items-center gap-0 rounded-xl bg-v2-background-bg-layer-01 px-3 text-v2-text-text-faint">
                <PromptProjectSelector controller={props.project} placement="bottom" />
                <Show
                  when={props.workspace.bar.visible()}
                  fallback={
                    <PromptGitStatus branch={props.workspace.bar.branch()} noGit={!props.workspace.project.git()} />
                  }
                >
                  <PromptWorkspaceSelector
                    value={props.workspace.selection.value()}
                    projectRoot={props.workspace.project.root()}
                    workspaces={props.workspace.project.workspaces()}
                    branch={props.workspace.bar.branch()}
                    onChange={props.workspace.selection.set}
                    onDone={props.input.restoreFocus}
                  />
                </Show>
              </div>
            </Show>
            <PromptInputV2Composer controller={props.input} />
            <Show when={props.project.empty()}>
              <div class="mt-3">
                <PromptProjectAddButton controller={props.project} />
              </div>
            </Show>
          </div>
        </div>
      </div>
    </div>
  )
}

export function NewSessionStatus(props: { mount: Accessor<HTMLElement | null>; visible: Accessor<boolean> }) {
  const language = useLanguage()

  return (
    <Show when={props.mount()} keyed>
      {(mount) => (
        <Portal mount={mount}>
          <Show when={props.visible()}>
            <Tooltip placement="bottom" value={language.t("status.popover.trigger")}>
              <StatusPopoverV2 />
            </Tooltip>
          </Show>
        </Portal>
      )}
    </Show>
  )
}
