import type { Session } from "@opencode-ai/sdk/v2/client"
import type { LocalProject } from "@/context/layout"
import { compareSessionTime, displayName, projectForSession } from "./helpers"

export type SidebarHistoryRecord = {
  session: Session
  project: LocalProject
  projectName: string
}

export type SidebarHistoryGroup = {
  project: LocalProject
  projectName: string
  records: SidebarHistoryRecord[]
}

export function sidebarHistoryRecords(sessions: Session[], projects: LocalProject[], limit: number) {
  const projectByID = new Map(projects.flatMap((project) => (project.id ? [[project.id, project] as const] : [])))
  return [...new Map(sessions.map((session) => [session.id, session] as const)).values()]
    .filter((session) => !session.parentID && typeof session.time.archived !== "number")
    .sort(compareSessionTime)
    .flatMap((session) => {
      const project = projectForSession(session, projects, projectByID)
      if (!project) return []
      return { session, project, projectName: displayName(project) }
    })
    .slice(0, limit)
}

export function sidebarHistoryGroups(records: SidebarHistoryRecord[], projects: LocalProject[], query: string) {
  const normalized = query.trim().toLocaleLowerCase()
  return projects.flatMap((project) => {
    const projectName = displayName(project)
    const projectRecords = records.filter((record) => record.project.worktree === project.worktree)
    const matchesProject = projectName.toLocaleLowerCase().includes(normalized)
    const visible =
      !normalized || matchesProject
        ? projectRecords
        : projectRecords.filter((record) =>
            [record.session.title, record.session.directory].some((value) =>
              value.toLocaleLowerCase().includes(normalized),
            ),
          )
    if (normalized && !matchesProject && visible.length === 0) return []
    return { project, projectName, records: visible }
  })
}
