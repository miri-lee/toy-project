import { expect, test } from "@playwright/test";

test("홈 화면이 열리고 마라톤 일정이 보인다", async ({ page }) => {
  await page.goto("/");

  await expect(page).toHaveTitle("서울 마라톤 교통통제 지도");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("서울 마라톤 교통통제 지도");
  await expect(page.getByText("2026 JTBC 서울마라톤")).toBeVisible();
});
