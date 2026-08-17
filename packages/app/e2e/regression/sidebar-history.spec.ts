import { expect, test } from "@playwright/test"
import { base64Encode } from "@opencode-ai/core/util/encode"
import { fixture, pageMessages } from "../smoke/session-timeline.fixture"
import { mockOpenCodeServer } from "../utils/mock-server"
import { expectSessionTitle } from "../utils/waits"

test("shows searchable recent sessions in the new layout sidebar", async ({ page }) => {
  await mockOpenCodeServer(page, {
    sessions: fixture.sessions,
    provider: fixture.provider,
    directory: fixture.directory,
    project: fixture.project,
    pageMessages,
  })
  await page.addInitScript((directory) => {
    localStorage.setItem("settings.v3", JSON.stringify({ general: { newLayoutDesigns: true } }))
    localStorage.setItem(
      "opencode.global.dat:server",
      JSON.stringify({
        projects: { local: [{ worktree: directory, expanded: true }] },
        lastProject: { local: directory },
      }),
    )
  }, fixture.directory)

  await page.goto(`/${base64Encode(fixture.directory)}/session/${fixture.targetID}`)
  await expectSessionTitle(page, fixture.expected.targetTitle)

  const sidebar = page.getByRole("complementary", { name: "Projects and sessions" })
  await expect(sidebar).toBeVisible()
  const sidebarShortcut = await page.evaluate(() => (navigator.platform.startsWith("Mac") ? "Meta+b" : "Control+b"))
  await page.keyboard.press(sidebarShortcut)
  await expect(sidebar).toBeHidden()
  await page.keyboard.press(sidebarShortcut)
  await expect(sidebar).toBeVisible()
  const project = sidebar.locator('[data-component="sidebar-project-group"]').filter({ hasText: "smoke-project" })
  await expect(project).toHaveCount(1)
  const projectToggle = project.getByRole("button", { name: "smoke-project", exact: true })
  const rows = project.locator('[data-component="sidebar-history-row"]')
  await expect(rows).toHaveCount(2)
  await projectToggle.click()
  await expect(rows).toHaveCount(0)
  await projectToggle.click()
  await expect(rows).toHaveCount(2)

  const target = rows.filter({ hasText: fixture.expected.targetTitle })
  await expect(target).toHaveCount(1)
  await expect(target).toHaveAttribute("aria-current", "page")

  await sidebar.getByRole("button", { name: "Search sessions" }).click()
  const search = sidebar.getByRole("textbox", { name: "Search sessions" })
  await search.fill(fixture.expected.sourceTitle)
  await expect(rows).toHaveCount(1)
  const source = rows.filter({ hasText: fixture.expected.sourceTitle })
  await expect(source).toHaveCount(1)
  await source.click()

  await expect(page).toHaveURL(new RegExp(`/server/[^/]+/session/${fixture.sourceID}$`))
  await expect(source).toHaveAttribute("aria-current", "page")

  await sidebar.locator('[data-action="sidebar-new-session"]').click()
  await expect(page).toHaveURL(/\/new-session\?draftId=/)
  await expect(page.getByRole("heading", { name: "Build anything · smoke-project" })).toBeVisible()

  const suggestion = page.getByRole("button", { name: "What is the tech stack of this project?" })
  await expect(suggestion).toBeVisible()
  await suggestion.click()
  const prompt = page.getByRole("textbox", { name: "Prompt" })
  await expect(prompt).toContainText("What is the tech stack of this project?")

  const fileChooser = page.waitForEvent("filechooser")
  await page.locator('[data-action="prompt-attach"]').click()
  await fileChooser

  const suggestions = page.locator("[data-suggestion-id]")
  await prompt.fill("/")
  await expect(prompt).toContainText("/")
  await expect(suggestions).toHaveCount(0)
  await prompt.fill("@")
  await expect(prompt).toContainText("@")
  await expect(suggestions).toHaveCount(0)
  await prompt.fill("!")
  await expect(prompt).toContainText("!")
  await expect(suggestions).toHaveCount(0)
  await expect(page.locator('[data-action="prompt-shell-exit"]')).toHaveCount(0)
})
