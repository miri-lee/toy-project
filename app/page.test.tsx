import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";

import Home from "@/app/page";

test("홈 화면은 마라톤 일정에 JTBC 서울마라톤과 주최 측 공식 안내 링크를 보여준다", () => {
  render(<Home />);

  expect(screen.getByRole("heading", { level: 1, name: "서울 마라톤 교통통제 지도" })).toBeInTheDocument();
  expect(screen.getByText("2026 JTBC 서울마라톤")).toBeInTheDocument();
  expect(screen.getByText("2026년 11월 1일 (일)")).toBeInTheDocument();
  expect(screen.getByText("통제 07:20–13:54")).toBeInTheDocument();
  expect(screen.getByText("통제 05:00–11:00")).toBeInTheDocument();
  expect(screen.getByText("종료")).toBeInTheDocument();

  const link = screen.getByRole("link", { name: "주최 측 공식 안내" });
  expect(link).toHaveAttribute("href", "https://marathon.jtbc.com/65");
  expect(link).toHaveAttribute("target", "_blank");
});
