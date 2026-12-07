import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { mkdir } from "node:fs/promises";
import path from "node:path";
const evidence = path.resolve("evidence");
async function login(
  page: Page,
  role = "research_nurse",
  destination = "/ward",
) {
  await page.goto(destination);
  await page.getByLabel("Demo role").selectOption(role);
  await page.getByRole("button", { name: "Enter workspace" }).click();
}
test("WEB-01,02,13 | scoped workspace, refresh outage and session end", async ({
  page,
}) => {
  await login(page);
  await expect(
    page.getByRole("heading", { name: "Ward overview", exact: true }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Settings", exact: true }).click();
  await page.getByLabel("Service scenario").selectOption("offline");
  await expect(page.getByRole("alert").first()).toBeVisible();
  await page.getByLabel("Service scenario").selectOption("normal");
  await page.getByRole("button", { name: "Expire demo session" }).click();
  await expect(
    page.getByRole("button", { name: "Enter workspace" }),
  ).toBeVisible();
});
test("WEB-01,11 | restricted deep link and localized session controls", async ({
  page,
}) => {
  await login(page, "technical_support", "/patients/ep-001");
  await expect(
    page.getByRole("heading", { name: "Access restricted" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Patients", exact: true }),
  ).toHaveCount(0);
  await page.getByRole("link", { name: "Settings", exact: true }).click();
  await page
    .getByRole("button", { name: "Bahasa Malaysia", exact: true })
    .click();
  await expect(page.locator("html")).toHaveAttribute("lang", "ms");
});
test("WEB-12 | keyboard, responsive widths, accessible shell and evidence", async ({
  page,
}) => {
  await mkdir(evidence, { recursive: true });
  await page.goto("/login");
  await page.getByRole("button", { name: "Enter workspace" }).waitFor();
  await page.screenshot({ path: path.join(evidence, "login.png") });
  await page.getByRole("button", { name: "Enter workspace" }).click();
  await expect(
    page.getByRole("heading", { name: "Ward overview", exact: true }),
  ).toBeVisible();
  for (const [width, height] of [
    [1440, 900],
    [1280, 800],
    [1024, 768],
    [375, 812],
  ]) {
    await page.setViewportSize({ width, height });
    await page.screenshot({
      path: path.join(evidence, "ward-" + width + ".png"),
    });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
  await page.getByRole("button", { name: "Open navigation" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("button", { name: "Open navigation" }),
  ).toBeFocused();
  const audit = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(audit.violations).toEqual([]);
});

test("WEB-02–09,14 | patient triage to alert audit, assignment and agenda", async ({
  page,
}) => {
  const external: string[] = [];
  page.on("request", (r) => {
    if (
      /^https?:/.test(r.url()) &&
      !r.url().startsWith("http://127.0.0.1:3180/")
    )
      external.push(r.url());
  });
  await login(page);
  await page.getByLabel("Priority", { exact: true }).selectOption("red");
  await expect(page.getByRole("row", { name: /DEMO-001/ })).toContainText(
    "Stale",
  );
  await page.getByRole("link", { name: "Open patient DEMO-001" }).click();
  await expect(page.getByRole("main")).toContainText("DEMO-001");
  await page.screenshot({ path: path.join(evidence, "patient-overview.png") });
  await page.getByRole("link", { name: "Observations", exact: true }).click();
  await page.getByRole("button", { name: "24h", exact: true }).click();
  await page.getByRole("button", { name: "All", exact: true }).click();
  await page.screenshot({ path: path.join(evidence, "observations.png") });
  await page
    .getByRole("navigation", { name: "Workspace navigation" })
    .getByRole("link", { name: /^Alerts/ })
    .click();
  await page
    .getByRole("link", { name: /Oxygen saturation recorded at 91%/ })
    .click();
  await page.screenshot({ path: path.join(evidence, "alert-detail.png") });
  const detail = page.getByRole("region", { name: "Alert detail" });
  async function apply(name: string, prepare?: () => Promise<unknown>) {
    await detail.getByRole("button", { name, exact: true }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText("DEMO-001");
    if (prepare) await prepare();
    await dialog
      .getByRole("button", { name: "Confirm · " + name, exact: true })
      .click();
    await expect(detail.getByRole("status")).toContainText(
      "Alert action saved.",
    );
  }
  await apply("Acknowledge");
  await apply("Record action", () =>
    page.getByLabel("Action taken").fill("Reviewed synthetic record"),
  );
  await apply("Escalate", async () => {
    await page.getByLabel("Escalation target").selectOption("surgeon");
    await page.getByLabel("Reason").fill("Demo handover");
  });
  await apply("Resolve", async () => {
    await page.getByLabel("Outcome").selectOption("review_documented");
    await page.getByLabel("Reason").fill("Synthetic review recorded");
  });
  await expect(detail.getByRole("list")).toContainText(
    "Reviewed synthetic record",
  );
  await expect(detail).toContainText("Urgent · Red");
  await page.getByRole("link", { name: "Rehabilitation", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Video library" }),
  ).toBeVisible();
  await page.screenshot({ path: path.join(evidence, "rehabilitation.png") });
  await page
    .getByRole("button", { name: /Recovery journal orientation/ })
    .click();
  await page.getByRole("button", { name: "Assign video", exact: true }).click();
  await page.getByLabel("Patient episode").selectOption("ep-001");
  await page.getByRole("button", { name: "Confirm assignment" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Video assigned." }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Consultations", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Consultations", exact: true }),
  ).toBeVisible();
  await page.screenshot({ path: path.join(evidence, "consultations.png") });
  await page.getByRole("button", { name: "Schedule consultation" }).click();
  await page.getByLabel("Patient episode").selectOption("ep-001");
  await page.getByLabel("Clinician").selectOption("clin-hana");
  await page
    .getByLabel("Start (MYT)", { exact: true })
    .fill("2026-12-09T09:00");
  await page.getByLabel("End (MYT)", { exact: true }).fill("2026-12-09T09:30");
  await page.getByRole("button", { name: "Confirm", exact: true }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Appointment saved." }),
  ).toBeVisible();
  await expect(page.getByText("09:00–09:30 MYT")).toBeVisible();
  expect(external).toEqual([]);
});

test("WEB-05,10,12 | simulation, silent projection and scoped export", async ({
  page,
}) => {
  await login(page, "pi", "/alerts/al-003");
  await expect(
    page.getByRole("heading", { name: /Simulated 24-hour AI risk/ }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Patients", exact: true }).click();
  await page.getByRole("link", { name: /Patient A03/ }).click();
  await expect(page.getByRole("main")).toContainText(/Silent mode/);
  await expect(
    page.getByRole("heading", { name: /Simulated.*risk/ }),
  ).toHaveCount(0);
  await page.getByRole("link", { name: "Reports", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Reports", exact: true }),
  ).toBeVisible();
  await page.screenshot({ path: path.join(evidence, "reports.png") });
  await page.getByRole("button", { name: "Export CSV" }).click();
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: "Confirm export" }).click();
  expect((await pending).suggestedFilename()).toBe(
    "orthovibe-synthetic-report.csv",
  );
  const audit = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(
    audit.violations.map((v) => ({
      id: v.id,
      nodes: v.nodes.map((n) => n.target),
    })),
  ).toEqual([]);
});

test("WEB-03,08 | enroll an episode and preview a local draft", async ({
  page,
}) => {
  await login(page, "research_nurse", "/patients");
  await page
    .getByRole("button", { name: "Enroll patient", exact: true })
    .click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Synthetic study ID").fill("DEMO-TEST-071");
  await dialog.getByLabel("Display alias").fill("Patient Test");
  await dialog.getByLabel("Surgery date").fill("2026-12-06");
  await dialog.getByLabel("Monitoring start (MYT)").fill("2026-12-06T08:00");
  await dialog.getByLabel("Monitoring end (MYT)").fill("2026-12-20T08:00");
  await dialog.getByLabel("Consent and eligibility recorded").check();
  await dialog.getByRole("button", { name: "Enroll patient" }).click();
  await expect(page.getByRole("row", { name: /DEMO-TEST-071/ })).toBeVisible();
  await page.getByRole("link", { name: "Ward overview", exact: true }).click();
  await expect(page.getByRole("row", { name: /DEMO-TEST-071/ })).toContainText(
    "Unknown",
  );
  await page.getByRole("link", { name: "Rehabilitation", exact: true }).click();
  await page.getByRole("button", { name: "Add video", exact: true }).click();
  await dialog
    .getByLabel("Title", { exact: true })
    .fill("Synthetic preview test");
  await dialog
    .getByLabel("Description")
    .fill("Local fixture for the synthetic demo.");
  await dialog
    .locator("input[type=file]")
    .setInputFiles("src/features/operations/demo-preview.mp4");
  await expect
    .poll(() =>
      dialog.locator("video").evaluate((v: HTMLVideoElement) => v.readyState),
    )
    .toBeGreaterThan(0);
  await dialog.getByRole("button", { name: "Save draft" }).click();
  await expect(
    page.getByRole("row", { name: /Synthetic preview test/ }),
  ).toContainText("Draft");
});

test("WEB-11,14 | staff role change and audit", async ({ page }) => {
  await login(page, "administrator", "/admin");
  await expect(
    page.getByRole("heading", { name: "Administration" }),
  ).toBeVisible();
  await page.screenshot({ path: path.join(evidence, "administration.png") });
  await page
    .getByRole("row", { name: /Research coordinator/ })
    .getByRole("button", { name: "Manage access" })
    .click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Status").selectOption("inactive");
  await dialog.getByRole("button", { name: "Confirm access" }).click();
  const coordinator = page.getByRole("row", { name: /Research coordinator/ });
  await expect(coordinator).toContainText("Disabled");
  await coordinator.getByRole("button", { name: "Manage access" }).click();
  await expect(dialog.getByRole("list")).toContainText("Updated");
  await page.keyboard.press("Escape");
  await expect(
    page
      .getByRole("row", { name: /Workspace admin/ })
      .getByRole("button", { name: "View audit" }),
  ).toBeVisible();
});

test("WEB-12 | clinical views reflow at tablet and mobile widths", async ({
  page,
}) => {
  await login(page);
  const areas = [
    ["Patients", /Patient A01/, "patient-overview-tablet"],
    ["Consultations", null, "consultations-tablet"],
    ["Rehabilitation", null, "rehabilitation-tablet"],
    ["Reports", null, "reports-tablet"],
  ] as const;
  for (const [label, record, file] of areas) {
    await page.setViewportSize({ width: 1024, height: 768 });
    await page.getByRole("link", { name: label, exact: true }).click();
    if (record) await page.getByRole("link", { name: record }).click();
    await expect(
      page.getByRole("heading", { name: record ?? label, level: 1 }),
    ).toBeVisible();
    await page.screenshot({ path: path.join(evidence, file + ".png") });
    for (const width of [1024, 375]) {
      await page.setViewportSize({ width, height: 768 });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
    }
    await page.screenshot({
      path: path.join(evidence, file.replace("-tablet", "-mobile") + ".png"),
    });
    const audit = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    expect(
      audit.violations.map((v) => ({
        id: v.id,
        nodes: v.nodes.map((n) => n.target),
      })),
    ).toEqual([]);
  }
});

test("Ward preview preserves context and keyboard focus", async ({page})=>{
 await login(page);
 const search=page.getByLabel("Search patients",{exact:true});
 await search.fill("DEMO-001");
 const trigger=page.getByRole("button",{name:"Preview patient DEMO-001",exact:true});
 await trigger.click();
 const drawer=page.getByRole("dialog");
 await expect(drawer).toContainText("DEMO-001");
 await expect(drawer).toContainText("Stale");
 await drawer.getByRole("button",{name:"Heart rate",exact:true}).click();
 await drawer.locator("summary").click();
 await expect(drawer.getByRole("table")).toContainText("bpm");
 await page.screenshot({path:path.join(evidence,"ward-preview.png")});
 const axe=await new AxeBuilder({page}).withTags(["wcag2a","wcag2aa","wcag21aa"]).analyze();
 expect(axe.violations.map(v=>v.id)).toEqual([]);
 await page.keyboard.press("Escape");
 await expect(trigger).toBeFocused();
 await expect(search).toHaveValue("DEMO-001");
 await page.setViewportSize({width:375,height:812});
 await trigger.click();
 await expect(drawer.getByRole("link",{name:"Open patient record"})).toBeInViewport();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
 await drawer.getByRole("button",{name:"Back to ward"}).click();
 await expect(search).toHaveValue("DEMO-001");
});

test("Workspace search opens scoped records and restricts nonclinical roles",async({page})=>{
 await login(page);
 await expect(page.getByRole("heading",{name:"Ward overview",exact:true})).toBeVisible();
 await page.keyboard.press("Control+k");
 const dialog=page.getByRole("dialog"),query=dialog.getByRole("textbox");
 await expect(query).toBeFocused();
 await query.fill("DEMO-001");
 await expect(dialog.getByRole("link",{name:/Patient A01 DEMO-001/}).first()).toBeVisible();
 await expect(dialog.getByRole("link",{name:/Oxygen saturation recorded/})).toBeVisible();
 await page.screenshot({path:path.join(evidence,"workspace-search.png")});
 const axe=await new AxeBuilder({page}).withTags(["wcag2a","wcag2aa","wcag21aa"]).analyze();
 expect(axe.violations.map(v=>v.id)).toEqual([]);
 await page.keyboard.press("ArrowDown");await page.keyboard.press("Enter");
 await expect(page).toHaveURL(/patients\/ep-001$/);
 await login(page,"technical_support","/admin");
 await page.getByRole("button",{name:"Find in workspace"}).click();
 await query.fill("DEMO-001");await expect(dialog).toContainText("No matches");
 await query.fill("Settings");await query.press("Enter");await expect(page).toHaveURL(/settings$/);
});


test("Ward controls respond to hover and respect reduced motion", async ({ page }) => {
  await login(page);
  const preview = page.getByRole("button", { name: "Preview patient DEMO-001", exact: true });
  const icon = preview.locator("svg");
  await expect(page.locator("body")).toHaveCSS("font-size", "16px");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await preview.hover();
  await expect(icon).toHaveCSS("translate", "3px");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(icon).toHaveCSS("translate", "none");
  await preview.click();
  await expect(page.getByRole("dialog")).toHaveCSS("animation-name", "none");
  await page.keyboard.press("Escape");
  await expect(preview).toBeFocused();
});
