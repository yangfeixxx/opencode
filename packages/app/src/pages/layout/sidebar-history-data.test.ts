import { describe, expect, test } from "bun:test"
import type { Session } from "@opencode-ai/sdk/v2/client"
import type { LocalProject } from "@/context/layout"
import { sidebarHistoryGroups, sidebarHistoryRecords } from "./sidebar-history-data"

const session = (input: Partial<Session> & Pick<Session, "id" | "directory">): Session => ({
  ...input,
  id: input.id,
  slug: input.slug ?? input.id,
  projectID: input.projectID ?? "",
  directory: input.directory,
  title: input.title ?? input.id,
  version: input.version ?? "v2",
  time: input.time ?? { created: 0, updated: 0 },
})

const projects: LocalProject[] = [
  { id: "project-a", name: "Alpha", worktree: "/alpha", expanded: true },
  { id: "project-b", name: "Beta", worktree: "/beta", expanded: true },
]

describe("sidebar history data", () => {
  test("collects recent root sessions across projects", () => {
    const records = sidebarHistoryRecords(
      [
        session({ id: "older", directory: "/alpha", time: { created: 1, updated: 2 } }),
        session({ id: "newer", directory: "/beta", time: { created: 1, updated: 4 } }),
        session({ id: "child", directory: "/beta", parentID: "newer", time: { created: 1, updated: 5 } }),
        session({ id: "archived", directory: "/alpha", time: { created: 1, updated: 6, archived: 7 } }),
      ],
      projects,
      10,
    )

    expect(records.map((record) => [record.session.id, record.projectName])).toEqual([
      ["newer", "Beta"],
      ["older", "Alpha"],
    ])
  })

  test("deduplicates sessions and applies the display limit", () => {
    const newest = session({ id: "newest", directory: "/alpha", time: { created: 1, updated: 3 } })
    const records = sidebarHistoryRecords(
      [newest, newest, session({ id: "older", directory: "/beta", time: { created: 1, updated: 2 } })],
      projects,
      1,
    )

    expect(records.map((record) => record.session.id)).toEqual(["newest"])
  })

  test("groups sessions under their projects and keeps projects without sessions", () => {
    const groups = sidebarHistoryGroups(
      sidebarHistoryRecords(
        [session({ id: "alpha-session", directory: "/alpha" }), session({ id: "beta-session", directory: "/beta" })],
        projects,
        10,
      ),
      [...projects, { id: "project-c", name: "Gamma", worktree: "/gamma", expanded: true }],
      "",
    )

    expect(groups.map((group) => [group.projectName, group.records.map((record) => record.session.id)])).toEqual([
      ["Alpha", ["alpha-session"]],
      ["Beta", ["beta-session"]],
      ["Gamma", []],
    ])
  })

  test("searches project names and sessions within each project", () => {
    const records = sidebarHistoryRecords(
      [
        session({ id: "alpha-session", directory: "/alpha", title: "Refactor settings" }),
        session({ id: "beta-session", directory: "/beta", title: "Fix navigation" }),
      ],
      projects,
      10,
    )

    expect(sidebarHistoryGroups(records, projects, "alpha").map((group) => group.projectName)).toEqual(["Alpha"])
    expect(sidebarHistoryGroups(records, projects, "navigation").map((group) => group.projectName)).toEqual(["Beta"])
  })
})
